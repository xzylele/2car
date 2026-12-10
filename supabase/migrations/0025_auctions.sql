-- 2car: quick-sale auctions ("ประมูลขายด่วน").
-- A seller opens an auction on a live listing for 24 / 48 / 72 hours from a start price.
-- Signed-in buyers (dealers with a shop are told about new auctions) bid upwards, at least
-- ฿1,000 over the top bid; a bid in the last 5 minutes adds 5 minutes. The seller may accept
-- the top bid at any time, or after the end: that opens (or reuses) a chat with the winner,
-- posts it there and marks the car reserved. Nothing is binding: it is a fast way to get offers.
-- Run in Supabase Dashboard > SQL Editor after 0024. Safe to run more than once.

create table if not exists public.auctions (
  id            uuid primary key default gen_random_uuid(),
  car_id        uuid not null references public.cars (id) on delete cascade,
  seller_id     uuid not null references public.profiles (id) on delete cascade,
  start_price   integer not null check (start_price between 1000 and 100000000),
  min_increment integer not null default 1000 check (min_increment between 500 and 1000000),
  -- Top bid so far, kept by place_bid (null: no bids yet).
  current_price integer,
  bid_count     integer not null default 0,
  ends_at       timestamptz not null,
  status        text not null default 'open' check (status in ('open', 'ended', 'accepted', 'cancelled')),
  winner_bid_id bigint,
  created_at    timestamptz not null default now(),
  closed_at     timestamptz
);

-- One running auction per listing.
create unique index if not exists auctions_one_open on public.auctions (car_id) where status = 'open';
create index if not exists auctions_open_ends_idx on public.auctions (ends_at) where status = 'open';
create index if not exists auctions_seller_idx on public.auctions (seller_id, created_at desc);

create table if not exists public.auction_bids (
  id         bigint generated always as identity primary key,
  auction_id uuid not null references public.auctions (id) on delete cascade,
  bidder_id  uuid not null references public.profiles (id) on delete cascade,
  amount     integer not null check (amount between 1000 and 100000000),
  created_at timestamptz not null default now()
);

create index if not exists auction_bids_auction_idx on public.auction_bids (auction_id, amount desc);
create index if not exists auction_bids_bidder_idx on public.auction_bids (bidder_id, created_at desc);

alter table public.auctions enable row level security;
alter table public.auction_bids enable row level security;

-- Auctions of visible listings are public (price, count, end time; never who bid).
drop policy if exists "auctions are public" on public.auctions;
create policy "auctions are public"
  on public.auctions for select to anon, authenticated
  using (
    exists (select 1 from public.cars c where c.id = car_id and c.status <> 'draft' and c.hidden_at is null)
    or seller_id = (select auth.uid())
    or (select public.is_admin())
  );

-- Bids: each bidder sees their own, the seller and admins see all. Others use auction_bid_history().
drop policy if exists "bidders, sellers and admins read bids" on public.auction_bids;
create policy "bidders, sellers and admins read bids"
  on public.auction_bids for select to authenticated
  using (
    bidder_id = (select auth.uid())
    or exists (select 1 from public.auctions a where a.id = auction_id and a.seller_id = (select auth.uid()))
    or (select public.is_admin())
  );

-- Computed field cars.auction_ends_at: end of the running auction, for badges and lists.
create or replace function public.auction_ends_at(c public.cars)
returns timestamptz
language sql
stable
security definer set search_path = ''
as $$
  select a.ends_at from public.auctions a where a.car_id = c.id and a.status = 'open' and a.ends_at > now();
$$;

grant execute on function public.auction_ends_at(public.cars) to anon, authenticated;

-- Notifications: new kind.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'new_match', 'price_drop', 'offer', 'offer_reply', 'appointment',
  'review', 'wanted_offer', 'car_hidden', 'expiring', 'featured', 'featured_request', 'auction'));

-- ---------------------------------------------------------------------------
-- Seller opens an auction. Raises 'not_allowed', 'invalid', 'open' (one is running).
-- ---------------------------------------------------------------------------
create or replace function public.start_auction(p_car uuid, p_hours integer, p_start_price integer)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  c      public.cars;
  new_id uuid;
  label  text;
  d      record;
begin
  select * into c from public.cars where id = p_car;
  if me is null or c.id is null or c.seller_id <> me
     or c.status <> 'active' or c.hidden_at is not null or c.expires_at <= now()
     or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if p_hours not in (24, 48, 72) or p_start_price is null or p_start_price < 1000 or p_start_price > 100000000 then
    raise exception 'invalid';
  end if;
  if exists (select 1 from public.auctions where car_id = p_car and status = 'open') then
    raise exception 'open';
  end if;

  insert into public.auctions (car_id, seller_id, start_price, ends_at)
  values (p_car, me, p_start_price, now() + make_interval(hours => p_hours))
  returning id into new_id;

  -- Tell dealers (a shop page or the dealer role), at most 200 of them.
  label := public.notif_car_label(p_car);
  for d in
    select p.id from public.profiles p
    where (p.shop_slug is not null or p.role = 'dealer') and p.banned_at is null and p.id <> me
    limit 200
  loop
    perform public.notify(
      d.id, 'auction', 'รถเข้าประมูลใหม่ เริ่ม ' || public.thb(p_start_price),
      label || ' · ปิด ' || public.thai_datetime(now() + make_interval(hours => p_hours)),
      '/cars/' || p_car, 'auction:' || new_id || ':new'
    );
  end loop;
  return new_id;
