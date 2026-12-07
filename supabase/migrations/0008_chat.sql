-- 2car: in-site chat between a buyer and the seller of one listing.
-- Run in Supabase Dashboard > SQL Editor after 0007. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  -- Kept (set null) when the listing is deleted, so the chat history stays readable.
  car_id               uuid references public.cars (id) on delete set null,
  car_title            text not null,
  buyer_id             uuid not null references public.profiles (id) on delete cascade,
  seller_id            uuid not null references public.profiles (id) on delete cascade,
  created_at           timestamptz not null default now(),
  last_message_at      timestamptz,
  last_message_preview text,
  last_sender_id       uuid,
  buyer_last_read_at   timestamptz not null default now(),
  seller_last_read_at  timestamptz not null default now(),
  -- Whoever blocked the other side; no new messages while set.
  blocked_by           uuid references public.profiles (id) on delete set null,
  check (buyer_id <> seller_id)
);

create unique index if not exists conversations_car_buyer_idx on public.conversations (car_id, buyer_id);
create index if not exists conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index if not exists conversations_seller_idx on public.conversations (seller_id, last_message_at desc);

create table if not exists public.messages (
  id              bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  body            text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at      timestamptz not null default now()
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, id);
create index if not exists messages_sender_recent_idx on public.messages (sender_id, created_at desc);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create or replace function public.is_participant(p_conversation uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations
    where id = p_conversation and (select auth.uid()) in (buyer_id, seller_id)
  );
$$;

grant execute on function public.is_participant(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Policies: only the two people in a chat (and admins) can read it.
-- Conversations are created and updated only through the functions below.
-- ---------------------------------------------------------------------------
drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations"
  on public.conversations for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id) or (select public.is_admin()));

drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages"
  on public.messages for select to authenticated
  using ((select public.is_participant(conversation_id)) or (select public.is_admin()));

drop policy if exists "participants send messages" on public.messages;
create policy "participants send messages"
  on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and (select public.is_participant(conversation_id)));

-- ---------------------------------------------------------------------------
-- Sending rules + keep the conversation summary up to date
-- ---------------------------------------------------------------------------
create or replace function public.before_message_insert()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  c public.conversations;
begin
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

drop trigger if exists messages_before_insert on public.messages;
create trigger messages_before_insert
  before insert on public.messages
  for each row execute function public.before_message_insert();

create or replace function public.after_message_insert()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.conversations set
    last_message_at      = new.created_at,
    last_message_preview = left(new.body, 120),
    last_sender_id       = new.sender_id,
    -- The sender has obviously read everything up to their own message.
    buyer_last_read_at   = case when new.sender_id = buyer_id  then new.created_at else buyer_last_read_at end,
    seller_last_read_at  = case when new.sender_id = seller_id then new.created_at else seller_last_read_at end
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert
  after insert on public.messages
  for each row execute function public.after_message_insert();

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------
-- Open (or reuse) the chat between the current user and the seller of a listing.
create or replace function public.start_conversation(p_car_id uuid)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  car    public.cars;
  brand  text;
  conv   uuid;
begin
  if me is null then
    raise exception 'login';
  end if;
  select * into car from public.cars where id = p_car_id;
  if car.id is null or car.status = 'draft' or car.hidden_at is not null then
    raise exception 'not_found';
  end if;
  if car.seller_id = me then
    raise exception 'own';
  end if;
  if public.is_banned() then
    raise exception 'banned';
  end if;

  select id into conv from public.conversations where car_id = p_car_id and buyer_id = me;
  if conv is not null then
    return conv;
  end if;

  select name into brand from public.brands where id = car.brand_id;
  insert into public.conversations (car_id, car_title, buyer_id, seller_id)
  values (
    car.id,
    concat_ws(' ', car.year::text, brand, car.model, car.sub_model),
    me,
    car.seller_id
  )
  returning id into conv;
  return conv;
end;
$$;

grant execute on function public.start_conversation(uuid) to authenticated;

create or replace function public.mark_conversation_read(p_conversation uuid)
returns void
language sql
security definer set search_path = ''
as $$
  update public.conversations set
    buyer_last_read_at  = case when buyer_id  = (select auth.uid()) then now() else buyer_last_read_at end,
    seller_last_read_at = case when seller_id = (select auth.uid()) then now() else seller_last_read_at end
  where id = p_conversation and (select auth.uid()) in (buyer_id, seller_id);
$$;

grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- Block (or unblock) the other person. Only whoever blocked can unblock.
create or replace function public.set_conversation_blocked(p_conversation uuid, p_blocked boolean)
returns void
language sql
security definer set search_path = ''
as $$
  update public.conversations set
    blocked_by = case when p_blocked then (select auth.uid()) else null end
  where id = p_conversation
    and (select auth.uid()) in (buyer_id, seller_id)
    and (p_blocked and blocked_by is null or not p_blocked and blocked_by = (select auth.uid()));
$$;

grant execute on function public.set_conversation_blocked(uuid, boolean) to authenticated;

-- Number of conversations with a message from the other person that I have not read.
create or replace function public.my_unread_chats()
returns integer
language sql
stable
security definer set search_path = ''
as $$
  select count(*)::int from public.conversations c
  where c.last_message_at is not null
    and c.last_sender_id is distinct from (select auth.uid())
    and (
      (c.buyer_id  = (select auth.uid()) and c.last_message_at > c.buyer_last_read_at)
      or (c.seller_id = (select auth.uid()) and c.last_message_at > c.seller_last_read_at)
    );
$$;

grant execute on function public.my_unread_chats() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: new messages are pushed to the browser (RLS still applies).
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
