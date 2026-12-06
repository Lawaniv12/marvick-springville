-- Newsletter Studio image uploads
-- Run this in your Supabase Dashboard -> SQL Editor (after 202612050001_newsletter_studio.sql).

-- Public bucket: images must be viewable by anyone who opens the email.
-- Only JPEG/PNG/GIF/WebP up to 5 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('newsletter-images', 'newsletter-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Only Newsletter Studio admins can upload, replace or delete images.
drop policy if exists "Newsletter admins can upload images" on storage.objects;
create policy "Newsletter admins can upload images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'newsletter-images' and public.is_newsletter_admin());

drop policy if exists "Newsletter admins can update images" on storage.objects;
create policy "Newsletter admins can update images"
  on storage.objects for update to authenticated
  using (bucket_id = 'newsletter-images' and public.is_newsletter_admin());

drop policy if exists "Newsletter admins can delete images" on storage.objects;
create policy "Newsletter admins can delete images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'newsletter-images' and public.is_newsletter_admin());
