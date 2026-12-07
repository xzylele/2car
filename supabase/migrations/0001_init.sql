-- 2car: initial schema
-- Run in Supabase Dashboard > SQL Editor (or `supabase db push` with the CLI).

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.transmission as enum ('auto', 'manual');
create type public.fuel_type as enum ('gasoline', 'diesel', 'hybrid', 'ev', 'lpg_cng');
create type public.body_type as enum ('sedan', 'hatchback', 'suv', 'pickup', 'van', 'coupe', 'other');
create type public.car_status as enum ('draft', 'active', 'reserved', 'sold');
create type public.user_role as enum ('user', 'dealer', 'admin');

-- ---------------------------------------------------------------------------
-- Profiles (one row per auth user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  phone        text,
  line_id      text,
  province     text,
  role         public.user_role not null default 'user',
  created_at   timestamptz not null default now()
);

-- Create a profile automatically when a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Brands
-- ---------------------------------------------------------------------------
create table public.brands (
  id   smallint generated always as identity primary key,
  name text not null unique,
  slug text not null unique
);

-- ---------------------------------------------------------------------------
-- Cars (listings)
-- ---------------------------------------------------------------------------
create table public.cars (
  id           uuid primary key default gen_random_uuid(),
  seller_id    uuid not null references public.profiles (id) on delete cascade,
  brand_id     smallint not null references public.brands (id),
  model        text not null,
  sub_model    text,
  year         smallint not null check (year between 1950 and 2100),
  price        integer not null check (price >= 0),          -- THB
  mileage      integer not null default 0 check (mileage >= 0), -- km
  transmission public.transmission not null,
  fuel         public.fuel_type not null,
  body_type    public.body_type not null default 'other',
  color        text,
  province     text not null,
  description  text,
  status       public.car_status not null default 'draft',
  view_count   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index cars_status_created_idx on public.cars (status, created_at desc);
create index cars_brand_idx on public.cars (brand_id);
create index cars_price_idx on public.cars (price);
create index cars_year_idx on public.cars (year);
create index cars_province_idx on public.cars (province);
create index cars_seller_idx on public.cars (seller_id);

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger cars_set_updated_at
  before update on public.cars
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Car images (files live in the "car-images" storage bucket)
-- ---------------------------------------------------------------------------
create table public.car_images (
  id           uuid primary key default gen_random_uuid(),
  car_id       uuid not null references public.cars (id) on delete cascade,
  storage_path text not null,           -- e.g. "<seller_id>/<car_id>/1.jpg"
  sort_order   smallint not null default 0,
  created_at   timestamptz not null default now()
);

create index car_images_car_idx on public.car_images (car_id, sort_order);

-- ---------------------------------------------------------------------------
-- Favorites
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  car_id     uuid not null references public.cars (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, car_id)
);

-- ---------------------------------------------------------------------------
-- View counter (callable by anyone, bypasses RLS safely)
-- ---------------------------------------------------------------------------
create function public.increment_car_view(p_car_id uuid)
returns void
language sql
security definer set search_path = ''
as $$
  update public.cars set view_count = view_count + 1
  where id = p_car_id and status <> 'draft';
$$;

grant execute on function public.increment_car_view(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.brands     enable row level security;
alter table public.cars       enable row level security;
alter table public.car_images enable row level security;
alter table public.favorites  enable row level security;

-- profiles: public read (buyers need seller contact), owner update
create policy "profiles are viewable by everyone"
  on public.profiles for select using (true);
create policy "users update own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Users must not promote themselves: only the dashboard/service role may change role.
create function public.prevent_role_change()
returns trigger
language plpgsql
as $$
begin
  if new.role is distinct from old.role
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'role can only be changed by an admin';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- brands: public read (managed from the dashboard)
create policy "brands are viewable by everyone"
  on public.brands for select using (true);

-- cars: anyone sees published listings, sellers see their own drafts
create policy "published cars are viewable"
  on public.cars for select
  using (status <> 'draft' or (select auth.uid()) = seller_id);
create policy "sellers insert own cars"
  on public.cars for insert to authenticated
  with check ((select auth.uid()) = seller_id);
create policy "sellers update own cars"
  on public.cars for update to authenticated
  using ((select auth.uid()) = seller_id)
  with check ((select auth.uid()) = seller_id);
create policy "sellers delete own cars"
  on public.cars for delete to authenticated
  using ((select auth.uid()) = seller_id);

-- car_images: follow the visibility/ownership of the parent car
create policy "images of visible cars are viewable"
  on public.car_images for select
  using (exists (
    select 1 from public.cars c
    where c.id = car_id and (c.status <> 'draft' or c.seller_id = (select auth.uid()))
  ));
create policy "sellers manage images of own cars"
  on public.car_images for all to authenticated
  using (exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid())))
  with check (exists (select 1 from public.cars c where c.id = car_id and c.seller_id = (select auth.uid())));

-- favorites: private to each user
create policy "users manage own favorites"
  on public.favorites for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Storage: public bucket for car photos, uploads only into "<uid>/..."
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('car-images', 'car-images', true)
on conflict (id) do nothing;

create policy "users upload car images to own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'car-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users update own car images"
  on storage.objects for update to authenticated
  using (bucket_id = 'car-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "users delete own car images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'car-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Seed: common brands in the Thai market
-- ---------------------------------------------------------------------------
insert into public.brands (name, slug) values
  ('Toyota', 'toyota'), ('Honda', 'honda'), ('Isuzu', 'isuzu'),
  ('Mazda', 'mazda'), ('Nissan', 'nissan'), ('Mitsubishi', 'mitsubishi'),
  ('Ford', 'ford'), ('Suzuki', 'suzuki'), ('MG', 'mg'),
  ('BYD', 'byd'), ('GWM', 'gwm'), ('Mercedes-Benz', 'mercedes-benz'),
  ('BMW', 'bmw'), ('Chevrolet', 'chevrolet'), ('Subaru', 'subaru');
