-- 2car: listing reports + admin moderation (hide listings, ban users)
-- Run in Supabase Dashboard > SQL Editor after 0001_init.sql.

-- ---------------------------------------------------------------------------
-- Moderation columns (before the helpers: SQL functions are checked on create)
-- ---------------------------------------------------------------------------
alter table public.cars
  add column if not exists hidden_at     timestamptz,
  add column if not exists hidden_reason text;

alter table public.profiles
  add column if not exists banned_at     timestamptz,
  add column if not exists banned_reason text;

create index if not exists cars_hidden_idx on public.cars (hidden_at) where hidden_at is not null;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- security definer so policies can call them without recursing into profiles RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.is_banned()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and banned_at is not null
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_banned() to anon, authenticated;

-- Only admins (or the dashboard) may set or clear the moderation columns.
create or replace function public.guard_car_moderation()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.hidden_at is not null or new.hidden_reason is not null then
      raise exception 'only admins can hide listings';
    end if;
  elsif new.hidden_at is distinct from old.hidden_at
     or new.hidden_reason is distinct from old.hidden_reason then
    raise exception 'only admins can hide listings';
  end if;
  return new;
end;
$$;

drop trigger if exists cars_guard_moderation on public.cars;
create trigger cars_guard_moderation
  before insert or update on public.cars
  for each row execute function public.guard_car_moderation();

create or replace function public.guard_profile_moderation()
returns trigger
language plpgsql
as $$
begin
  if (new.banned_at is distinct from old.banned_at
      or new.banned_reason is distinct from old.banned_reason)
     and current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not public.is_admin() then
    raise exception 'only admins can ban users';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_moderation on public.profiles;
create trigger profiles_guard_moderation
  before update on public.profiles
  for each row execute function public.guard_profile_moderation();

-- ---------------------------------------------------------------------------
-- Policies: hidden listings disappear from the public, admins see everything
-- ---------------------------------------------------------------------------
drop policy if exists "published cars are viewable" on public.cars;
create policy "published cars are viewable"
  on public.cars for select
  using (
    (status <> 'draft' and hidden_at is null)
    or (select auth.uid()) = seller_id
    or (select public.is_admin())
  );

-- Banned users cannot post or edit listings.
drop policy if exists "sellers insert own cars" on public.cars;
create policy "sellers insert own cars"
  on public.cars for insert to authenticated
  with check ((select auth.uid()) = seller_id and not (select public.is_banned()));

drop policy if exists "sellers update own cars" on public.cars;
create policy "sellers update own cars"
  on public.cars for update to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id and not (select public.is_banned()));

drop policy if exists "admins update any car" on public.cars;
create policy "admins update any car"
  on public.cars for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "admins delete any car" on public.cars;
create policy "admins delete any car"
  on public.cars for delete to authenticated
  using ((select public.is_admin()));

drop policy if exists "images of visible cars are viewable" on public.car_images;
create policy "images of visible cars are viewable"
  on public.car_images for select
  using (exists (
    select 1 from public.cars c
    where c.id = car_id
      and (
        (c.status <> 'draft' and c.hidden_at is null)
        or c.seller_id = (select auth.uid())
        or (select public.is_admin())
      )
  ));

drop policy if exists "admins update any profile" on public.profiles;
create policy "admins update any profile"
  on public.profiles for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "admins delete any car images" on storage.objects;
create policy "admins delete any car images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'car-images' and (select public.is_admin()));

-- Hidden listings stop counting views.
create or replace function public.increment_car_view(p_car_id uuid)
returns void
language sql
security definer set search_path = ''
as $$
  update public.cars set view_count = view_count + 1
  where id = p_car_id and status <> 'draft' and hidden_at is null;
$$;

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.report_reason as enum ('scam', 'wrong_info', 'sold', 'duplicate', 'inappropriate', 'other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.report_status as enum ('open', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  car_id      uuid not null references public.cars (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reason      public.report_reason not null,
  details     text check (char_length(details) <= 1000),
  status      public.report_status not null default 'open',
  admin_note  text,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists reports_status_idx on public.reports (status, created_at desc);
create index if not exists reports_car_idx on public.reports (car_id);
-- One open report per person per listing.
create unique index if not exists reports_one_open_per_user
  on public.reports (car_id, reporter_id) where status = 'open';

alter table public.reports enable row level security;

drop policy if exists "users file reports" on public.reports;
create policy "users file reports"
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
    and admin_note is null and resolved_by is null and resolved_at is null
    and not (select public.is_banned())
  );
drop policy if exists "reporters see own reports, admins see all" on public.reports;
create policy "reporters see own reports, admins see all"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "admins update reports" on public.reports;
create policy "admins update reports"
  on public.reports for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Make yourself admin (run once, with your own login email):
--   update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- ---------------------------------------------------------------------------
