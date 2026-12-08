-- 2car: cars near me and the map. Run in Supabase Dashboard > SQL Editor after 0017.
-- Safe to run more than once.

-- A dealer can pin their shop on the map. Profiles are public and each user updates
-- only their own row (0001), so no new policies are needed.
alter table public.profiles
  add column if not exists shop_lat double precision,
  add column if not exists shop_lng double precision;

do $$
begin
  alter table public.profiles add constraint profiles_shop_pin_in_thailand check (
    (shop_lat is null and shop_lng is null)
    or (shop_lat between 5 and 21 and shop_lng between 97 and 106)
  );
exception when duplicate_object then null;
end;
$$;

-- Cars on sale per province, for the map (counted in SQL: PostgREST returns at most 1000 rows).
-- security invoker: the usual "who can see which car" policies apply.
create or replace function public.live_cars_by_province()
returns table (province text, cars bigint)
language sql
stable
set search_path = ''
as $$
  select c.province, count(*)
  from public.cars c
  where c.status in ('active', 'reserved')
    and c.hidden_at is null
    and c.expires_at > now()
  group by c.province;
$$;

grant execute on function public.live_cars_by_province() to anon, authenticated;
