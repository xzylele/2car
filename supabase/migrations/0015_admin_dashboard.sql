-- 2car: numbers for the admin dashboard (/admin/overview).
-- Run in Supabase Dashboard > SQL Editor after 0014. Safe to run more than once.
--
-- Counting in SQL (not by fetching rows) keeps the numbers right however big the tables
-- get: PostgREST returns at most 1,000 rows per request. Days are Bangkok calendar days.

-- ---------------------------------------------------------------------------
-- Activity per day for the last p_days days (oldest first, every day present).
-- ---------------------------------------------------------------------------
create or replace function public.admin_daily_stats(p_days int default 60)
returns table (
  day        date,
  new_users  int,
  new_cars   int,
  new_chats  int,
  messages   int,
  reports    int,
  sales      int
)
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v_days  int := least(greatest(coalesce(p_days, 60), 1), 365);
  v_first date := (now() at time zone 'Asia/Bangkok')::date - (v_days - 1);
  v_since timestamptz := v_first::timestamp at time zone 'Asia/Bangkok';
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;

  return query
  with
  days as (
    select generate_series(v_first, v_first + (v_days - 1), interval '1 day')::date as d
  ),
  u as (
    select (p.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from public.profiles p where p.created_at >= v_since group by 1
  ),
  c as (
    select (x.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from public.cars x where x.created_at >= v_since and x.status <> 'draft' group by 1
  ),
  ch as (
    select (x.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from public.conversations x
    where x.created_at >= v_since and x.last_message_at is not null group by 1
  ),
  m as (
    select (x.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from public.messages x where x.created_at >= v_since and x.kind = 'text' group by 1
  ),
  r as (
    select (t.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from (
      select created_at from public.reports where created_at >= v_since
      union all
      select created_at from public.chat_reports where created_at >= v_since
    ) t group by 1
  ),
  s as (
    select (x.created_at at time zone 'Asia/Bangkok')::date as d, count(*)::int as n
    from public.sales x where x.created_at >= v_since group by 1
  )
  select
    days.d,
    coalesce(u.n, 0),
    coalesce(c.n, 0),
    coalesce(ch.n, 0),
    coalesce(m.n, 0),
    coalesce(r.n, 0),
    coalesce(s.n, 0)
  from days
  left join u  on u.d  = days.d
  left join c  on c.d  = days.d
  left join ch on ch.d = days.d
  left join m  on m.d  = days.d
  left join r  on r.d  = days.d
  left join s  on s.d  = days.d
  order by days.d;
end;
$$;

revoke all on function public.admin_daily_stats(int) from public, anon;
grant execute on function public.admin_daily_stats(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Totals right now: people, listings by state, open work, top brands on sale.
-- ---------------------------------------------------------------------------
create or replace function public.admin_totals()
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;

  select jsonb_build_object(
    'users',         (select count(*) from public.profiles),
    'banned',        (select count(*) from public.profiles where banned_at is not null),
    'sellers',       (select count(distinct seller_id) from public.cars where status <> 'draft'),
    'live',          (select count(*) from public.cars
                       where status in ('active', 'reserved') and hidden_at is null and expires_at > now()),
    'active',        (select count(*) from public.cars
                       where status = 'active' and hidden_at is null and expires_at > now()),
    'reserved',      (select count(*) from public.cars
                       where status = 'reserved' and hidden_at is null and expires_at > now()),
    'sold',          (select count(*) from public.cars where status = 'sold'),
    'draft',         (select count(*) from public.cars where status = 'draft'),
    'hidden',        (select count(*) from public.cars where hidden_at is not null),
    'expired',       (select count(*) from public.cars
                       where status in ('active', 'reserved') and hidden_at is null and expires_at <= now()),
    'chats',         (select count(*) from public.conversations where last_message_at is not null),
    'sales',         (select count(*) from public.sales),
    'open_reports',  (select count(*) from public.reports where status = 'open'),
    'open_chat_reports', (select count(*) from public.chat_reports where status = 'open'),
    'open_contact',  (select count(*) from public.contact_messages where status = 'open'),
    'top_brands',    coalesce((
      select jsonb_agg(jsonb_build_object('name', b.name, 'slug', b.slug, 'count', b.n) order by b.n desc)
      from (
        select br.name, br.slug, count(*) as n
        from public.cars x
        join public.brands br on br.id = x.brand_id
        where x.status in ('active', 'reserved') and x.hidden_at is null and x.expires_at > now()
        group by br.name, br.slug
        order by n desc
        limit 8
      ) b
    ), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

revoke all on function public.admin_totals() from public, anon;
grant execute on function public.admin_totals() to authenticated;
