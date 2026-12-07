-- 2car: privacy (PDPA) — users delete their own account, and a contact form for the team.
--
-- delete_my_account(): removes the signed-in user from auth.users. Everything that belongs
-- to them goes with it through the existing ON DELETE CASCADE chain (profile, listings,
-- favorites, saved searches, chats, offers, appointments, sales, reviews, push subscriptions).
-- Their photo files are removed by the app first (storage files can't be deleted from SQL).
--
-- contact_messages: what people send from /contact. Anyone can send (rate limited);
-- only admins can read and close them.
--
-- Run in Supabase Dashboard > SQL Editor after 0012. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Delete my account
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not_allowed';
  end if;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Contact messages
-- ---------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  name        text not null check (char_length(btrim(name)) between 1 and 100),
  email       text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  topic       text not null check (topic in ('question', 'problem', 'report', 'privacy', 'other')),
  body        text not null check (char_length(btrim(body)) between 10 and 3000),
  status      text not null default 'open' check (status in ('open', 'done')),
  created_at  timestamptz not null default now(),
  handled_at  timestamptz,
  handled_by  uuid references public.profiles (id) on delete set null
);

create index if not exists contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index if not exists contact_messages_email_idx on public.contact_messages (lower(email), created_at desc);

alter table public.contact_messages enable row level security;

-- Anyone may send a message; a signed-in sender is recorded as themselves, never as someone else.
drop policy if exists "anyone sends contact messages" on public.contact_messages;
create policy "anyone sends contact messages"
  on public.contact_messages for insert to anon, authenticated
  with check (
    status = 'open' and handled_at is null and handled_by is null
    and (user_id is null or user_id = (select auth.uid()))
  );

drop policy if exists "admins read contact messages" on public.contact_messages;
create policy "admins read contact messages"
  on public.contact_messages for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "admins update contact messages" on public.contact_messages;
create policy "admins update contact messages"
  on public.contact_messages for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Spam brake: at most 3 messages an hour per e-mail address, 30 a minute site-wide.
create or replace function public.contact_message_rate_limit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if (select count(*) from public.contact_messages
      where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited';
  end if;
  return new;
end;
$$;

revoke execute on function public.contact_message_rate_limit() from public, anon, authenticated;

drop trigger if exists contact_messages_rate_limit on public.contact_messages;
create trigger contact_messages_rate_limit
  before insert on public.contact_messages
  for each row execute function public.contact_message_rate_limit();
