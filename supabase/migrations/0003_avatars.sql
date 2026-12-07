-- 2car: profile pictures
-- Files live in the existing public "car-images" bucket under "<uid>/avatar/...",
-- so the upload/delete policies from 0001 (own folder only) already apply.
alter table public.profiles add column if not exists avatar_path text;
