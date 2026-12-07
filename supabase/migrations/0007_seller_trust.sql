  -- 2car: seller trust — "recommended seller" badge (set by admins) and public trust stats.
  -- Run in Supabase Dashboard > SQL Editor after 0006. Safe to run more than once.
  
  alter table public.profiles
    add column if not exists verified_at timestamptz;
  
  create index if not exists profiles_verified_idx on public.profiles (verified_at) where verified_at is not null;
  
  -- Only admins (or the dashboard) may give or remove the badge.
  create or replace function public.guard_profile_verified()
  returns trigger
  language plpgsql
  as $$
  begin
    if current_user in ('postgres', 'service_role', 'supabase_admin') or public.is_admin() then
      return new;
    end if;
    if tg_op = 'INSERT' then
      new.verified_at := null;
    elsif new.verified_at is distinct from old.verified_at then
      raise exception 'only admins can verify sellers';
    end if;
    return new;
  end;
  $$;
  
  drop trigger if exists profiles_guard_verified on public.profiles;
  create trigger profiles_guard_verified
    before insert or update on public.profiles
    for each row execute function public.guard_profile_verified();
  
  -- Public numbers shown next to a seller. Reports are private, so only the count of
  -- reports an admin upheld ("resolved") is exposed, never the reports themselves.
  create or replace function public.seller_trust(p_seller uuid)
  returns table (
    member_since   timestamptz,
    verified_at    timestamptz,
    sold_count     integer,
    live_count     integer,
    upheld_reports integer
  )
  language sql
  stable
  security definer set search_path = ''
  as $$
    select
      p.created_at,
      p.verified_at,
      (select count(*)::int from public.cars c where c.seller_id = p.id and c.status = 'sold'),
      (select count(*)::int from public.cars c
        where c.seller_id = p.id and c.status in ('active', 'reserved') and c.hidden_at is null),
      (select count(*)::int from public.reports r
        join public.cars c on c.id = r.car_id
        where c.seller_id = p.id and r.status = 'resolved')
    from public.profiles p
    where p.id = p_seller and p.banned_at is null;
  $$;
  
  grant execute on function public.seller_trust(uuid) to anon, authenticated;
