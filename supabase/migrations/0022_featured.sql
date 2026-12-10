-- 2car: featured listings ("ประกาศเด่น").
-- An admin features a listing for a number of days: it gets a badge, comes first in the
-- default ("latest") order of the search page and shows in "รถแนะนำ" on the home page.
-- Paying for it can come later; for now only admins switch it on.
-- Run in Supabase Dashboard > SQL Editor after 0021, then deploy the app code that goes
-- with it (lists read cars.featured from now on). Safe to run more than once.

alter table public.cars add column if not exists featured_until timestamptz;

create index if not exists cars_featured_idx on public.cars (featured_until) where featured_until is not null;

-- Computed field: PostgREST exposes it as cars.featured, usable in select, filters and order.
create or replace function public.featured(c public.cars)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(c.featured_until > now(), false);
$$;

grant execute on function public.featured(public.cars) to anon, authenticated;

-- Sellers cannot feature their own listings: only admins (or the service role) set it.
create or replace function public.guard_car_featured()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.featured_until := null;
  else
    new.featured_until := old.featured_until;
  end if;
  return new;
end;
$$;

drop trigger if exists cars_guard_featured on public.cars;
create trigger cars_guard_featured
  before insert or update on public.cars
  for each row execute function public.guard_car_featured();

-- Tell the seller (notification center, 0021).
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'new_match', 'price_drop', 'offer', 'offer_reply', 'appointment',
  'review', 'wanted_offer', 'car_hidden', 'expiring', 'featured'));

create or replace function public.notify_car_featured()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.featured_until is not null and new.featured_until > now()
     and (old.featured_until is null or old.featured_until <= now()) then
    perform public.notify(
      new.seller_id, 'featured',
      'ประกาศของคุณเป็นประกาศเด่นถึง ' || public.thai_datetime(new.featured_until),
      public.notif_car_label(new.id) || ' · ขึ้นก่อนในหน้าค้นหาและหน้าแรก',
      '/cars/' || new.id,
      'featured:' || new.id || ':' || extract(epoch from new.featured_until)::bigint
    );
  end if;
  return null;
end;
$$;

revoke execute on function public.notify_car_featured() from public, anon, authenticated;

drop trigger if exists cars_notify_featured on public.cars;
create trigger cars_notify_featured
  after update of featured_until on public.cars
  for each row execute function public.notify_car_featured();

notify pgrst, 'reload schema';