end;
$$;

-- Seller cancels while nobody has bid.
create or replace function public.cancel_auction(p_auction uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.auctions set status = 'cancelled', closed_at = now()
  where id = p_auction and seller_id = (select auth.uid()) and status = 'open' and bid_count = 0;
  if not found then
    raise exception 'not_allowed';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bid. Raises 'login', 'not_allowed', 'own', 'closed', 'too_low', 'rate_limited'.
-- Returns the new end time (moved on by a late bid).
-- ---------------------------------------------------------------------------
create or replace function public.place_bid(p_auction uuid, p_amount integer)
returns timestamptz
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  a      public.auctions;
  c      public.cars;
  prev   uuid;
  v_min  integer;
  v_ends timestamptz;
  bid_id bigint;
  label  text;
begin
  if me is null then
    raise exception 'login';
  end if;
  if public.is_banned() then
    raise exception 'not_allowed';
  end if;
  select * into a from public.auctions where id = p_auction for update;
  if a.id is null then
    raise exception 'not_allowed';
  end if;
  if a.seller_id = me then
    raise exception 'own';
  end if;
  select * into c from public.cars where id = a.car_id;
  if a.status <> 'open' or a.ends_at <= now() or c.status <> 'active' or c.hidden_at is not null then
    raise exception 'closed';
  end if;
  v_min := coalesce(a.current_price + a.min_increment, a.start_price);
  if p_amount is null or p_amount < v_min or p_amount > 100000000 then
    raise exception 'too_low';
  end if;
  if (select count(*) from public.auction_bids
      where bidder_id = me and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;

  select b.bidder_id into prev from public.auction_bids b
  where b.auction_id = a.id order by b.amount desc, b.id limit 1;

  insert into public.auction_bids (auction_id, bidder_id, amount)
  values (a.id, me, p_amount)
  returning id into bid_id;

  -- A late bid gives everyone 5 more minutes.
  v_ends := greatest(a.ends_at, now() + interval '5 minutes');
  update public.auctions
  set current_price = p_amount, bid_count = bid_count + 1, ends_at = v_ends
  where id = a.id;

  label := public.notif_car_label(a.car_id);
  perform public.notify(
    a.seller_id, 'auction', 'มีราคาประมูลใหม่ ' || public.thb(p_amount),
    label || ' · ' || (a.bid_count + 1) || ' ราคา', '/cars/' || a.car_id, 'auction:' || a.id || ':bid:' || bid_id
  );
  if prev is not null and prev <> me then
    perform public.notify(
      prev, 'auction', 'มีคนเสนอสูงกว่าคุณ ' || public.thb(p_amount),
      label || ' · เสนอใหม่ได้ก่อนปิด', '/cars/' || a.car_id, 'auction:' || a.id || ':outbid:' || bid_id
    );
  end if;
  return v_ends;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public bid history: amounts and times, bidders as "ผู้เสนอ 1, 2, ..."; the seller and
-- admins also get names. is_me marks the caller's own bids.
-- ---------------------------------------------------------------------------
create or replace function public.auction_bid_history(p_auction uuid)
returns table (amount integer, created_at timestamptz, bidder_no integer, bidder_name text, is_me boolean)
language sql
stable
security definer set search_path = ''
as $$
  with a as (
    select x.* from public.auctions x
    join public.cars c on c.id = x.car_id
    where x.id = p_auction
      and (c.status <> 'draft' and c.hidden_at is null or x.seller_id = (select auth.uid()) or public.is_admin())
  ),
  firsts as (
    select b.bidder_id, row_number() over (order by min(b.id))::int as no
    from public.auction_bids b join a on a.id = b.auction_id
    group by b.bidder_id
  )
  select b.amount, b.created_at, f.no,
         case when a.seller_id = (select auth.uid()) or public.is_admin() then p.display_name end,
         b.bidder_id = (select auth.uid())
  from public.auction_bids b
  join a on a.id = b.auction_id
  join firsts f on f.bidder_id = b.bidder_id
  left join public.profiles p on p.id = b.bidder_id
  order by b.amount desc, b.id
  limit 50;
$$;

-- ---------------------------------------------------------------------------
-- Seller accepts the top bid (any time once there is one): chat with the winner, car reserved.
-- Returns the conversation id. Raises 'not_allowed', 'no_bids'.
-- ---------------------------------------------------------------------------
create or replace function public.accept_top_bid(p_auction uuid)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me    uuid := (select auth.uid());
  a     public.auctions;
  c     public.cars;
  top   public.auction_bids;
  conv  uuid;
  brand text;
begin
  select * into a from public.auctions where id = p_auction for update;
  if me is null or a.id is null or a.seller_id <> me or a.status not in ('open', 'ended') or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  select * into top from public.auction_bids where auction_id = a.id order by amount desc, id limit 1;
  if top.id is null then
    raise exception 'no_bids';
  end if;
  select * into c from public.cars where id = a.car_id;
  if c.status not in ('active', 'reserved') then
    raise exception 'not_allowed';
  end if;

  select id into conv from public.conversations where car_id = c.id and buyer_id = top.bidder_id;
  if conv is null then
    select name into brand from public.brands where id = c.brand_id;
    insert into public.conversations (car_id, car_title, buyer_id, seller_id)
    values (c.id, concat_ws(' ', c.year::text, brand, c.model, c.sub_model), top.bidder_id, me)
    returning id into conv;
  end if;

  update public.auctions
  set status = 'accepted', winner_bid_id = top.id, closed_at = now(), ends_at = least(ends_at, now())
  where id = a.id;
  update public.cars set status = 'reserved' where id = c.id and status = 'active';

  if not exists (select 1 from public.conversations where id = conv and blocked_by is not null) then
    perform public.post_chat_event(conv, me, 'event', null,
      'ผู้ขายรับราคาประมูล ' || public.thb(top.amount) || ' แล้ว คุยนัดดูรถและรายละเอียดต่อในแชทนี้ได้เลย');
  end if;
  perform public.notify(
    top.bidder_id, 'auction', 'คุณชนะประมูล ' || public.thb(top.amount),
    public.notif_car_label(c.id) || ' · ผู้ขายรับราคาแล้ว คุยต่อในแชท',
    '/messages/' || conv, 'auction:' || a.id || ':won'
  );
  return conv;
end;
$$;

-- ---------------------------------------------------------------------------
-- Every 5 minutes: close auctions whose time is up and tell the seller and the top bidder.
-- ---------------------------------------------------------------------------
create or replace function public.close_ended_auctions()
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  a     public.auctions;
  top   public.auction_bids;
  label text;
  n     integer := 0;
begin
  for a in
    select * from public.auctions where status = 'open' and ends_at <= now() for update skip locked
  loop
    update public.auctions set status = 'ended', closed_at = now() where id = a.id;
    label := public.notif_car_label(a.car_id);
    select * into top from public.auction_bids where auction_id = a.id order by amount desc, id limit 1;
    if top.id is null then
      perform public.notify(a.seller_id, 'auction', 'ประมูลจบแล้ว ไม่มีคนเสนอราคา',
        label || ' · เปิดประมูลใหม่ได้ที่ประกาศของฉัน', '/my/cars', 'auction:' || a.id || ':ended');
    else
      perform public.notify(a.seller_id, 'auction', 'ประมูลจบแล้ว ราคาสูงสุด ' || public.thb(top.amount),
        label || ' · กดรับราคาได้ที่ประกาศของฉัน', '/my/cars', 'auction:' || a.id || ':ended');
      perform public.notify(top.bidder_id, 'auction', 'ประมูลจบแล้ว คุณเสนอสูงสุด ' || public.thb(top.amount),
        label || ' · รอผู้ขายตอบรับ', '/cars/' || a.car_id, 'auction:' || a.id || ':top');
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = '2car-close-auctions';
  perform cron.schedule('2car-close-auctions', '*/5 * * * *', 'select public.close_ended_auctions()');
exception when others then
  raise notice 'pg_cron is not available (%): auctions will not be closed automatically', sqlerrm;
end;
$$;

-- A listing that leaves the market ends its auction.
create or replace function public.end_auction_with_car()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.status in ('sold', 'draft') or new.hidden_at is not null then
    update public.auctions set status = 'cancelled', closed_at = now()
    where car_id = new.id and status = 'open';
  end if;
  return null;
end;
$$;

drop trigger if exists cars_end_auction on public.cars;
create trigger cars_end_auction
  after update of status, hidden_at on public.cars
  for each row execute function public.end_auction_with_car();

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.start_auction(uuid, integer, integer)',
    'public.cancel_auction(uuid)',
    'public.place_bid(uuid, integer)',
    'public.accept_top_bid(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  execute 'revoke execute on function public.auction_bid_history(uuid) from public';
  execute 'grant execute on function public.auction_bid_history(uuid) to anon, authenticated';
  foreach f in array array['public.close_ended_auctions()', 'public.end_auction_with_car()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

-- Realtime: the car page updates as bids come in (RLS applies).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'auctions'
  ) then
    alter publication supabase_realtime add table public.auctions;
  end if;
end $$;

notify pgrst, 'reload schema';
