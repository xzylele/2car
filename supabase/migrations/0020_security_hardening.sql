-- 2car: security fixes from the December 2026 review.
-- Run in Supabase Dashboard > SQL Editor after 0019, then deploy the app code that goes with it
-- (the app reads phone / LINE from profile_contacts from now on). Safe to run more than once.
--
--  1. Phone and LINE ID move out of profiles (readable by anyone) into profile_contacts:
--     shown only for sellers with a listing on sale or a shop page, to chat partners, to the
--     owner and to admins. Buyers' numbers are no longer public.
--     New accounts no longer get their email as display name; existing ones are cleared.
--  2. Uploads: images only (jpeg / png / webp), at most 5 MB.
--  3. View and phone / LINE click counters: a daily cap per listing.
--  4. Banned users cannot add or change listing photos.
--  5. Functions meant for signed-in users are no longer callable by anon.

-- ===========================================================================
-- 1. Contact details
-- ===========================================================================
create table if not exists public.profile_contacts (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  phone      text,
  line_id    text,
  updated_at timestamptz not null default now()
);

-- Copy what profiles hold today (only while the old columns still exist).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'phone'
  ) then
    execute $copy$
      insert into public.profile_contacts (user_id, phone, line_id)
      select id, nullif(btrim(left(phone, 20)), ''), nullif(btrim(left(line_id, 40)), '')
      from public.profiles
      where nullif(btrim(phone), '') is not null or nullif(btrim(line_id), '') is not null
      on conflict (user_id) do nothing
    $copy$;
  end if;
end;
$$;

do $$
begin
  alter table public.profile_contacts add constraint profile_contacts_length
    check (char_length(phone) <= 20 and char_length(line_id) <= 40);
exception when duplicate_object then null;
end;
$$;

alter table public.profile_contacts enable row level security;

-- A seller's contact is public while they have a listing on sale, or a shop page.
create or replace function public.contact_is_public(p_user uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.cars c
    where c.seller_id = p_user and c.status in ('active', 'reserved') and c.hidden_at is null
  ) or exists (
    select 1 from public.profiles p
    where p.id = p_user and p.shop_slug is not null and p.banned_at is null
  );
$$;

-- The current user has a chat with p_user.
create or replace function public.chats_with(p_user uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where ((c.buyer_id = (select auth.uid()) and c.seller_id = p_user)
        or (c.seller_id = (select auth.uid()) and c.buyer_id = p_user))
  );
$$;

revoke all on function public.contact_is_public(uuid) from public;
revoke all on function public.chats_with(uuid) from public;
grant execute on function public.contact_is_public(uuid) to anon, authenticated;
grant execute on function public.chats_with(uuid) to authenticated;

drop policy if exists "read contacts" on public.profile_contacts;
create policy "read contacts"
  on public.profile_contacts for select to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (select public.contact_is_public(user_id))
    or (select public.is_admin())
  );

drop policy if exists "chat partners read contacts" on public.profile_contacts;
create policy "chat partners read contacts"
  on public.profile_contacts for select to authenticated
  using ((select public.chats_with(user_id)));

drop policy if exists "owners add contacts" on public.profile_contacts;
create policy "owners add contacts"
  on public.profile_contacts for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "owners edit contacts" on public.profile_contacts;
create policy "owners edit contacts"
  on public.profile_contacts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "owners delete contacts" on public.profile_contacts;
create policy "owners delete contacts"
  on public.profile_contacts for delete to authenticated
  using (user_id = (select auth.uid()));

-- The old columns go: anything still reading them gets nothing instead of a phone number.
alter table public.profiles drop column if exists phone;
alter table public.profiles drop column if exists line_id;

-- New accounts: the name from sign-up (Google or the form), never the email address.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(btrim(left(new.raw_user_meta_data ->> 'full_name', 60)), ''));
  return new;
end;
$$;

-- Existing accounts whose name is their email address.
update public.profiles p
set display_name = null
from auth.users u
where u.id = p.id and p.display_name is not null and lower(btrim(p.display_name)) = lower(u.email);

do $$
begin
  -- "not valid": old rows are not checked, every new write is.
  alter table public.profiles add constraint profiles_display_name_length
    check (char_length(display_name) <= 60) not valid;
exception when duplicate_object then null;
end;
$$;

