begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(25);

-- The Storage API sets this guard for delete operations. Scope it to this
-- rolled-back transaction so direct SQL can exercise the same RLS policies.
set local storage.allow_delete_query = 'true';

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner-a@example.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner-b@example.test');
insert into public.profiles (id, display_name) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Owner A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Owner B');
insert into public.outfits (id, user_id, name) values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Layers');
insert into public.subcategories (id, user_id, category_id, name) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   '22222222-2222-4222-8222-222222222222', 'Private');

set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

select is((select count(*) from public.profiles), 1::bigint, 'Only own profile is visible');
select is((select count(*) from public.categories), 6::bigint, 'All six category rows are seeded');
select is((select count(*) from public.subcategories), 0::bigint, 'Other owner subsection is hidden');
select throws_ok(
  $$insert into public.subcategories (user_id, category_id, name) values
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'Spoofed')$$,
  '42501', null, 'Cannot insert another owner subsection'
);
select throws_ok(
  $$insert into public.clothing_items (id, category_id, subcategory_id, label, original_key, processing_status)
    values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '22222222-2222-4222-8222-222222222222',
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Tee',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original', 'failed')$$,
  '23503', null, 'Cannot reference another owner subsection'
);
insert into public.subcategories (id, category_id, name) values
  ('aaaaaaaa-cccc-4ccc-8ccc-cccccccccccc', '22222222-2222-4222-8222-222222222222', 'Everyday');
select throws_ok(
  $$insert into public.subcategories (category_id, name) values
    ('22222222-2222-4222-8222-222222222222', 'everyday')$$,
  '23505', null, 'Subsection names are unique within an owner and category regardless of case'
);
select throws_ok(
  $$insert into public.clothing_items (id, category_id, subcategory_id, label, original_key, processing_status)
    values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '22222222-2222-4222-8222-222222222223',
      'aaaaaaaa-cccc-4ccc-8ccc-cccccccccccc', 'Tee',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original', 'failed')$$,
  '23503', null, 'Cannot reference a subsection in another category'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('garments',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original')$$,
  'Owner can stage an upload'
);
select lives_ok(
  $$insert into public.clothing_items (id, category_id, label, original_key, processing_status)
    values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '22222222-2222-4222-8222-222222222222', 'Tee',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original', 'failed')$$,
  'Owner can insert a garment'
);
select is((select count(*) from storage.objects where bucket_id = 'garments'), 1::bigint, 'Owner sees own object');
select is_empty(
  $$delete from storage.objects where bucket_id = 'garments' returning 1$$,
  'Attached object cannot be removed'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('garments',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original')$$,
   '42501', null, 'Cannot upload to another owner prefix'
);

reset role;
select throws_ok(
  $$insert into public.outfit_items
    (id, user_id, outfit_id, clothing_item_id, position_x, position_y, scale, rotation, z_index)
    values ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 3, 4, 1, 0, 0)$$,
  '23503', null, 'An outfit placement cannot claim another owner'
);
insert into public.outfit_items (id, user_id, outfit_id, clothing_item_id, position_x, position_y, scale, rotation, z_index)
values ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 3, 4, 1, 0, 0);
set local role authenticated;
update public.clothing_items set archived_at = now() where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
select is((select count(*) from public.outfit_items), 1::bigint, 'Archiving preserves outfit placements');
select is((select count(*) from storage.objects where bucket_id = 'garments'), 1::bigint, 'Archived images remain readable');
insert into storage.objects (bucket_id, name) values ('garments',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/cutout.png');

set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select is((select count(*) from public.clothing_items), 0::bigint, 'Other owner garments are hidden');
select is((select count(*) from public.outfit_items), 0::bigint, 'Other owner placements are hidden');
select is((select count(*) from public.outfits), 0::bigint, 'Other owner outfits are hidden');
select is((select count(*) from storage.objects where bucket_id = 'garments'), 0::bigint, 'Other owner objects are hidden');
select is_empty(
  $$update public.clothing_items set label = 'Spoofed' returning 1$$,
  'Cannot edit another owner garment'
);

select is_empty(
  $$delete from storage.objects where bucket_id = 'garments' returning 1$$,
  'Cannot delete another owner’s staged or attached objects'
);

set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is((select count(*) from storage.objects where bucket_id = 'garments'), 2::bigint, 'Both objects survived cross-account deletion');
delete from storage.objects where bucket_id = 'garments';
select is(
  (select count(*) from storage.objects where bucket_id = 'garments' and name like '%/original'),
  1::bigint, 'Owner deletion preserves the attached original'
);
-- The exact staged object was removed. Verify via a fresh insert at its key.
insert into storage.objects (bucket_id, name) values ('garments',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/cutout.png');

set local role anon;
set local request.jwt.claim.sub = '';
select throws_ok($$select * from public.clothing_items$$, '42501', null, 'Anonymous garment reads denied');
select is((select count(*) from storage.objects where bucket_id = 'garments'), 0::bigint, 'Anonymous objects are hidden');

select * from finish();
rollback;
