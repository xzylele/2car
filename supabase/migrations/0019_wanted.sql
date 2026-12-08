-- 2car: "ประกาศขอซื้อ" (wanted ads). A buyer posts the car they want and a budget;
-- sellers offer one of their live listings, which opens a chat with the buyer.
-- Run in Supabase Dashboard > SQL Editor after 0018. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Wanted ads
-- ---------------------------------------------------------------------------
create table if not exists public.wanted_ads (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  brand_id     integer references public.brands (id) on delete set null,
  model        text check (char_length(model) between 1 and 60),
  body_type    text check (body_type in ('sedan', 'hatchback', 'suv', 'pickup', 'van', 'coupe', 'other')),
  transmission text check (transmission in ('auto', 'manual')),
  fuel         text check (fuel in ('gasoline', 'diesel', 'hybrid', 'ev', 'lpg_cng')),
  min_year     integer check (min_year between 1970 and 2100),
  max_year     integer check (max_year between 1970 and 2100),
  max_price    integer not null check (max_price between 10000 and 50000000),
  max_mileage  integer check (max_mileage between 1000 and 1000000),
  province     text check (char_length(province) <= 40),
  note         text check (char_length(note) <= 500),
  status       text not null default 'open' check (status in ('open', 'found', 'closed')),
  offer_count  integer not null default 0,
  expires_at   timestamptz not null default now() + interval '30 days',
  hidden_at    timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (min_year is null or max_year is null or min_year <= max_year)
);

create index if not exists wanted_ads_open_idx on public.wanted_ads (created_at desc) where status = 'open' and hidden_at is null;
create index if not exists wanted_ads_user_idx on public.wanted_ads (user_id, created_at desc);

alter table public.wanted_ads enable row level security;

-- Everyone sees open, unexpired, unhidden ads; owners and admins see all of theirs.
drop policy if exists "read wanted ads" on public.wanted_ads;
create policy "read wanted ads"
  on public.wanted_ads for select to anon, authenticated
  using (
    (status = 'open' and hidden_at is null and expires_at > now())
    or user_id = (select auth.uid())
    or (select public.is_admin())
  );

drop policy if exists "owners add wanted ads" on public.wanted_ads;
create policy "owners add wanted ads"
  on public.wanted_ads for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.is_banned()));

drop policy if exists "owners edit wanted ads" on public.wanted_ads;
create policy "owners edit wanted ads"
  on public.wanted_ads for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and not (select public.is_banned()));

drop policy if exists "owners delete wanted ads" on public.wanted_ads;
create policy "owners delete wanted ads"
  on public.wanted_ads for delete to authenticated
  using (user_id = (select auth.uid()));

-- Admins can hide spam.
drop policy if exists "admins moderate wanted ads" on public.wanted_ads;
create policy "admins moderate wanted ads"
  on public.wanted_ads for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Owners cannot touch the counters or moderation; at most 3 open ads each;
-- reopening or editing gives the ad another 30 days.
create or replace function public.before_wanted_ad_write()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.offer_count := 0;
    new.hidden_at := null;
    new.created_at := now();
    new.expires_at := now() + interval '30 days';
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    if coalesce(current_setting('app.wanted_system', true), '') = 'on' then
      -- offer_car_for_wanted bumping the counter: nothing else changes.
      new.expires_at := old.expires_at;
    else
      new.offer_count := old.offer_count;
      if not public.is_admin() then
        new.hidden_at := old.hidden_at;
      end if;
      -- An edit or a reopen by the owner keeps the ad up for another 30 days.
      if new.status = 'open' and new.user_id = (select auth.uid()) then
        new.expires_at := now() + interval '30 days';
      else
        new.expires_at := old.expires_at;
      end if;
    end if;
  end if;
  new.updated_at := now();
  new.model := nullif(btrim(new.model), '');
  new.note := nullif(btrim(new.note), '');

  if new.status = 'open' and (tg_op = 'INSERT' or old.status <> 'open' or old.expires_at <= now()) and
     (select count(*) from public.wanted_ads
      where user_id = new.user_id and status = 'open' and expires_at > now() and id <> new.id) >= 3 then
    raise exception 'wanted_limit';
  end if;
  return new;
end;
$$;

