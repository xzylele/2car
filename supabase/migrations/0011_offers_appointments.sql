-- 2car: price offers and viewing appointments inside a chat, with reminders.
-- Run in Supabase Dashboard > SQL Editor after 0010. Safe to run more than once.
--
-- Offers and appointments live in their own tables; each change also posts a chat
-- message (kind offer / appointment / event / reminder) so it shows in the thread,
-- the inbox preview and Web Push. Only the functions below can post those kinds.

-- ---------------------------------------------------------------------------
-- Messages: kind + link to the offer / appointment
-- ---------------------------------------------------------------------------
alter table public.messages
  add column if not exists kind   text not null default 'text',
  add column if not exists ref_id uuid;

do $$ begin
  alter table public.messages add constraint messages_kind_check
    check (kind in ('text', 'offer', 'appointment', 'event', 'reminder'));
exception when duplicate_object then null; end $$;

-- Same rules as 0008, plus: people can only send plain text themselves.
create or replace function public.before_message_insert()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.conversations;
begin
  if new.kind <> 'text' and coalesce(current_setting('app.chat_system', true), '') <> 'on' then
    raise exception 'not_allowed';
  end if;
  if new.kind = 'text' then
    new.ref_id := null;
  end if;
  select * into c from public.conversations where id = new.conversation_id;
  if c.blocked_by is not null then
    raise exception 'blocked';
  end if;
  if public.is_banned() then
    raise exception 'banned';
  end if;
  -- At most 10 messages per minute per person.
  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'rate_limited';
  end if;
  new.body := btrim(new.body);
  new.created_at := now();
  return new;
end;
$$;

-- Posts an offer / appointment / event message. Internal: not callable from the API.
create or replace function public.post_chat_event(
  p_conversation uuid, p_sender uuid, p_kind text, p_ref uuid, p_body text
)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform set_config('app.chat_system', 'on', true);
  insert into public.messages (conversation_id, sender_id, body, kind, ref_id)
  values (p_conversation, p_sender, p_body, p_kind, p_ref);
  perform set_config('app.chat_system', '', true);
end;
$$;

revoke execute on function public.post_chat_event(uuid, uuid, text, uuid, text) from public, anon, authenticated;

