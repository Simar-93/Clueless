create function public.save_outfit(
  outfit_id uuid,
  expected_revision integer,
  name text,
  canvas_width integer,
  canvas_height integer,
  items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  saved_id uuid;
  saved_revision integer;
  placement_count integer;
  distinct_layers integer;
  first_layer integer;
  last_layer integer;
begin
  if owner_id is null then
    raise insufficient_privilege using message = 'An authenticated session is required';
  end if;
  if outfit_id is null or expected_revision is null or expected_revision < 0 then
    raise invalid_parameter_value using message = 'An outfit ID and nonnegative revision are required';
  end if;

  if expected_revision = 0 then
    insert into public.outfits as outfit (id, user_id, name, canvas_width, canvas_height)
    values (save_outfit.outfit_id, owner_id, btrim(save_outfit.name), save_outfit.canvas_width,
      save_outfit.canvas_height)
    on conflict on constraint outfits_pkey do nothing
    returning outfit.id, outfit.revision into saved_id, saved_revision;
  else
    update public.outfits as outfit
    set name = btrim(save_outfit.name),
        canvas_width = save_outfit.canvas_width,
        canvas_height = save_outfit.canvas_height,
        revision = outfit.revision + 1
    where outfit.id = save_outfit.outfit_id
      and outfit.user_id = owner_id
      and outfit.revision = expected_revision
    returning outfit.id, outfit.revision into saved_id, saved_revision;
  end if;

  if saved_id is null then
    return jsonb_build_object('ok', false, 'reason', 'stale_revision');
  end if;

  if jsonb_typeof(items) is distinct from 'array' then
    raise invalid_parameter_value using message = 'Outfit placements must be an array';
  end if;

  delete from public.outfit_items as placement
  where placement.outfit_id = saved_id and placement.user_id = owner_id;

  -- Compound foreign keys enforce shared ownership even for archived garments.
  insert into public.outfit_items
    (id, user_id, outfit_id, clothing_item_id, position_x, position_y, scale, rotation, z_index)
  select placement.id, owner_id, saved_id, placement.clothing_item_id, placement.position_x,
    placement.position_y, placement.scale, placement.rotation, placement.z_index
  from jsonb_to_recordset(items) as placement (
    id uuid, clothing_item_id uuid, position_x double precision, position_y double precision,
    scale double precision, rotation double precision, z_index integer
  );

  select count(*), count(distinct placement.z_index), min(placement.z_index), max(placement.z_index)
    into placement_count, distinct_layers, first_layer, last_layer
  from public.outfit_items as placement
  where placement.outfit_id = saved_id and placement.user_id = owner_id;

  if placement_count > 0 and
    (first_layer <> 0 or last_layer <> placement_count - 1 or distinct_layers <> placement_count) then
    raise check_violation using message = 'Outfit layers must be consecutive and start at zero';
  end if;

  return jsonb_build_object('ok', true, 'outfitId', saved_id, 'revision', saved_revision);
end;
$$;

revoke all on function public.save_outfit(uuid, integer, text, integer, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_outfit(uuid, integer, text, integer, integer, jsonb)
  to authenticated;