drop trigger if exists wanted_ads_before_write on public.wanted_ads;
create trigger wanted_ads_before_write
  before insert or update on public.wanted_ads
  for each row execute function public.before_wanted_ad_write();

-- ---------------------------------------------------------------------------
-- Offers from sellers: one row per car per ad (read by the buyer and that seller)
-- ---------------------------------------------------------------------------
create table if not exists public.wanted_offers (
  id              uuid primary key default gen_random_uuid(),
  wanted_id       uuid not null references public.wanted_ads (id) on delete cascade,
  car_id          uuid not null references public.cars (id) on delete cascade,
  seller_id       uuid not null references public.profiles (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (wanted_id, car_id)
);

create index if not exists wanted_offers_seller_idx on public.wanted_offers (seller_id, created_at desc);

alter table public.wanted_offers enable row level security;

drop policy if exists "buyer and seller read wanted offers" on public.wanted_offers;
create policy "buyer and seller read wanted offers"
  on public.wanted_offers for select to authenticated
  using (
    seller_id = (select auth.uid())
    or exists (select 1 from public.wanted_ads w where w.id = wanted_id and w.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- Offer one of my live cars to a wanted ad: opens (or reuses) the chat about that
-- car with the buyer and posts a card. Returns the conversation id.
-- The car must roughly fit: same brand and body type when the ad names them,
-- and a price at most 15% over the budget.
-- ---------------------------------------------------------------------------
create or replace function public.offer_car_for_wanted(p_wanted uuid, p_car uuid, p_note text default null)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me    uuid := (select auth.uid());
  w     public.wanted_ads;
  car   public.cars;
  brand text;
  title text;
  conv  uuid;
  note  text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if me is null then
    raise exception 'login';
  end if;
  if public.is_banned() then
    raise exception 'banned';
  end if;

  select * into w from public.wanted_ads where id = p_wanted;
  if w.id is null or w.status <> 'open' or w.hidden_at is not null or w.expires_at <= now() then
    raise exception 'not_found';
  end if;
  if w.user_id = me then
    raise exception 'own';
  end if;

  select * into car from public.cars where id = p_car;
  if car.id is null or car.seller_id <> me or car.status not in ('active', 'reserved')
     or car.hidden_at is not null or car.expires_at <= now() then
    raise exception 'car';
  end if;
  if (w.brand_id is not null and car.brand_id <> w.brand_id)
     or (w.body_type is not null and car.body_type <> w.body_type)
     or car.price > w.max_price * 1.15 then
    raise exception 'no_match';
  end if;

  if exists (select 1 from public.wanted_offers where wanted_id = w.id and car_id = car.id) then
    raise exception 'already';
  end if;
  if (select count(*) from public.wanted_offers where wanted_id = w.id and seller_id = me) >= 3 then
    raise exception 'too_many';
  end if;
  if (select count(*) from public.wanted_offers where seller_id = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;
  if note is not null and char_length(note) > 500 then
    raise exception 'note';
  end if;

  -- Same chat as if the buyer had pressed "แชทกับผู้ขาย" on this car.
  select id into conv from public.conversations where car_id = car.id and buyer_id = w.user_id;
  if conv is null then
    select name into brand from public.brands where id = car.brand_id;
    title := concat_ws(' ', car.year::text, brand, car.model, car.sub_model);
    insert into public.conversations (car_id, car_title, buyer_id, seller_id)
    values (car.id, title, w.user_id, me)
    returning id into conv;
  else
    select car_title into title from public.conversations where id = conv;
  end if;
  if (select blocked_by from public.conversations where id = conv) is not null then
    raise exception 'blocked';
  end if;

  insert into public.wanted_offers (wanted_id, car_id, seller_id, conversation_id)
  values (w.id, car.id, me, conv);

  perform set_config('app.wanted_system', 'on', true);
  update public.wanted_ads set offer_count = offer_count + 1 where id = w.id;
  perform set_config('app.wanted_system', '', true);

  perform public.post_chat_event(
    conv, me, 'event', null,
    'เสนอรถให้ประกาศขอซื้อของคุณ: ' || title || ' ราคา ' || public.thb(car.price)
  );
  if note is not null then
    insert into public.messages (conversation_id, sender_id, body) values (conv, me, note);
  end if;
  return conv;
end;
$$;

grant execute on function public.offer_car_for_wanted(uuid, uuid, text) to authenticated;