-- "฿350,000"
create or replace function public.thb(p_amount integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select '฿' || to_char(p_amount, 'FM999,999,999,999');
$$;

-- "ส. 12 ธ.ค. 14:30" in Bangkok time
create or replace function public.thai_datetime(p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['อา.','จ.','อ.','พ.','พฤ.','ศ.','ส.'])[extract(dow from p_at at time zone 'Asia/Bangkok')::int + 1]
    || ' ' || extract(day from p_at at time zone 'Asia/Bangkok')::int
    || ' ' || (array['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'])[extract(month from p_at at time zone 'Asia/Bangkok')::int]
    || ' ' || to_char(p_at at time zone 'Asia/Bangkok', 'HH24:MI');
$$;

-- The conversation, checked: the current user is in it, it is not blocked, they are not banned.
create or replace function public.chat_for_action(p_conversation uuid)
returns public.conversations
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  c public.conversations;
begin
  select * into c from public.conversations where id = p_conversation;
  if c.id is null or (select auth.uid()) is null or (select auth.uid()) not in (c.buyer_id, c.seller_id) then
    raise exception 'not_found';
  end if;
  if c.blocked_by is not null then
    raise exception 'blocked';
  end if;
  if public.is_banned() then
    raise exception 'banned';
  end if;
  return c;
end;
$$;

revoke execute on function public.chat_for_action(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Offers
-- ---------------------------------------------------------------------------
create table if not exists public.offers (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  from_id         uuid not null references public.profiles (id) on delete cascade,
  to_id           uuid not null references public.profiles (id) on delete cascade,
  amount          integer not null check (amount between 1000 and 100000000),
  status          text not null default 'pending'
                  check (status in ('pending', 'accepted', 'declined', 'countered', 'withdrawn')),
  created_at      timestamptz not null default now(),
  responded_at    timestamptz
);

create index if not exists offers_conversation_idx on public.offers (conversation_id, created_at desc);
alter table public.offers enable row level security;

drop policy if exists "participants read offers" on public.offers;
create policy "participants read offers"
  on public.offers for select to authenticated
  using ((select public.is_participant(conversation_id)) or (select public.is_admin()));

-- The buyer offers a price. A new offer replaces any offer still waiting in this chat.
create or replace function public.make_offer(p_conversation uuid, p_amount integer)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me  uuid := (select auth.uid());
  c   public.conversations := public.chat_for_action(p_conversation);
  car public.cars;
  new_id uuid;
begin
  if me <> c.buyer_id then
    raise exception 'not_allowed';
  end if;
  select * into car from public.cars where cars.id = c.car_id;
  if car.id is null or car.status = 'sold' or car.hidden_at is not null then
    raise exception 'unavailable';
  end if;
  if p_amount is null or p_amount < 1000 or p_amount > 100000000 then
    raise exception 'invalid';
  end if;

  update public.offers set status = 'withdrawn', responded_at = now()
  where conversation_id = c.id and status = 'pending';

  insert into public.offers (conversation_id, from_id, to_id, amount)
  values (c.id, me, c.seller_id, p_amount)
  returning offers.id into new_id;

  perform public.post_chat_event(c.id, me, 'offer', new_id, 'เสนอราคา ' || public.thb(p_amount));
  return new_id;
end;
$$;

-- accept / decline / counter (by whoever received it), withdraw (by whoever made it).
create or replace function public.respond_offer(p_offer uuid, p_action text, p_amount integer default null)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  o      public.offers;
  c      public.conversations;
  new_id uuid;
begin
  select * into o from public.offers where id = p_offer for update;
  if o.id is null then
    raise exception 'not_found';
  end if;
  c := public.chat_for_action(o.conversation_id);
  if o.status <> 'pending' then
    raise exception 'already_answered';
  end if;

  if p_action = 'withdraw' then
    if me <> o.from_id then raise exception 'not_allowed'; end if;
    update public.offers set status = 'withdrawn', responded_at = now() where id = o.id;
    perform public.post_chat_event(c.id, me, 'event', o.id, 'ยกเลิกข้อเสนอ ' || public.thb(o.amount));
    return o.id;
  end if;

  if me <> o.to_id then
    raise exception 'not_allowed';
  end if;

  if p_action = 'accept' then
    update public.offers set status = 'accepted', responded_at = now() where id = o.id;
    perform public.post_chat_event(c.id, me, 'event', o.id, 'ตกลงราคา ' || public.thb(o.amount) || ' แล้ว');
    return o.id;
  elsif p_action = 'decline' then
    update public.offers set status = 'declined', responded_at = now() where id = o.id;
    perform public.post_chat_event(c.id, me, 'event', o.id, 'ไม่รับข้อเสนอ ' || public.thb(o.amount));
    return o.id;
  elsif p_action = 'counter' then
    if p_amount is null or p_amount < 1000 or p_amount > 100000000 or p_amount = o.amount then
      raise exception 'invalid';
    end if;
    update public.offers set status = 'countered', responded_at = now() where id = o.id;
    insert into public.offers (conversation_id, from_id, to_id, amount)
    values (c.id, me, o.from_id, p_amount)
    returning offers.id into new_id;
    perform public.post_chat_event(c.id, me, 'offer', new_id, 'เสนอราคากลับ ' || public.thb(p_amount));
    return new_id;
  end if;
  raise exception 'invalid';
end;
$$;

grant execute on function public.make_offer(uuid, integer) to authenticated;
grant execute on function public.respond_offer(uuid, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Appointments (viewing / test drive)
-- ---------------------------------------------------------------------------
create table if not exists public.appointments (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  proposer_id     uuid not null references public.profiles (id) on delete cascade,
  other_id        uuid not null references public.profiles (id) on delete cascade,
  starts_at       timestamptz not null,
  place           text not null check (char_length(btrim(place)) between 1 and 200),
  note            text check (char_length(note) <= 300),
  status          text not null default 'pending'
                  check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'rescheduled')),
  created_at      timestamptz not null default now(),
  responded_at    timestamptz,
  reminded_at     timestamptz
);

create index if not exists appointments_conversation_idx on public.appointments (conversation_id, created_at desc);
create index if not exists appointments_reminder_idx on public.appointments (starts_at) where status = 'confirmed' and reminded_at is null;
alter table public.appointments enable row level security;

drop policy if exists "participants read appointments" on public.appointments;
create policy "participants read appointments"
  on public.appointments for select to authenticated
  using ((select public.is_participant(conversation_id)) or (select public.is_admin()));

-- Either side proposes a time. A new proposal replaces the current one (waiting or confirmed).
create or replace function public.propose_appointment(
  p_conversation uuid, p_starts_at timestamptz, p_place text, p_note text default null
)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me    uuid := (select auth.uid());
  c     public.conversations := public.chat_for_action(p_conversation);
  place text := btrim(coalesce(p_place, ''));
  note  text := nullif(btrim(coalesce(p_note, '')), '');
  new_id uuid;
begin
  if p_starts_at is null or p_starts_at < now() + interval '30 minutes' then
    raise exception 'too_soon';
  end if;
  if p_starts_at > now() + interval '60 days' then
    raise exception 'too_far';
  end if;
  if char_length(place) not between 1 and 200 or char_length(coalesce(note, '')) > 300 then
    raise exception 'invalid';
  end if;

  update public.appointments set status = 'rescheduled', responded_at = now()
  where conversation_id = c.id and status in ('pending', 'confirmed');

  insert into public.appointments (conversation_id, proposer_id, other_id, starts_at, place, note)
  values (c.id, me, case when me = c.buyer_id then c.seller_id else c.buyer_id end, p_starts_at, place, note)
  returning appointments.id into new_id;

  perform public.post_chat_event(
    c.id, me, 'appointment', new_id,
    'ขอนัดดูรถ ' || public.thai_datetime(p_starts_at) || ' ที่ ' || place
  );
  return new_id;
end;
$$;

-- confirm / decline (by the other side, while waiting), cancel (either side, waiting or confirmed).
create or replace function public.respond_appointment(p_appointment uuid, p_action text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  a  public.appointments;
  c  public.conversations;
begin
  select * into a from public.appointments where id = p_appointment for update;
  if a.id is null then
    raise exception 'not_found';
  end if;
  c := public.chat_for_action(a.conversation_id);

  if p_action = 'cancel' then
    if a.status not in ('pending', 'confirmed') then raise exception 'already_answered'; end if;
    update public.appointments set status = 'cancelled', responded_at = now() where id = a.id;
    perform public.post_chat_event(c.id, me, 'event', a.id, 'ยกเลิกนัด ' || public.thai_datetime(a.starts_at));
    return;
  end if;

  if a.status <> 'pending' then
    raise exception 'already_answered';
  end if;
  if me <> a.other_id then
    raise exception 'not_allowed';
  end if;
  if p_action = 'confirm' then
    if a.starts_at < now() then raise exception 'too_soon'; end if;
    update public.appointments set status = 'confirmed', responded_at = now() where id = a.id;
    perform public.post_chat_event(c.id, me, 'event', a.id,
      'ยืนยันนัด ' || public.thai_datetime(a.starts_at) || ' ที่ ' || a.place);
  elsif p_action = 'decline' then
    update public.appointments set status = 'declined', responded_at = now() where id = a.id;
    perform public.post_chat_event(c.id, me, 'event', a.id, 'สะดวกไม่ได้ ' || public.thai_datetime(a.starts_at));
  else
    raise exception 'invalid';
  end if;
end;
$$;

grant execute on function public.propose_appointment(uuid, timestamptz, text, text) to authenticated;
grant execute on function public.respond_appointment(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Reminders: about 2 hours before a confirmed appointment, post a reminder in the chat.
-- The push-new-message Edge Function sends kind 'reminder' to both people.
-- ---------------------------------------------------------------------------
create or replace function public.send_appointment_reminders()
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  a public.appointments;
  n integer := 0;
begin
  for a in
    select ap.* from public.appointments ap
    join public.conversations c on c.id = ap.conversation_id
    where ap.status = 'confirmed' and ap.reminded_at is null
      and ap.starts_at between now() and now() + interval '2 hours'
      and c.blocked_by is null
    for update of ap skip locked
  loop
    update public.appointments set reminded_at = now() where id = a.id;
    begin
      perform public.post_chat_event(a.conversation_id, a.proposer_id, 'reminder', a.id,
        'เตือน: นัดดูรถ ' || public.thai_datetime(a.starts_at) || ' ที่ ' || a.place);
      n := n + 1;
    exception when others then
      -- e.g. rate limit: try again next round.
      update public.appointments set reminded_at = null where id = a.id;
    end;
  end loop;
  return n;
end;
$$;

revoke execute on function public.send_appointment_reminders() from public, anon, authenticated;

-- Every 10 minutes with pg_cron (Supabase: Integrations > Cron). Skipped with a notice if unavailable.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('2car-appointment-reminders', '*/10 * * * *', 'select public.send_appointment_reminders()');
exception when others then
  raise notice 'pg_cron not available (%): enable Cron in the dashboard, then run this block again', sqlerrm;
end $$;
