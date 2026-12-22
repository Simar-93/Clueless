create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key,
  slug text not null unique,
  label text not null,
  sort_order integer not null unique
);

insert into public.categories (id, slug, label, sort_order) values
  ('22222222-2222-4222-8222-222222222222', 'tops', 'Tops', 0),
  ('22222222-2222-4222-8222-222222222223', 'bottoms', 'Bottoms', 1),
  ('22222222-2222-4222-8222-222222222224', 'dresses', 'Dresses', 2),
  ('22222222-2222-4222-8222-222222222225', 'outerwear', 'Outerwear', 3),
  ('22222222-2222-4222-8222-222222222226', 'footwear', 'Footwear', 4),
  ('22222222-2222-4222-8222-222222222227', 'accessories', 'Accessories', 5);

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null references public.categories,
  name text not null check (name = btrim(name) and name <> ''),
  created_at timestamptz not null default now(),
  unique (user_id, category_id, id)
);

create unique index subcategories_unique_name
  on public.subcategories (user_id, category_id, lower(name));

create table public.clothing_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id uuid not null references public.categories,
  subcategory_id uuid,
  label text not null check (btrim(label) <> ''),
  original_key text not null check (original_key = user_id || '/' || id || '/original'),
  cutout_key text check (cutout_key = user_id || '/' || id || '/cutout.png'),
  processing_status text not null check (
    (processing_status = 'ready' and cutout_key is not null) or
    (processing_status = 'failed' and cutout_key is null)
  ),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, category_id, subcategory_id)
    references public.subcategories (user_id, category_id, id)
);

create index clothing_items_active_recent
  on public.clothing_items (user_id, created_at desc) where archived_at is null;
create index clothing_items_active_category
  on public.clothing_items (user_id, category_id) where archived_at is null;

create table public.outfits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (btrim(name) <> ''),
  canvas_width integer not null default 960 check (canvas_width > 0),
  canvas_height integer not null default 720 check (canvas_height > 0),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create index outfits_recent on public.outfits (user_id, updated_at desc);

create table public.outfit_items (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  outfit_id uuid not null,
  clothing_item_id uuid not null,
  position_x double precision not null check (abs(position_x) < 'Infinity'::double precision),
  position_y double precision not null check (abs(position_y) < 'Infinity'::double precision),
  scale double precision not null check (scale > 0 and scale < 'Infinity'::double precision),
  rotation double precision not null check (abs(rotation) < 'Infinity'::double precision),
  z_index integer not null check (z_index >= 0),
  foreign key (user_id, outfit_id) references public.outfits (user_id, id) on delete cascade,
  foreign key (user_id, clothing_item_id) references public.clothing_items (user_id, id),
  unique (outfit_id, z_index)
);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger clothing_items_updated before update on public.clothing_items
  for each row execute function public.set_updated_at();
create trigger outfits_updated before update on public.outfits
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
create policy categories_read on public.categories for select to authenticated using (true);
alter table public.profiles enable row level security;
create policy profiles_read on public.profiles for select to authenticated using (id = (select auth.uid()));

alter table public.subcategories enable row level security;
create policy subcategories_own on public.subcategories to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.clothing_items enable row level security;
create policy clothing_items_own on public.clothing_items to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.outfits enable row level security;
create policy outfits_own on public.outfits to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter table public.outfit_items enable row level security;
create policy outfit_items_own on public.outfit_items to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.categories, public.subcategories,
  public.clothing_items, public.outfits, public.outfit_items from public, anon, authenticated;
grant select on public.profiles, public.categories, public.subcategories,
  public.clothing_items, public.outfits, public.outfit_items to authenticated;
grant insert on public.subcategories, public.clothing_items to authenticated;
grant update (category_id, subcategory_id, label, cutout_key, processing_status, archived_at)
  on public.clothing_items to authenticated;
grant delete on public.outfits to authenticated;

create function public.preserve_cutout() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.cutout_key is not null and new.cutout_key is distinct from old.cutout_key then
    raise check_violation using message = 'An attached cutout cannot be removed or replaced';
  end if;
  return new;
end;
$$;

create trigger clothing_items_preserve_cutout before update of cutout_key on public.clothing_items
  for each row execute function public.preserve_cutout();
