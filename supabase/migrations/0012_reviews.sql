-- 2car: seller reviews.
--
-- When a seller marks a listing as sold they can say which chat the buyer came from.
-- That records a sale, and only that buyer can then rate the seller (1-5 stars + text).
-- Sellers can answer a review once; admins can hide a review that breaks the rules.
-- A sale with a review can no longer be moved to another buyer, so a seller cannot
-- get rid of a bad review by re-listing the car.
--
-- Run in Supabase Dashboard > SQL Editor after 0011. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Sales: who bought which car (one buyer per car)
-- ---------------------------------------------------------------------------
create table if not exists public.sales (
  conversation_id uuid primary key references public.conversations (id) on delete cascade,
  car_id          uuid references public.cars (id) on delete set null,
  car_title       text not null,
  seller_id       uuid not null references public.profiles (id) on delete cascade,
  buyer_id        uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now()
);

create unique index if not exists sales_car_idx on public.sales (car_id) where car_id is not null;
create index if not exists sales_buyer_idx on public.sales (buyer_id, created_at desc);
create index if not exists sales_seller_idx on public.sales (seller_id, created_at desc);

alter table public.sales enable row level security;

drop policy if exists "participants read sales" on public.sales;
create policy "participants read sales"
  on public.sales for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id) or (select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Reviews (one per sale)
-- ---------------------------------------------------------------------------
create table if not exists public.reviews (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null unique references public.sales (conversation_id) on delete cascade,
  seller_id       uuid not null references public.profiles (id) on delete cascade,
  buyer_id        uuid not null references public.profiles (id) on delete cascade,
  car_title       text not null,
  rating          smallint not null check (rating between 1 and 5),
  body            text check (body is null or char_length(body) <= 1000),
  reply           text check (reply is null or char_length(reply) <= 1000),
  replied_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  hidden_at       timestamptz,
  hidden_reason   text
);

create index if not exists reviews_seller_idx on public.reviews (seller_id, created_at desc);
create index if not exists reviews_recent_idx on public.reviews (created_at desc);

alter table public.reviews enable row level security;

-- Everyone sees visible reviews; the two people involved and admins also see hidden ones.
drop policy if exists "visible reviews are public" on public.reviews;
create policy "visible reviews are public"
  on public.reviews for select to anon, authenticated
  using (hidden_at is null);

drop policy if exists "participants and admins read reviews" on public.reviews;
create policy "participants and admins read reviews"
  on public.reviews for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id) or (select public.is_admin()));

-- No insert/update/delete policies: all writes go through the functions below.

-- ---------------------------------------------------------------------------
-- Seller marks a car as sold, optionally to the buyer of one of its chats
-- ---------------------------------------------------------------------------
create or replace function public.mark_car_sold(p_car uuid, p_conversation uuid default null)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  me  uuid := (select auth.uid());
  car public.cars;
  c   public.conversations;
  prev public.sales;
begin
  if me is null or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  select * into car from public.cars where id = p_car;
  if car.id is null or car.seller_id <> me then
    raise exception 'not_found';
  end if;

  if p_conversation is not null then
    select * into c from public.conversations where id = p_conversation;
    if c.id is null or c.car_id is distinct from p_car or c.seller_id <> me then
      raise exception 'not_found';
    end if;
  end if;

  select * into prev from public.sales where car_id = p_car;
  if prev.conversation_id is not null and prev.conversation_id is distinct from p_conversation then
    if exists (select 1 from public.reviews r where r.conversation_id = prev.conversation_id) then
      -- The buyer already reviewed: the sale stays as it is.
      if p_conversation is not null then
        raise exception 'reviewed';
      end if;
    else
      delete from public.sales where conversation_id = prev.conversation_id;
    end if;
  end if;

  update public.cars set status = 'sold' where id = p_car and status <> 'sold';

  if p_conversation is not null and prev.conversation_id is distinct from p_conversation then
    insert into public.sales (conversation_id, car_id, car_title, seller_id, buyer_id)
    values (c.id, car.id, c.car_title, me, c.buyer_id);
    if c.blocked_by is null then
      perform public.post_chat_event(
        c.id, me, 'event', null,
        'ยืนยันการขายรถคันนี้แล้ว ⭐ ผู้ซื้อให้คะแนนผู้ขายได้ที่เมนู "รีวิว"'
      );
    end if;
  end if;