-- ===========================================================================
-- 2. Uploads: images only, at most 5 MB (the app sends ~200 KB JPEGs)
-- ===========================================================================
update storage.buckets
set file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'car-images';

-- ===========================================================================
-- 3. Counters: at most 2,000 views and 300 phone / 300 LINE clicks per listing per day
-- ===========================================================================
create or replace function public.increment_car_view(p_car_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if coalesce((
    select s.views from public.car_daily_stats s
    where s.car_id = p_car_id and s.day = public.bangkok_today()
  ), 0) >= 2000 then
    return;
  end if;
  update public.cars set view_count = view_count + 1
  where id = p_car_id and status <> 'draft' and hidden_at is null;
  if found then
    insert into public.car_daily_stats (car_id, day, views)
    values (p_car_id, public.bangkok_today(), 1)
    on conflict (car_id, day) do update set views = public.car_daily_stats.views + 1;
  end if;
end;
$$;

create or replace function public.track_car_contact(p_car_id uuid, p_kind text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  s public.car_daily_stats;
begin
  if p_kind not in ('phone', 'line') then
    return;
  end if;
  if not exists (
    select 1 from public.cars
    where id = p_car_id and status <> 'draft' and hidden_at is null
  ) then
    return;
  end if;
  select * into s from public.car_daily_stats where car_id = p_car_id and day = public.bangkok_today();
  if (p_kind = 'phone' and coalesce(s.phone, 0) >= 300) or (p_kind = 'line' and coalesce(s.line, 0) >= 300) then
    return;
  end if;
  insert into public.car_daily_stats (car_id, day, phone, line)
  values (
    p_car_id,
    public.bangkok_today(),
    case when p_kind = 'phone' then 1 else 0 end,
    case when p_kind = 'line' then 1 else 0 end
  )
  on conflict (car_id, day) do update set
    phone = public.car_daily_stats.phone + excluded.phone,
    line  = public.car_daily_stats.line  + excluded.line;
end;
$$;

-- ===========================================================================
-- 4. Listing photos: banned users cannot add, move or remove them
-- ===========================================================================
drop policy if exists "sellers manage images of own cars" on public.car_images;
create policy "sellers manage images of own cars"
  on public.car_images for all to authenticated
  using (
    exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid()))
    and not (select public.is_banned())
  )
  with check (
    exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid()))
    and not (select public.is_banned())
  );

-- ===========================================================================
-- 5. Functions for signed-in users only. Postgres lets every role ("public") run a new
--    function, and Supabase also grants anon directly, so both are revoked by name.
--    (Each one checks auth.uid() already; this closes the door in case one ever forgets.)
-- ===========================================================================
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.my_car_favorite_counts()',
    'public.bump_car(uuid)',
    'public.is_participant(uuid)',
    'public.start_conversation(uuid)',
    'public.mark_conversation_read(uuid)',
    'public.set_conversation_blocked(uuid, boolean)',
    'public.my_unread_chats()',
    'public.save_push_subscription(text, text, text)',
    'public.make_offer(uuid, integer)',
    'public.respond_offer(uuid, text, integer)',
    'public.propose_appointment(uuid, timestamptz, text, text)',
    'public.respond_appointment(uuid, text)',
    'public.mark_car_sold(uuid, uuid)',
    'public.submit_review(uuid, integer, text)',
    'public.reply_review(uuid, text)',
    'public.set_review_hidden(uuid, boolean, text)',
    'public.delete_my_account()',
    'public.offer_car_for_wanted(uuid, uuid, text)',
    'public.renew_car(uuid)',
    'public.set_price_plan(uuid, integer, integer, integer)',
    'public.clear_price_plan(uuid)',
    'public.admin_daily_stats(integer)',
    'public.admin_totals()'
  ]
  loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;

  -- Internal helpers: nobody calls these through the API.
  foreach f in array array[
    'public.post_chat_event(uuid, uuid, text, uuid, text)',
    'public.chat_for_action(uuid)',
    'public.send_appointment_reminders()',
    'public.apply_price_plans()',
    'public.forget_sale_on_relist()'
  ]
  loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
    end if;
  end loop;
end;
$$;

-- Let the API see the new table and policies right away.
notify pgrst, 'reload schema';
