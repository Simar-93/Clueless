begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(13);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner-a@example.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner-b@example.test');
insert into public.clothing_items (id, user_id, category_id, label, original_key, processing_status, archived_at) values
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222',
    'Tee', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dddddddd-dddd-4ddd-8ddd-dddddddddddd/original', 'failed', now()),
  ('bbbbbbbb-dddd-4ddd-8ddd-dddddddddddd', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222',
    'Shirt', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/bbbbbbbb-dddd-4ddd-8ddd-dddddddddddd/original', 'failed', null);

set local role authenticated;
set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

select is(
  public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 0, 'Layers', 960, 720,
    '[{"id":"ffffffff-ffff-4fff-8fff-ffffffffffff","clothing_item_id":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","position_x":3,"position_y":4,"scale":1,"rotation":-5,"z_index":0}]'),
  '{"ok":true,"outfitId":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","revision":1}'::jsonb,
  'Create returns the stable UUID and revision and accepts an owned archived garment'
);
select is(
  public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 0, 'Duplicate', 960, 720, '[]'),
  '{"ok":false,"reason":"stale_revision"}'::jsonb,
  'Retrying a committed create cannot replace placements'
);
select throws_ok(
  $$select public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 1, 'Bad foreign key', 960, 720,
    '[{"id":"ffffffff-ffff-4fff-8fff-ffffffffffff","clothing_item_id":"bbbbbbbb-dddd-4ddd-8ddd-dddddddddddd","position_x":3,"position_y":4,"scale":1,"rotation":0,"z_index":0}]')$$,
  '23503', null, 'Cross-account garment references are rejected'
);
select throws_ok(
  $$select public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 1, 'Bad scale', 960, 720,
    '[{"id":"ffffffff-ffff-4fff-8fff-ffffffffffff","clothing_item_id":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","position_x":3,"position_y":4,"scale":"Infinity","rotation":0,"z_index":0}]')$$,
  '23514', null, 'Non-finite transforms are rejected'
);
select throws_ok(
  $$select public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 1, 'Bad layers', 960, 720,
    '[{"id":"ffffffff-ffff-4fff-8fff-ffffffffffff","clothing_item_id":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","position_x":3,"position_y":4,"scale":1,"rotation":0,"z_index":1}]')$$,
  '23514', null, 'The back layer must be zero'
);
select is((select revision from public.outfits), 1, 'Invalid saves leave the revision intact');
select is((select rotation from public.outfit_items), -5::double precision, 'Invalid saves restore the original placement');
select is(
  public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 1, 'Empty composition', 960, 720, '[]'),
  '{"ok":true,"outfitId":"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee","revision":2}'::jsonb,
  'Successful replacement updates the existing outfit'
);
select is(
  public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 1, 'Stale update', 960, 720, '[]'),
  '{"ok":false,"reason":"stale_revision"}'::jsonb,
  'A stale update is rejected'
);
select is((select count(*) from public.outfit_items), 0::bigint, 'Empty save removes prior placements');

set local request.jwt.claim.sub = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
select is(
  public.save_outfit('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 2, 'Other owner', 960, 720, '[]'),
  '{"ok":false,"reason":"stale_revision"}'::jsonb,
  'Another account cannot update the outfit'
);
select is_empty(
  $$delete from public.outfits where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' returning id$$,
  'Another account cannot delete the outfit'
);

set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
delete from public.outfits where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
select is((select count(*) from public.clothing_items), 1::bigint, 'Deleting an outfit preserves the garment');
select * from finish();
rollback;
