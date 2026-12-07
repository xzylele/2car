-- 2car: seller dashboard — daily views, phone/LINE clicks, favorite counts, "bump" a listing.
-- Run in Supabase Dashboard > SQL Editor after 0005. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Daily stats per listing (Bangkok days). Written only by the functions below.
-- ---------------------------------------------------------------------------
create table if not exists public.car_daily_stats (
  car_id uuid not null references public.cars (id) on delete cascade,
  day    date not null,
  views  integer not null default 0,
  phone  integer not null default 0,
  line   integer not null default 0,
  primary key (car_id, day)
);

alter table public.car_daily_stats enable row level security;

drop policy if exists "sellers read own car stats" on public.car_daily_stats;
create policy "sellers read own car stats"
  on public.car_daily_stats for select to authenticated
  using (
    exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid()))
    or (select public.is_admin())
  );

create or replace function public.bangkok_today()
returns date
language sql
stable
as $$ select (now() at time zone 'Asia/Bangkok')::date $$;

-- Views: keep the running total and add to today's row.
create or replace function public.increment_car_view(p_car_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.cars set view_count = view_count + 1
  where id = p_car_id and status <> 'draft' and hidden_at is null;
  if found then
    insert into public.car_daily_stats (car_id, day, views)
    values (p_car_id, public.bangkok_today(), 1)
    on conflict (car_id, day) do update set views = public.car_daily_stats.views + 1;
  end if;
end;
$$;

grant execute on function public.increment_car_view(uuid) to anon, authenticated;

-- Phone / LINE button clicks on the car page.
create or replace function public.track_car_contact(p_car_id uuid, p_kind text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if p_kind not in ('phone', 'line') then
    return;
  end if;
  if not exists (
    select 1 from public.cars
    where id = p_car_id and status <> 'draft' and hidden_at is null
  ) then
    return;
  end if;
  insert into public.car_daily_stats (car_id, day, phone, line)
  values (
    p_car_id,
    public.bangkok_today(),
    case when p_kind = 'phone' then 1 else 0 end,
    case when p_kind = 'line' then 1 else 0 end
  )
  on conflict (car_id, day) do update set
    phone = public.car_daily_stats.phone + excluded.phone,
    line  = public.car_daily_stats.line  + excluded.line;
end;
$$;

grant execute on function public.track_car_contact(uuid, text) to anon, authenticated;

-- How many people saved each of my listings (favorites are private, so count them here).
create or replace function public.my_car_favorite_counts()
returns table (car_id uuid, favorites bigint)
language sql
stable
security definer set search_path = ''
as $$
  select f.car_id, count(*)
  from public.favorites f
  join public.cars c on c.id = f.car_id
  where c.seller_id = (select auth.uid())
  group by f.car_id;
$$;

grant execute on function public.my_car_favorite_counts() to authenticated;

-- ---------------------------------------------------------------------------
-- Bump: "latest" listings sort by listed_at; a seller may move a listing back
-- to the top once every 24 hours.
-- ---------------------------------------------------------------------------
alter table public.cars
  add column if not exists listed_at timestamptz,
  add column if not exists bumped_at timestamptz;

update public.cars set listed_at = created_at where listed_at is null;
alter table public.cars alter column listed_at set default now();
alter table public.cars alter column listed_at set not null;

create index if not exists cars_status_listed_idx on public.cars (status, listed_at desc);

-- Sellers cannot set listed_at / bumped_at themselves: only bump_car() (or an admin) can.
create or replace function public.guard_car_listing_time()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.listed_at := now();
    new.bumped_at := null;
  else
    new.listed_at := old.listed_at;
    new.bumped_at := old.bumped_at;
  end if;
  return new;
end;
$$;

drop trigger if exists cars_guard_listing_time on public.cars;
create trigger cars_guard_listing_time
  before insert or update on public.cars
  for each row execute function public.guard_car_listing_time();

-- Returns the new bump time, or raises 'wait' / 'not_allowed'.
create or replace function public.bump_car(p_car_id uuid)
returns timestamptz
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.cars;
begin
  select * into c from public.cars where id = p_car_id;
  if c.id is null
     or c.seller_id is distinct from (select auth.uid())
     or c.status not in ('active', 'reserved')
     or c.hidden_at is not null
     or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if c.bumped_at is not null and c.bumped_at > now() - interval '24 hours' then
    raise exception 'wait';
  end if;
  update public.cars set listed_at = now(), bumped_at = now() where id = p_car_id;
  return now();
end;
$$;

grant execute on function public.bump_car(uuid) to authenticated;
