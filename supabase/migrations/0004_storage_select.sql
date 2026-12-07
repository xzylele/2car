-- 2car: let users (and admins) delete files they own in "car-images".
-- Storage's remove() first looks the objects up, so it needs a SELECT policy as well as DELETE.
-- Without this, deleting a listing, removing a photo while editing, or changing a profile
-- picture left the old files behind. Public image URLs are unaffected (the bucket is public).

drop policy if exists "users read own car images" on storage.objects;
create policy "users read own car images"
  on storage.objects for select to authenticated
  using (bucket_id = 'car-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "admins read any car images" on storage.objects;
create policy "admins read any car images"
  on storage.objects for select to authenticated
  using (bucket_id = 'car-images' and (select public.is_admin()));
