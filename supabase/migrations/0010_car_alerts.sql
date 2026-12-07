-- 2car: push alerts for new cars that match a saved search, and price drops on favorites.
-- Run in Supabase Dashboard > SQL Editor after 0009. Safe to run more than once.
--
-- How it works: a trigger on cars writes one row into car_alerts only when a listing
-- goes live or its price drops (not on view counts or other edits). A Database Webhook
-- on car_alerts INSERT calls the Edge Function push-car-alerts, which finds who to tell.

-- ---------------------------------------------------------------------------
-- Who wants which alerts
-- ---------------------------------------------------------------------------
alter table public.saved_searches
  add column if not exists notify boolean not null default true;

alter table public.profiles
  add column if not exists notify_price_drops boolean not null default true;

-- ---------------------------------------------------------------------------
-- Queue of listing events (service role only: RLS on, no policies)
-- ---------------------------------------------------------------------------
create table if not exists public.car_alerts (
  id         bigint generated always as identity primary key,
  car_id     uuid not null references public.cars (id) on delete cascade,
  kind       text not null check (kind in ('listed', 'price_drop')),
  old_price  integer,
  new_price  integer not null,
  created_at timestamptz not null default now()
);

create index if not exists car_alerts_created_idx on public.car_alerts (created_at);
alter table public.car_alerts enable row level security;

create or replace function public.queue_car_alert()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  -- A listing goes live: new, published from draft, back from sold, or unhidden.
  if new.status = 'active' and new.hidden_at is null
     and (tg_op = 'INSERT' or old.status <> 'active' or old.hidden_at is not null) then
    insert into public.car_alerts (car_id, kind, new_price) values (new.id, 'listed', new.price);
  -- A live listing gets cheaper.
  elsif tg_op = 'UPDATE' and new.price < old.price
     and new.status in ('active', 'reserved') and new.hidden_at is null then
    insert into public.car_alerts (car_id, kind, old_price, new_price) values (new.id, 'price_drop', old.price, new.price);
  end if;
  return null;
end;
$$;

drop trigger if exists cars_queue_alert on public.cars;
create trigger cars_queue_alert
  after insert or update of status, hidden_at, price on public.cars
  for each row execute function public.queue_car_alert();

-- ---------------------------------------------------------------------------
-- Push log: one alert per person per event, and a daily cap (service role only)
-- key: 'listed:<car_id>' or 'drop:<car_id>:<price>'
-- ---------------------------------------------------------------------------
create table if not exists public.push_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  key     text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

create index if not exists push_log_sent_idx on public.push_log (user_id, sent_at desc);
alter table public.push_log enable row level security;
