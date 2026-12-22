insert into storage.buckets (id, name, public, allowed_mime_types)
values ('garments', 'garments', false, array['image/jpeg', 'image/png', 'image/webp']);

create policy garments_read on storage.objects for select to authenticated
  using (bucket_id = 'garments' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy garments_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'garments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(original|cutout[.]png)$'
  );

-- Cleanup may remove staged uploads. Keep referenced objects even after archival.
create policy garments_delete_staged on storage.objects for delete to authenticated
  using (
    bucket_id = 'garments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.clothing_items as garment
      where garment.user_id = (select auth.uid())
        and storage.objects.name in (garment.original_key, garment.cutout_key)
    )
  );
