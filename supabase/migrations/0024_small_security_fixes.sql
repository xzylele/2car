-- 2car: two low-risk fixes from the December 2026 security review.
-- Run in Supabase Dashboard > SQL Editor after 0023. Safe to run more than once.
--
--  1. A listing got a fresh 60 days every time it went back on sale (sold -> active, or
--     draft -> active), so toggling the status skipped renew_car's 7-day window.
--     Now only the first time a listing goes live starts the 60 days; after that the
--     expiry stays and the seller renews as usual (renew_car allows it any time once expired).
--  2. The contact form's site-wide cap (30 a minute) let one person flood it so nobody
--     could send. Now: signed-in senders 5 an hour each and never blocked by others;
--     anonymous messages 20 per 10 minutes together; 3 an hour per e-mail as before.

-- ===========================================================================
-- 1. Listing expiry
-- ===========================================================================
alter table public.cars add column if not exists went_live_at timestamptz;

-- Every listing that is or was on sale has already gone live once.
update public.cars set went_live_at = coalesce(listed_at, created_at)
where went_live_at is null and status <> 'draft';

create or replace function public.guard_car_expiry()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
    -- Admins and definer functions (renew_car) set what they like; just record the first publish.
    if new.status in ('active', 'reserved') and new.went_live_at is null then
      new.went_live_at := now();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.expires_at := now() + interval '60 days';
    new.went_live_at := case when new.status in ('active', 'reserved') then now() end;
    return new;
  end if;

  -- Sellers never write these two columns themselves.
  new.expires_at := old.expires_at;
  new.went_live_at := old.went_live_at;
  -- First time on sale (a draft published): the 60 days start now. Later trips back
  -- on sale (from sold or draft) keep the expiry; renew_car extends it.
  if old.went_live_at is null and new.status in ('active', 'reserved') then
    new.went_live_at := now();
    new.expires_at := now() + interval '60 days';
  end if;
  return new;
end;
$$;

-- renew_car (0014) runs as the table owner, so the trigger above lets its new expiry through.

-- ===========================================================================
-- 2. Contact form limits
-- ===========================================================================
create index if not exists contact_messages_user_idx on public.contact_messages (user_id, created_at desc)
  where user_id is not null;
create index if not exists contact_messages_anon_idx on public.contact_messages (created_at desc)
  where user_id is null;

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
  if new.user_id is not null then
    if (select count(*) from public.contact_messages
        where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
      raise exception 'rate_limited';
    end if;
  elsif (select count(*) from public.contact_messages
         where user_id is null and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'busy';
  end if;
  return new;
end;
$$;
