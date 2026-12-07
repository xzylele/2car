-- 2car: saved searches (with "new cars since last visit") and price-drop tracking.
-- Run in Supabase Dashboard > SQL Editor after 0004. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Saved searches: private to each user
-- ---------------------------------------------------------------------------
create table if not exists public.saved_searches (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  -- Canonical /cars query string without page/sort, e.g. "body=suv&brand=toyota&maxPrice=600000".
  query        text not null check (char_length(query) <= 500),
  name         text not null check (char_length(name) between 1 and 120),
  last_seen_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  unique (user_id, query)
);

create index if not exists saved_searches_user_idx on public.saved_searches (user_id, created_at desc);

alter table public.saved_searches enable row level security;

drop policy if exists "users manage own saved searches" on public.saved_searches;
create policy "users manage own saved searches"
  on public.saved_searches for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Price drops: the database remembers the price before a cut.
-- previous_price stays set while the price is below it (several cuts keep the
-- original price), and clears once the price goes back up to it.
-- Sellers cannot write these columns: the trigger always decides.
-- ---------------------------------------------------------------------------
alter table public.cars
  add column if not exists previous_price   integer,
  add column if not exists price_dropped_at timestamptz;

create or replace function public.track_price_drop()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    new.previous_price := null;
    new.price_dropped_at := null;
    return new;
  end if;

  if new.price < old.price then
    new.previous_price := coalesce(old.previous_price, old.price);
    new.price_dropped_at := now();
  elsif new.price > old.price and new.price >= coalesce(old.previous_price, 0) then
    new.previous_price := null;
    new.price_dropped_at := null;
  else
    new.previous_price := old.previous_price;
    new.price_dropped_at := old.price_dropped_at;
  end if;
  return new;
end;
$$;

drop trigger if exists cars_track_price_drop on public.cars;
create trigger cars_track_price_drop
  before insert or update on public.cars
  for each row execute function public.track_price_drop();
