-- 2car: listings expire 60 days after they go live; the seller renews them in one click.
-- Run in Supabase Dashboard > SQL Editor after 0013. Safe to run more than once.
--
-- How it works: cars.expires_at is set when a listing goes live (insert, or published from
-- draft / back from sold) and only renew_car() moves it later. Nothing has to run on a
-- schedule: the computed field cars.expired (expires_at <= now()) is evaluated at query time,
-- and public lists filter on it. An expired car keeps its page (with a notice) and its chats.

-- ---------------------------------------------------------------------------
-- Column + backfill: every listing that exists today gets a fresh 60 days.
-- ---------------------------------------------------------------------------
alter table public.cars add column if not exists expires_at timestamptz;

update public.cars set expires_at = now() + interval '60 days' where expires_at is null;

alter table public.cars alter column expires_at set default now() + interval '60 days';
alter table public.cars alter column expires_at set not null;

create index if not exists cars_expires_idx on public.cars (expires_at);

-- Computed field: PostgREST exposes it as cars.expired, usable in select and filters
-- (e.g. ?expired=is.false) without the app having to know the current time.
create or replace function public.expired(c public.cars)
returns boolean
language sql
stable
set search_path = ''
as $$
  select c.expires_at <= now();
$$;

grant execute on function public.expired(public.cars) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Sellers cannot set expires_at themselves: it is set when a listing goes live
-- and moved only by renew_car() (or an admin).
-- ---------------------------------------------------------------------------
create or replace function public.guard_car_expiry()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.expires_at := now() + interval '60 days';
  else
    new.expires_at := old.expires_at;
    -- Published from draft, or put back on sale after being sold: a fresh 60 days.
    if new.status in ('active', 'reserved') and old.status in ('draft', 'sold') then
      new.expires_at := now() + interval '60 days';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists cars_guard_expiry on public.cars;
create trigger cars_guard_expiry
  before insert or update on public.cars
  for each row execute function public.guard_car_expiry();

-- ---------------------------------------------------------------------------
-- Renew: allowed in the last 7 days before expiry, or any time after it.
-- An expired listing that is renewed also goes back to the top of "latest".
-- Returns the new expiry, or raises 'not_allowed' / 'too_early'.
-- ---------------------------------------------------------------------------
create or replace function public.renew_car(p_car_id uuid)
returns timestamptz
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.cars;
  v_until timestamptz := now() + interval '60 days';
begin
  select * into c from public.cars where id = p_car_id;
  if c.id is null
     or c.seller_id is distinct from (select auth.uid())
     or c.status not in ('active', 'reserved')
     or c.hidden_at is not null
     or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if c.expires_at > now() + interval '7 days' then
    raise exception 'too_early';
  end if;
  if c.expires_at <= now() then
    update public.cars set expires_at = v_until, listed_at = now() where id = p_car_id;
  else
    update public.cars set expires_at = v_until where id = p_car_id;
  end if;
  return v_until;
end;
$$;

revoke all on function public.renew_car(uuid) from public, anon;
grant execute on function public.renew_car(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Bump: same as 0006, but an expired listing must be renewed first ('expired').
-- ---------------------------------------------------------------------------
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
  if c.expires_at <= now() then
    raise exception 'expired';
  end if;
  if c.bumped_at is not null and c.bumped_at > now() - interval '24 hours' then
    raise exception 'wait';
  end if;
  update public.cars set listed_at = now(), bumped_at = now() where id = p_car_id;
  return now();
end;
$$;

grant execute on function public.bump_car(uuid) to authenticated;
