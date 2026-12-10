-- 2car: notification center — one in-site list of everything that happened to you,
-- also for people who never turned on Web Push.
-- Run in Supabase Dashboard > SQL Editor after 0020. Safe to run more than once.
--
-- Rows are written only by the triggers below (security definer); people read, mark as read
-- and delete their own. Chat messages are not copied here: chats keep their own unread badge.
--
--   kind          when                                              who
--   new_match     a listing goes live that fits a saved search      people with that search (alerts on), 10/day
--   price_drop    a listing someone saved gets cheaper              people who saved it (price alerts on)
--   offer         a price offer (or counter offer) arrives          whoever receives it
--   offer_reply   an offer is accepted or declined                  whoever made it
--   appointment   a viewing is proposed, confirmed, declined, or cancelled   the other person
--   review        a buyer reviews a seller / the seller answers     the seller / the buyer
--   wanted_offer  a seller offers a car for a wanted ad             the ad's owner
--   car_hidden    an admin hides a listing                          its seller
--   expiring      a listing expires within 3 days (daily, pg_cron)  its seller

create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in (
               'new_match', 'price_drop', 'offer', 'offer_reply', 'appointment',
               'review', 'wanted_offer', 'car_hidden', 'expiring')),
  title      text not null check (char_length(title) <= 200),
  body       text check (char_length(body) <= 300),
  href       text not null check (href like '/%'),
  -- One notification per event per person, e.g. 'drop:<car>:<price>'.
  key        text not null,
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (user_id, key)
);

create index if not exists notifications_user_idx on public.notifications (user_id, id desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "users read own notifications" on public.notifications;
create policy "users read own notifications"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "users delete own notifications" on public.notifications;
create policy "users delete own notifications"
  on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Helpers (internal)
-- ---------------------------------------------------------------------------
create or replace function public.notify(
  p_user uuid, p_kind text, p_title text, p_body text, p_href text, p_key text
)
returns void
language sql
security definer set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, body, href, key)
  select p_user, p_kind, left(p_title, 200), left(p_body, 300), p_href, p_key
  where p_user is not null
  on conflict (user_id, key) do nothing;
$$;

-- "Toyota Yaris Ativ 2022"
create or replace function public.notif_car_label(p_car uuid)
returns text
language sql
stable
security definer set search_path = ''
as $$
  select concat_ws(' ', b.name, c.model, c.sub_model, c.year::text)
  from public.cars c left join public.brands b on b.id = c.brand_id
  where c.id = p_car;
$$;