end;
$$;

grant execute on function public.mark_car_sold(uuid, uuid) to authenticated;

-- Re-listing a sold car forgets its buyer, unless that buyer already wrote a review.
create or replace function public.forget_sale_on_relist()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if old.status = 'sold' and new.status <> 'sold' then
    delete from public.sales s
    where s.car_id = new.id
      and not exists (select 1 from public.reviews r where r.conversation_id = s.conversation_id);
  end if;
  return new;
end;
$$;

revoke execute on function public.forget_sale_on_relist() from public, anon, authenticated;

drop trigger if exists cars_forget_sale_on_relist on public.cars;
create trigger cars_forget_sale_on_relist
  after update of status on public.cars
  for each row execute function public.forget_sale_on_relist();

-- ---------------------------------------------------------------------------
-- Buyer writes (or, within 30 days, edits) the review
-- ---------------------------------------------------------------------------
create or replace function public.submit_review(p_conversation uuid, p_rating integer, p_body text default null)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  s      public.sales;
  r      public.reviews;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  new_id uuid;
begin
  if me is null or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  select * into s from public.sales where conversation_id = p_conversation;
  if s.conversation_id is null or s.buyer_id <> me then
    raise exception 'not_found';
  end if;
  if p_rating is null or p_rating not between 1 and 5 or char_length(coalesce(v_body, '')) > 1000 then
    raise exception 'invalid';
  end if;

  select * into r from public.reviews where conversation_id = p_conversation;
  if r.id is not null then
    if r.created_at < now() - interval '30 days' then
      raise exception 'too_late';
    end if;
    update public.reviews set rating = p_rating, body = v_body, updated_at = now()
    where reviews.id = r.id;
    return r.id;
  end if;

  insert into public.reviews (conversation_id, seller_id, buyer_id, car_title, rating, body)
  values (s.conversation_id, s.seller_id, me, s.car_title, p_rating, v_body)
  returning reviews.id into new_id;

  if not exists (select 1 from public.conversations where id = s.conversation_id and blocked_by is not null) then
    perform public.post_chat_event(
      s.conversation_id, me, 'event', new_id,
      'ให้คะแนนผู้ขาย ' || repeat('★', p_rating) || repeat('☆', 5 - p_rating)
    );
  end if;
  return new_id;
end;
$$;

grant execute on function public.submit_review(uuid, integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Seller answers a review (empty text removes the answer)
-- ---------------------------------------------------------------------------
create or replace function public.reply_review(p_review uuid, p_reply text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  me    uuid := (select auth.uid());
  v_reply text := nullif(btrim(coalesce(p_reply, '')), '');
begin
  if me is null or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if char_length(coalesce(v_reply, '')) > 1000 then
    raise exception 'invalid';
  end if;
  update public.reviews
  set reply = v_reply, replied_at = case when v_reply is null then null else now() end
  where reviews.id = p_review and reviews.seller_id = me;
  if not found then
    raise exception 'not_found';
  end if;
end;
$$;

grant execute on function public.reply_review(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Admins hide / show a review
-- ---------------------------------------------------------------------------
create or replace function public.set_review_hidden(p_review uuid, p_hidden boolean, p_reason text default null)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  update public.reviews
  set hidden_at = case when p_hidden then now() else null end,
      hidden_reason = case when p_hidden then nullif(btrim(coalesce(p_reason, '')), '') else null end
  where id = p_review;
end;
$$;

grant execute on function public.set_review_hidden(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Public rating summary for one seller: average, count and count per star (1..5)
-- ---------------------------------------------------------------------------
create or replace function public.seller_rating(p_seller uuid)
returns table (rating_avg numeric, rating_count integer, stars integer[])
language sql
stable
security definer set search_path = ''
as $$
  select
    round(avg(r.rating)::numeric, 1),
    count(*)::int,
    array[
      count(*) filter (where r.rating = 1)::int,
      count(*) filter (where r.rating = 2)::int,
      count(*) filter (where r.rating = 3)::int,
      count(*) filter (where r.rating = 4)::int,
      count(*) filter (where r.rating = 5)::int
    ]
  from public.reviews r
  where r.seller_id = p_seller and r.hidden_at is null;
$$;

grant execute on function public.seller_rating(uuid) to anon, authenticated;
