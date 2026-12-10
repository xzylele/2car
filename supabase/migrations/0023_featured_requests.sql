-- 2car: sellers ask for a featured listing (0022), admins approve or turn it down.
-- Payment can be added later; for now the request is free and an admin decides.
-- Run in Supabase Dashboard > SQL Editor after 0022. Safe to run more than once.

create table if not exists public.featured_requests (
  id            uuid primary key default gen_random_uuid(),
  car_id        uuid not null references public.cars (id) on delete cascade,
  seller_id     uuid not null references public.profiles (id) on delete cascade,
  days          integer not null check (days in (7, 14, 30)),
  note          text check (char_length(note) <= 300),
  status        text not null default 'pending'
                check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reject_reason text check (char_length(reject_reason) <= 200),
  decided_by    uuid references public.profiles (id) on delete set null,
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);

-- One waiting request per listing.
create unique index if not exists featured_requests_one_pending
  on public.featured_requests (car_id) where status = 'pending';
create index if not exists featured_requests_status_idx on public.featured_requests (status, created_at);
create index if not exists featured_requests_seller_idx on public.featured_requests (seller_id, created_at desc);

alter table public.featured_requests enable row level security;

-- Sellers see their own requests, admins see all. Every write goes through the functions below.
drop policy if exists "sellers and admins read featured requests" on public.featured_requests;
create policy "sellers and admins read featured requests"
  on public.featured_requests for select to authenticated
  using (seller_id = (select auth.uid()) or (select public.is_admin()));

-- Notifications for admins about new requests.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'new_match', 'price_drop', 'offer', 'offer_reply', 'appointment',
  'review', 'wanted_offer', 'car_hidden', 'expiring', 'featured', 'featured_request'));

-- ---------------------------------------------------------------------------
-- Seller asks. Raises 'not_allowed' (not mine / not live / banned), 'already_featured'
-- (more than 3 days left), 'pending' (one is waiting already).
-- ---------------------------------------------------------------------------
create or replace function public.request_featured(p_car uuid, p_days integer, p_note text default null)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me     uuid := (select auth.uid());
  c      public.cars;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  new_id uuid;
  a      record;
begin
  select * into c from public.cars where id = p_car;
  if me is null or c.id is null or c.seller_id <> me
     or c.status not in ('active', 'reserved') or c.hidden_at is not null or c.expires_at <= now()
     or public.is_banned() then
    raise exception 'not_allowed';
  end if;
  if p_days not in (7, 14, 30) or char_length(coalesce(v_note, '')) > 300 then
    raise exception 'invalid';
  end if;
  if c.featured_until > now() + interval '3 days' then
    raise exception 'already_featured';
  end if;
  if exists (select 1 from public.featured_requests where car_id = p_car and status = 'pending') then
    raise exception 'pending';
  end if;

  insert into public.featured_requests (car_id, seller_id, days, note)
  values (p_car, me, p_days, v_note)
  returning id into new_id;

  for a in select id from public.profiles where role = 'admin' and id <> me loop
    perform public.notify(
      a.id, 'featured_request', 'มีคำขอประกาศเด่นใหม่ (' || p_days || ' วัน)',
      public.notif_car_label(p_car), '/admin/featured', 'featreq:' || new_id
    );
  end loop;
  return new_id;
end;
$$;

create or replace function public.cancel_featured_request(p_request uuid)
returns void
language sql
security definer set search_path = ''
as $$
  update public.featured_requests set status = 'cancelled', decided_at = now()
  where id = p_request and seller_id = (select auth.uid()) and status = 'pending';
$$;

-- ---------------------------------------------------------------------------
-- Admin decides. Approving features the car for the asked days (added on top of any
-- featured time left); the seller is told by notify_car_featured (0022) or, when turned
-- down, by a notification here.
-- ---------------------------------------------------------------------------
create or replace function public.decide_featured_request(p_request uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  r public.featured_requests;
  c public.cars;
  v_reason text := nullif(btrim(left(coalesce(p_reason, ''), 200)), '');
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  select * into r from public.featured_requests where id = p_request for update;
  if r.id is null or r.status <> 'pending' then
    raise exception 'already_decided';
  end if;
  select * into c from public.cars where id = r.car_id;

  if p_approve then
    if c.status not in ('active', 'reserved') or c.hidden_at is not null then
      raise exception 'not_live';
    end if;
    update public.cars
    set featured_until = greatest(coalesce(featured_until, now()), now()) + make_interval(days => r.days)
    where id = r.car_id;
    update public.featured_requests
    set status = 'approved', decided_by = (select auth.uid()), decided_at = now()
    where id = r.id;
    -- Starting to feature notifies the seller already (notify_car_featured, 0022);
    -- an extension of a car that is still featured does not, so tell them here.
    if c.featured_until > now() then
      perform public.notify(
        r.seller_id, 'featured', 'ต่อเวลาประกาศเด่นอีก ' || r.days || ' วันแล้ว',
        public.notif_car_label(r.car_id), '/cars/' || r.car_id, 'featreq:' || r.id || ':approved'
      );
    end if;
  else
    update public.featured_requests
    set status = 'rejected', reject_reason = v_reason, decided_by = (select auth.uid()), decided_at = now()
    where id = r.id;
    perform public.notify(
      r.seller_id, 'featured', 'คำขอประกาศเด่นไม่ผ่าน',
      public.notif_car_label(r.car_id) || coalesce(' · ' || v_reason, ''),
      '/my/cars', 'featreq:' || r.id || ':rejected'
    );
  end if;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.request_featured(uuid, integer, text)',
    'public.cancel_featured_request(uuid)',
    'public.decide_featured_request(uuid, boolean, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- From an earlier draft of this file.
  drop function if exists public.notify_featured_extended() cascade;
end;
$$;

notify pgrst, 'reload schema';