-- Value of one key in a stored "a=1&b=x" query string, percent-decoded.
create or replace function public.query_param(p_query text, p_key text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  part text;
  raw  text;
  buf  bytea := ''::bytea;
  i    int;
  ch   text;
begin
  foreach part in array string_to_array(ltrim(coalesce(p_query, ''), '?'), '&') loop
    if split_part(part, '=', 1) = p_key then
      raw := substr(part, char_length(p_key) + 2);
      i := 1;
      while i <= char_length(raw) loop
        ch := substr(raw, i, 1);
        if ch = '%' and substr(raw, i + 1, 2) ~ '^[0-9a-fA-F]{2}$' then
          buf := buf || decode(substr(raw, i + 1, 2), 'hex');
          i := i + 3;
        else
          buf := buf || convert_to(case when ch = '+' then ' ' else ch end, 'UTF8');
          i := i + 1;
        end if;
      end loop;
      return nullif(btrim(convert_from(buf, 'UTF8')), '');
    end if;
  end loop;
  return null;
exception when others then
  return null;
end;
$$;

-- Does a saved search (its /cars query string) match this car? Mirrors listCars() in
-- src/lib/cars.ts and matches() in supabase/functions/push-car-alerts: keep them in step.
create or replace function public.search_matches_car(p_query text, p_car public.cars)
returns boolean
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v text;
  n numeric;
begin
  v := public.query_param(p_query, 'brand');
  if v is not null and not exists (select 1 from public.brands b where b.id = p_car.brand_id and b.slug = v) then
    return false;
  end if;
  v := lower(btrim(regexp_replace(coalesce(public.query_param(p_query, 'q'), ''), '[%,()]', ' ', 'g')));
  if v <> '' and position(v in lower(p_car.model)) = 0 and position(v in lower(coalesce(p_car.sub_model, ''))) = 0 then
    return false;
  end if;
  v := public.query_param(p_query, 'minPrice');
  if v ~ '^\d+$' and p_car.price < v::numeric then return false; end if;
  v := public.query_param(p_query, 'maxPrice');
  if v ~ '^\d+$' and p_car.price > v::numeric then return false; end if;
  v := public.query_param(p_query, 'minYear');
  if v ~ '^\d+$' and p_car.year < v::numeric then return false; end if;
  v := public.query_param(p_query, 'maxYear');
  if v ~ '^\d+$' and p_car.year > v::numeric then return false; end if;
  v := public.query_param(p_query, 'transmission');
  if v is not null and p_car.transmission::text <> v then return false; end if;
  v := public.query_param(p_query, 'fuel');
  if v is not null and p_car.fuel::text <> v then return false; end if;
  v := public.query_param(p_query, 'body');
  if v is not null and p_car.body_type::text <> v then return false; end if;
  v := public.query_param(p_query, 'province');
  if v is not null and p_car.province <> v then return false; end if;
  if public.query_param(p_query, 'verified') = '1'
     and not exists (select 1 from public.profiles p where p.id = p_car.seller_id and p.verified_at is not null) then
    return false;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- New listings and price drops (from the car_alerts queue, 0010)
-- ---------------------------------------------------------------------------
create or replace function public.notify_car_alert()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  car   public.cars;
  label text;
  s     record;
begin
  select * into car from public.cars where id = new.car_id;
  if car.id is null then
    return null;
  end if;
  label := public.notif_car_label(car.id);

  if new.kind = 'listed' then
    for s in
      select distinct on (ss.user_id) ss.user_id, ss.name
      from public.saved_searches ss
      join public.profiles p on p.id = ss.user_id and p.banned_at is null
      where ss.notify and ss.user_id <> car.seller_id
        and public.search_matches_car(ss.query, car)
        -- At most 10 new-car notifications a day per person.
        and (select count(*) from public.notifications n
             where n.user_id = ss.user_id and n.kind = 'new_match'
               and n.created_at > now() - interval '1 day') < 10
      order by ss.user_id, ss.created_at
    loop
      perform public.notify(
        s.user_id, 'new_match',
        'รถใหม่ตรงกับ “' || s.name || '”',
        label || ' · ' || public.thb(car.price) || ' · ' || car.province,
        '/cars/' || car.id,
        'listed:' || car.id
      );
    end loop;

  elsif new.kind = 'price_drop' then
    insert into public.notifications (user_id, kind, title, body, href, key)
    select f.user_id, 'price_drop',
           'รถที่คุณบันทึกไว้ลดราคา',
           left(label || ' ลดเหลือ ' || public.thb(new.new_price) || ' (จาก ' || public.thb(new.old_price) || ')', 300),
           '/cars/' || car.id,
           'drop:' || car.id || ':' || new.new_price
    from public.favorites f
    join public.profiles p on p.id = f.user_id
    where f.car_id = car.id and f.user_id <> car.seller_id
      and p.notify_price_drops and p.banned_at is null
    on conflict (user_id, key) do nothing;
  end if;
  return null;
end;
$$;

drop trigger if exists car_alerts_notify on public.car_alerts;
create trigger car_alerts_notify
  after insert on public.car_alerts
  for each row execute function public.notify_car_alert();

-- ---------------------------------------------------------------------------
-- Offers (0011)
-- ---------------------------------------------------------------------------
create or replace function public.notify_offer()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.conversations;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if tg_op = 'INSERT' then
    perform public.notify(
      new.to_id, 'offer',
      case when new.from_id = c.buyer_id then 'มีคนเสนอราคา ' else 'ผู้ขายเสนอราคากลับ ' end || public.thb(new.amount),
      c.car_title, '/messages/' || c.id, 'offer:' || new.id
    );
  elsif new.status is distinct from old.status and new.status in ('accepted', 'declined') then
    perform public.notify(
      new.from_id, 'offer_reply',
      case when new.status = 'accepted' then 'ตกลงราคา ' else 'ไม่รับข้อเสนอ ' end || public.thb(new.amount),
      c.car_title, '/messages/' || c.id, 'offer:' || new.id || ':' || new.status
    );
  end if;
  return null;
end;
$$;

drop trigger if exists offers_notify on public.offers;
create trigger offers_notify
  after insert or update of status on public.offers
  for each row execute function public.notify_offer();

-- ---------------------------------------------------------------------------
-- Appointments (0011)
-- ---------------------------------------------------------------------------
create or replace function public.notify_appointment()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  c    public.conversations;
  me   uuid := (select auth.uid());
  when_where text := public.thai_datetime(new.starts_at) || ' · ' || new.place;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if tg_op = 'INSERT' then
    perform public.notify(new.other_id, 'appointment', 'ขอนัดดูรถ ' || c.car_title, when_where,
      '/messages/' || c.id, 'appt:' || new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'confirmed' then
      perform public.notify(new.proposer_id, 'appointment', 'ยืนยันนัดดูรถแล้ว', when_where,
        '/messages/' || c.id, 'appt:' || new.id || ':confirmed');
    elsif new.status = 'declined' then
      perform public.notify(new.proposer_id, 'appointment', 'อีกฝ่ายสะดวกไม่ได้ตามเวลานัด', when_where,
        '/messages/' || c.id, 'appt:' || new.id || ':declined');
    elsif new.status = 'cancelled' and me is not null then
      perform public.notify(
        case when me = new.proposer_id then new.other_id else new.proposer_id end,
        'appointment', 'ยกเลิกนัดดูรถ', when_where,
        '/messages/' || c.id, 'appt:' || new.id || ':cancelled');
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists appointments_notify on public.appointments;
create trigger appointments_notify
  after insert or update of status on public.appointments
  for each row execute function public.notify_appointment();

-- ---------------------------------------------------------------------------
-- Reviews (0012)
-- ---------------------------------------------------------------------------
create or replace function public.notify_review()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(
      new.seller_id, 'review',
      'ได้รับรีวิวใหม่ ' || repeat('★', new.rating) || repeat('☆', 5 - new.rating),
      new.car_title, '/my/reviews', 'review:' || new.id
    );
  elsif new.reply is not null and old.reply is null then
    perform public.notify(
      new.buyer_id, 'review', 'ผู้ขายตอบรีวิวของคุณ',
      left(new.reply, 300), '/my/reviews', 'review:' || new.id || ':reply'
    );
  end if;
  return null;
end;
$$;

drop trigger if exists reviews_notify on public.reviews;
create trigger reviews_notify
  after insert or update of reply on public.reviews
  for each row execute function public.notify_review();

-- ---------------------------------------------------------------------------
-- Cars offered for a wanted ad (0019)
-- ---------------------------------------------------------------------------
create or replace function public.notify_wanted_offer()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  w public.wanted_ads;
  car public.cars;
begin
  select * into w from public.wanted_ads where id = new.wanted_id;
  select * into car from public.cars where id = new.car_id;
  perform public.notify(
    w.user_id, 'wanted_offer', 'มีผู้ขายเสนอรถให้ประกาศขอซื้อของคุณ',
    public.notif_car_label(new.car_id) || coalesce(' · ' || public.thb(car.price), ''),
    '/wanted/' || w.id, 'wanted:' || new.id
  );
  return null;
end;
$$;

drop trigger if exists wanted_offers_notify on public.wanted_offers;
create trigger wanted_offers_notify
  after insert on public.wanted_offers
  for each row execute function public.notify_wanted_offer();

-- ---------------------------------------------------------------------------
-- An admin hides a listing
-- ---------------------------------------------------------------------------
create or replace function public.notify_car_hidden()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.hidden_at is not null and old.hidden_at is null then
    perform public.notify(
      new.seller_id, 'car_hidden', 'ประกาศของคุณถูกซ่อนโดยทีมงาน',
      public.notif_car_label(new.id) || coalesce(' · เหตุผล: ' || nullif(btrim(new.hidden_reason), ''), ''),
      '/my/cars', 'hidden:' || new.id || ':' || extract(epoch from new.hidden_at)::bigint
    );
  end if;
  return null;
end;
$$;

drop trigger if exists cars_notify_hidden on public.cars;
create trigger cars_notify_hidden
  after update of hidden_at on public.cars
  for each row execute function public.notify_car_hidden();

-- ---------------------------------------------------------------------------
-- Daily: listings that expire within 3 days; drop notifications older than 90 days
-- ---------------------------------------------------------------------------
create or replace function public.notify_expiring_cars()
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.notifications (user_id, kind, title, body, href, key)
  select c.seller_id, 'expiring',
         'ประกาศจะหมดอายุ ' || public.thai_datetime(c.expires_at),
         left(public.notif_car_label(c.id) || ' · ต่ออายุได้ในหน้าประกาศของฉัน', 300),
         '/my/cars',
         'expiring:' || c.id || ':' || c.expires_at::date
  from public.cars c
  where c.status in ('active', 'reserved') and c.hidden_at is null
    and c.expires_at > now() and c.expires_at <= now() + interval '3 days'
  on conflict (user_id, key) do nothing;
  get diagnostics n = row_count;
  delete from public.notifications where created_at < now() - interval '90 days';
  return n;
end;
$$;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = '2car-expiring-cars';
  -- 09:00 Bangkok time
  perform cron.schedule('2car-expiring-cars', '0 2 * * *', 'select public.notify_expiring_cars()');
exception when others then
  raise notice 'pg_cron is not available (%): expiry reminders will not run until it is enabled', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------
create or replace function public.my_unread_notifications()
returns integer
language sql
stable
security definer set search_path = ''
as $$
  select count(*)::int from public.notifications
  where user_id = (select auth.uid()) and read_at is null;
$$;

-- Marks the given notifications (or, with no ids, all of mine) as read.
create or replace function public.mark_notifications_read(p_ids bigint[] default null)
returns void
language sql
security definer set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null
    and (p_ids is null or id = any (p_ids));
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.my_unread_notifications()',
    'public.mark_notifications_read(bigint[])'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  foreach f in array array[
    'public.notify(uuid, text, text, text, text, text)',
    'public.notif_car_label(uuid)',
    'public.search_matches_car(text, public.cars)',
    'public.notify_car_alert()',
    'public.notify_offer()',
    'public.notify_appointment()',
    'public.notify_review()',
    'public.notify_wanted_offer()',
    'public.notify_car_hidden()',
    'public.notify_expiring_cars()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

-- Realtime: the header badge updates as soon as a notification arrives (RLS still applies).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

notify pgrst, 'reload schema';
