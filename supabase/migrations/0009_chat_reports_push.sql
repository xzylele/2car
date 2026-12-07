-- 2car: chat round 2 — report a chat, reply-speed stats for sellers, Web Push subscriptions.
-- Run in Supabase Dashboard > SQL Editor after 0008. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Chat reports (one open report per person per chat)
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.chat_report_reason as enum ('scam', 'harassment', 'spam', 'other');
exception when duplicate_object then null; end $$;

create table if not exists public.chat_reports (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  reporter_id     uuid references public.profiles (id) on delete set null,
  reported_id     uuid references public.profiles (id) on delete set null,
  reason          public.chat_report_reason not null,
  details         text check (char_length(details) <= 1000),
  status          public.report_status not null default 'open',
  resolved_by     uuid references public.profiles (id) on delete set null,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists chat_reports_status_idx on public.chat_reports (status, created_at desc);
create unique index if not exists chat_reports_one_open_per_user
  on public.chat_reports (conversation_id, reporter_id) where status = 'open';

alter table public.chat_reports enable row level security;

drop policy if exists "participants report chats" on public.chat_reports;
create policy "participants report chats"
  on public.chat_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open' and resolved_by is null and resolved_at is null
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (select auth.uid()) in (c.buyer_id, c.seller_id)
        and reported_id = case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
    )
  );

drop policy if exists "reporters see own chat reports, admins see all" on public.chat_reports;
create policy "reporters see own chat reports, admins see all"
  on public.chat_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "admins update chat reports" on public.chat_reports;
create policy "admins update chat reports"
  on public.chat_reports for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Seller trust, now with chat reply stats (last 90 days, needs 3+ chats).
-- The return type changes, so the old function is dropped first.
-- ---------------------------------------------------------------------------
drop function if exists public.seller_trust(uuid);
create function public.seller_trust(p_seller uuid)
returns table (
  member_since   timestamptz,
  verified_at    timestamptz,
  sold_count     integer,
  live_count     integer,
  upheld_reports integer,
  chat_count     integer,
  reply_rate     integer,  -- percent of chats answered; null when too few chats
  reply_minutes  integer   -- median minutes to the first reply; null when too few
)
language sql
stable
security definer set search_path = ''
as $$
  with firsts as (
    select
      c.id,
      (select min(m.created_at) from public.messages m
        where m.conversation_id = c.id and m.sender_id = c.buyer_id) as asked_at,
      c.seller_id,
      c.buyer_id
    from public.conversations c
    where c.seller_id = p_seller and c.created_at > now() - interval '90 days'
  ),
  replies as (
    select f.id, f.asked_at,
      (select min(m.created_at) from public.messages m
        where m.conversation_id = f.id and m.sender_id = f.seller_id and m.created_at >= f.asked_at) as replied_at
    from firsts f
    where f.asked_at is not null
  ),
  -- Chats asked less than a day ago and not answered yet do not count against the seller.
  judged as (
    select * from replies where replied_at is not null or asked_at < now() - interval '24 hours'
  ),
  stats as (
    select
      count(*)::int as n,
      count(replied_at)::int as answered,
      percentile_cont(0.5) within group (
        order by extract(epoch from (replied_at - asked_at)) / 60
      ) filter (where replied_at is not null) as median_min
    from judged
  )
  select
    p.created_at,
    p.verified_at,
    (select count(*)::int from public.cars c where c.seller_id = p.id and c.status = 'sold'),
    (select count(*)::int from public.cars c
      where c.seller_id = p.id and c.status in ('active', 'reserved') and c.hidden_at is null),
    (select count(*)::int from public.reports r
      join public.cars c on c.id = r.car_id
      where c.seller_id = p.id and r.status = 'resolved'),
    s.n,
    case when s.n >= 3 then round(100.0 * s.answered / s.n)::int end,
    case when s.n >= 3 and s.answered > 0 then ceil(s.median_min)::int end
  from public.profiles p, stats s
  where p.id = p_seller and p.banned_at is null;
$$;

grant execute on function public.seller_trust(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Web Push subscriptions (one row per browser). Private to the owner; the
-- push sender (Edge Function) reads them with the service role.
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "users manage own push subscriptions" on public.push_subscriptions;
create policy "users manage own push subscriptions"
  on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Re-subscribing the same browser under another account moves it to that account.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language sql
security definer set search_path = ''
as $$
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, (select auth.uid()), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
$$;

grant execute on function public.save_push_subscription(text, text, text) to authenticated;
