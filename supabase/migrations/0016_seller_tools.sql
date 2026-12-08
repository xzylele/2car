-- 2car: tools for sellers — automatic price-drop plans and shop pages for dealers.
-- Run in Supabase Dashboard > SQL Editor after 0015. Safe to run more than once.

-- ===========================================================================
-- 1. Automatic price drops
--    A seller sets "lower by <step> every <n> days, never below <floor>".
--    apply_price_plans() runs every hour (pg_cron, below). Each cut is an ordinary
--    price update, so the existing price-drop alerts (0010) tell everyone who saved the car.
-- ===========================================================================
create table if not exists public.price_plans (
  car_id          uuid primary key references public.cars (id) on delete cascade,
  step            integer not null check (step between 1000 and 1000000),
  every_days      integer not null check (every_days between 3 and 60),
  floor_price     integer not null check (floor_price > 0),
  next_at         timestamptz not null,
  drops           integer not null default 0,
  last_dropped_at timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists price_plans_next_idx on public.price_plans (next_at);
alter table public.price_plans enable row level security;

-- Sellers read their own plans; every change goes through the functions below.
drop policy if exists "sellers read own price plans" on public.price_plans;
create policy "sellers read own price plans" on public.price_plans
  for select to authenticated
  using (exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid())));

-- Create or replace the plan for one of my live cars. Raises 'not_allowed' / 'bad_floor'.
create or replace function public.set_price_plan(p_car uuid, p_step int, p_every_days int, p_floor int)
returns timestamptz
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.cars;
  v_next timestamptz := now() + make_interval(days => p_every_days);
begin
  select * into c from public.cars where id = p_car;
  if c.id is null
     or c.seller_id is distinct from (select auth.uid())
     or c.status not in ('active', 'reserved')
     or c.hidden_at is not null
     or c.expires_at <= now()
     or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if p_floor is null or p_floor >= c.price or p_floor < 1000 then
    raise exception 'bad_floor';
  end if;
  insert into public.price_plans (car_id, step, every_days, floor_price, next_at)
  values (p_car, p_step, p_every_days, p_floor, v_next)
  on conflict (car_id) do update
    set step = excluded.step,
        every_days = excluded.every_days,
        floor_price = excluded.floor_price,
        next_at = excluded.next_at;
  return v_next;
end;
$$;

create or replace function public.clear_price_plan(p_car uuid)
returns void
language sql
security definer set search_path = ''
as $$
  delete from public.price_plans p
  using public.cars c
  where p.car_id = p_car and c.id = p.car_id and c.seller_id = (select auth.uid());
$$;

revoke all on function public.set_price_plan(uuid, int, int, int) from public, anon;
revoke all on function public.clear_price_plan(uuid) from public, anon;
grant execute on function public.set_price_plan(uuid, int, int, int) to authenticated;
grant execute on function public.clear_price_plan(uuid) to authenticated;

-- Applies every plan that is due. Reserved, hidden or expired cars wait for their next turn;
-- sold cars and drafts lose the plan. A plan ends once the floor is reached.
create or replace function public.apply_price_plans()
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  r record;
  v_new int;
  v_done int := 0;
begin
  for r in
    select p.*, c.price, c.status, c.hidden_at, c.expires_at
    from public.price_plans p
    join public.cars c on c.id = p.car_id
    where p.next_at <= now()
    for update of p skip locked
  loop
    if r.status not in ('active', 'reserved') then
      delete from public.price_plans where car_id = r.car_id; -- sold or back to draft: the plan ends
      continue;
    end if;
    if r.status <> 'active' or r.hidden_at is not null or r.expires_at <= now() then
      update public.price_plans set next_at = now() + make_interval(days => r.every_days) where car_id = r.car_id;
      continue;
    end if;
    v_new := greatest(r.price - r.step, r.floor_price);
    if v_new < r.price then
      update public.cars set price = v_new where id = r.car_id;
      v_done := v_done + 1;
    end if;
    if v_new <= r.floor_price then
      delete from public.price_plans where car_id = r.car_id;
    else
      update public.price_plans
        set drops = drops + 1, last_dropped_at = now(), next_at = now() + make_interval(days => r.every_days)
        where car_id = r.car_id;
    end if;
  end loop;
  return v_done;
end;
$$;

revoke all on function public.apply_price_plans() from public, anon, authenticated;

-- Run it every hour. pg_cron ships with Supabase; if it cannot be enabled here, turn it on
-- under Database > Extensions and run this file again.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = '2car-price-plans';
  perform cron.schedule('2car-price-plans', '7 * * * *', 'select public.apply_price_plans()');
exception when others then
  raise notice 'pg_cron is not available (%): price plans will not run until it is enabled', sqlerrm;
end;
$$;

-- ===========================================================================
-- 2. Shop pages: a dealer picks a short address (/shop/<slug>) and adds a banner,
--    an about text, opening hours and an address. Profiles are already public and
--    each user updates only their own row (0001), so no new policies are needed.
-- ===========================================================================
alter table public.profiles
  add column if not exists shop_slug        text,
  add column if not exists shop_about       text,
  add column if not exists shop_hours       text,
  add column if not exists shop_address     text,
  add column if not exists shop_banner_path text;

do $$
begin
  alter table public.profiles add constraint profiles_shop_slug_format
    check (shop_slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$');
exception when duplicate_object then null;
end;
$$;

do $$
begin
  alter table public.profiles add constraint profiles_shop_text_length
    check (
      char_length(shop_about) <= 1000
      and char_length(shop_hours) <= 200
      and char_length(shop_address) <= 300
    );
exception when duplicate_object then null;
end;
$$;

create unique index if not exists profiles_shop_slug_idx on public.profiles (shop_slug) where shop_slug is not null;
