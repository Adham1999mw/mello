-- =====================================================================
-- Shipping: governorates, areas with a delivery fee, free-shipping products,
-- saved addresses linked to an area
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261201010000_cart_manage.sql. Then, for sample areas and fees, run
-- supabase/seed_shipping.sql (edit the fees in the dashboard: /admin/shipping/).
--
-- How it works
--   1. governorates: Egypt's 27, filled here. areas: the places we deliver to inside a
--      governorate, each with its delivery fee (EGP). The admin adds areas and sets fees.
--   2. products.free_shipping: the admin's "Free shipping" switch. Delivery for an order is
--      free only when EVERY piece in the bag has free shipping; otherwise it is the fee of the
--      area of her default address. (Worked out in src/lib/cart/totals.ts.)
--   3. addresses.area_id: an address now points at an area. governorate and city are still
--      filled (from the area) so old rows and the courier's copy stay readable.
--
-- Reading (no login needed):  governorates and active areas (GET /api/locations/)
-- Her addresses:              my_addresses(), save_address(), delete_address(), set_default_address()
-- Bag:                        get_cart() now also returns free_shipping per piece
-- =====================================================================

begin;

-- ---------- governorates ----------
create table public.governorates (
  id          bigint generated always as identity primary key,
  code        text not null unique check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_en     text not null,
  name_ar     text not null,
  sort_order  int not null default 0,
  is_active   boolean not null default true   -- false = we don't deliver there
);

insert into public.governorates (code, name_en, name_ar, sort_order) values
  ('cairo', 'Cairo', 'القاهرة', 0),
  ('giza', 'Giza', 'الجيزة', 1),
  ('alexandria', 'Alexandria', 'الإسكندرية', 2),
  ('qalyubia', 'Qalyubia', 'القليوبية', 3),
  ('aswan', 'Aswan', 'أسوان', 4),
  ('asyut', 'Asyut', 'أسيوط', 5),
  ('beheira', 'Beheira', 'البحيرة', 6),
  ('beni-suef', 'Beni Suef', 'بني سويف', 7),
  ('dakahlia', 'Dakahlia', 'الدقهلية', 8),
  ('damietta', 'Damietta', 'دمياط', 9),
  ('faiyum', 'Faiyum', 'الفيوم', 10),
  ('gharbia', 'Gharbia', 'الغربية', 11),
  ('ismailia', 'Ismailia', 'الإسماعيلية', 12),
  ('kafr-el-sheikh', 'Kafr El Sheikh', 'كفر الشيخ', 13),
  ('luxor', 'Luxor', 'الأقصر', 14),
  ('matrouh', 'Matrouh', 'مطروح', 15),
  ('minya', 'Minya', 'المنيا', 16),
  ('monufia', 'Monufia', 'المنوفية', 17),
  ('new-valley', 'New Valley', 'الوادي الجديد', 18),
  ('north-sinai', 'North Sinai', 'شمال سيناء', 19),
  ('port-said', 'Port Said', 'بورسعيد', 20),
  ('qena', 'Qena', 'قنا', 21),
  ('red-sea', 'Red Sea', 'البحر الأحمر', 22),
  ('sharqia', 'Sharqia', 'الشرقية', 23),
  ('sohag', 'Sohag', 'سوهاج', 24),
  ('south-sinai', 'South Sinai', 'جنوب سيناء', 25),
  ('suez', 'Suez', 'السويس', 26);

-- ---------- areas ----------
create table public.areas (
  id              bigint generated always as identity primary key,
  governorate_id  bigint not null references public.governorates (id) on delete cascade,
  name_en         text not null check (char_length(name_en) between 1 and 80),
  name_ar         text not null check (char_length(name_ar) between 1 and 80),
  shipping_fee    numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  is_active       boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (governorate_id, name_en)
);
create index areas_governorate_id_idx on public.areas (governorate_id, sort_order);
create trigger areas_updated_at
  before update on public.areas
  for each row execute function public.set_updated_at();

-- ---------- RLS: everyone reads what is active; admins manage everything ----------
alter table public.governorates enable row level security;
alter table public.areas        enable row level security;

create policy "Public reads active governorates"
  on public.governorates for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "Admins manage governorates"
  on public.governorates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public reads active areas"
  on public.areas for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "Admins manage areas"
  on public.areas for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.governorates, public.areas from anon, authenticated;
grant select on public.governorates, public.areas to anon, authenticated;
grant update (name_en, name_ar, sort_order, is_active) on public.governorates to authenticated;
grant insert, update, delete on public.areas to authenticated;

-- ---------- products.free_shipping ----------
alter table public.products add column if not exists free_shipping boolean not null default false;

-- admin_save_product(): same as 20261128000000_product_specs.sql, plus `free_shipping`
-- (only when the key is sent, like the spec fields).
create or replace function public.admin_save_product(
  product  jsonb,
  variants jsonb default '[]'::jsonb,
  images   jsonb default '[]'::jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pid bigint := nullif(product ->> 'id', '')::bigint;
begin
  if not public.is_admin() then
    raise exception 'Only admins can save products' using errcode = '42501';
  end if;

  if pid is null then
    insert into public.products (slug, category_id, name_ar, name_en, description_ar,
                                 description_en, is_active, is_featured,
                                 feature_image_url, feature_image_alt_ar,
                                 feature_image_alt_en, feature_image_fit)
    values (
      product ->> 'slug',
      nullif(product ->> 'category_id', '')::bigint,
      product ->> 'name_ar',
      product ->> 'name_en',
      nullif(product ->> 'description_ar', ''),
      nullif(product ->> 'description_en', ''),
      coalesce((product ->> 'is_active')::boolean, true),
      coalesce((product ->> 'is_featured')::boolean, false),
      nullif(product ->> 'feature_image_url', ''),
      nullif(product ->> 'feature_image_alt_ar', ''),
      nullif(product ->> 'feature_image_alt_en', ''),
      coalesce(nullif(product ->> 'feature_image_fit', ''), 'contain')
    )
    returning id into pid;
  else
    update public.products set
      slug           = product ->> 'slug',
      category_id    = nullif(product ->> 'category_id', '')::bigint,
      name_ar        = product ->> 'name_ar',
      name_en        = product ->> 'name_en',
      description_ar = nullif(product ->> 'description_ar', ''),
      description_en = nullif(product ->> 'description_en', ''),
      is_active      = coalesce((product ->> 'is_active')::boolean, true),
      is_featured    = coalesce((product ->> 'is_featured')::boolean, false),
      feature_image_url    = nullif(product ->> 'feature_image_url', ''),
      feature_image_alt_ar = nullif(product ->> 'feature_image_alt_ar', ''),
      feature_image_alt_en = nullif(product ->> 'feature_image_alt_en', ''),
      feature_image_fit    = coalesce(nullif(product ->> 'feature_image_fit', ''), 'contain')
    where id = pid;
    if not found then
      raise exception 'Product % not found', pid using errcode = 'P0002';
    end if;
  end if;

  -- Specification fields: only the keys that were sent.
  update public.products p set
    fabric_ar         = case when product ? 'fabric_ar'         then nullif(product ->> 'fabric_ar', '')                else p.fabric_ar end,
    fabric_en         = case when product ? 'fabric_en'         then nullif(product ->> 'fabric_en', '')                else p.fabric_en end,
    fabric_weight_gsm = case when product ? 'fabric_weight_gsm' then nullif(product ->> 'fabric_weight_gsm', '')::int  else p.fabric_weight_gsm end,
    origin_ar         = case when product ? 'origin_ar'         then nullif(product ->> 'origin_ar', '')                else p.origin_ar end,
    origin_en         = case when product ? 'origin_en'         then nullif(product ->> 'origin_en', '')                else p.origin_en end,
    care_ar           = case when product ? 'care_ar'           then nullif(product ->> 'care_ar', '')                  else p.care_ar end,
    care_en           = case when product ? 'care_en'           then nullif(product ->> 'care_en', '')                  else p.care_en end,
    care_icons        = case when product ? 'care_icons' then
                          coalesce(
                            (select array_agg(x) from jsonb_array_elements_text(
                               case jsonb_typeof(product -> 'care_icons') when 'array' then product -> 'care_icons' else '[]'::jsonb end
                             ) x),
                            '{}')
                        else p.care_icons end,
    model_height_cm   = case when product ? 'model_height_cm'   then nullif(product ->> 'model_height_cm', '')::int    else p.model_height_cm end,
    model_size_code   = case when product ? 'model_size_code'   then nullif(product ->> 'model_size_code', '')          else p.model_size_code end,
    delivery_note_ar  = case when product ? 'delivery_note_ar'  then nullif(product ->> 'delivery_note_ar', '')         else p.delivery_note_ar end,
    delivery_note_en  = case when product ? 'delivery_note_en'  then nullif(product ->> 'delivery_note_en', '')         else p.delivery_note_en end,
    free_shipping     = case when product ? 'free_shipping'     then coalesce((product ->> 'free_shipping')::boolean, false) else p.free_shipping end
  where p.id = pid;

  -- Variants are matched by color + size (one row per combination).
  delete from public.product_variants pv
  where pv.product_id = pid
    and not exists (
      select 1 from jsonb_array_elements(variants) v
      where (v ->> 'color_id')::bigint = pv.color_id
        and (v ->> 'size_id')::bigint = pv.size_id
    );

  -- Free the SKUs first, so two variants can swap SKUs in one save.
  update public.product_variants set sku = 'tmp-' || id || '-' || sku where product_id = pid;

  insert into public.product_variants (product_id, color_id, size_id, sku, price,
                                       compare_at_price, stock, is_active)
  select
    pid,
    (v ->> 'color_id')::bigint,
    (v ->> 'size_id')::bigint,
    v ->> 'sku',
    (v ->> 'price')::numeric,
    nullif(v ->> 'compare_at_price', '')::numeric,
    coalesce((v ->> 'stock')::int, 0),
    coalesce((v ->> 'is_active')::boolean, true)
  from jsonb_array_elements(variants) v
  on conflict (product_id, color_id, size_id) do update set
    sku              = excluded.sku,
    price            = excluded.price,
    compare_at_price = excluded.compare_at_price,
    stock            = excluded.stock,
    is_active        = excluded.is_active;

  -- Images: keep the ones still listed, in the new order; add new ones.
  delete from public.product_images pi
  where pi.product_id = pid
    and pi.id not in (
      select (i ->> 'id')::bigint from jsonb_array_elements(images) i
      where nullif(i ->> 'id', '') is not null
    );

  update public.product_images pi set
    url        = i.value ->> 'url',
    color_id   = nullif(i.value ->> 'color_id', '')::bigint,
    alt_ar     = nullif(i.value ->> 'alt_ar', ''),
    alt_en     = nullif(i.value ->> 'alt_en', ''),
    sort_order = (i.ordinality - 1)::int
  from jsonb_array_elements(images) with ordinality i
  where pi.product_id = pid
    and pi.id = nullif(i.value ->> 'id', '')::bigint;

  insert into public.product_images (product_id, url, color_id, alt_ar, alt_en, sort_order)
  select
    pid,
    i.value ->> 'url',
    nullif(i.value ->> 'color_id', '')::bigint,
    nullif(i.value ->> 'alt_ar', ''),
    nullif(i.value ->> 'alt_en', ''),
    (i.ordinality - 1)::int
  from jsonb_array_elements(images) with ordinality i
  where nullif(i.value ->> 'id', '') is null;

  return pid;
end;
$$;

revoke all on function public.admin_save_product(jsonb, jsonb, jsonb) from public;
grant execute on function public.admin_save_product(jsonb, jsonb, jsonb) to authenticated;

-- ---------- get_cart(): + free_shipping ----------
-- Same as 20261201010000_cart_manage.sql, with free_shipping per piece.
drop function if exists public.get_cart();
create or replace function public.get_cart()
returns table (
  sku               text,
  quantity          int,
  product_slug      text,
  name_ar           text,
  name_en           text,
  color_name_ar     text,
  color_name_en     text,
  color_hex         text,
  color_slug        text,
  size_code         text,
  size_name_ar      text,
  size_name_en      text,
  image_url         text,
  image_alt_ar      text,
  image_alt_en      text,
  price             numeric,
  compare_at_price  numeric,
  stock             int,
  available         boolean,
  free_shipping     boolean,
  added_at          timestamptz
)
language sql
stable
-- security definer: a turned-off product is hidden from customers by RLS, but it must
-- still show in her bag as "no longer available". Only the caller's rows are returned.
security definer
set search_path = ''
as $$
  select pv.sku,
         ci.quantity,
         p.slug,
         p.name_ar,
         p.name_en,
         c.name_ar,
         c.name_en,
         c.hex,
         c.slug,
         s.code,
         s.name_ar,
         s.name_en,
         img.url,
         img.alt_ar,
         img.alt_en,
         pv.price,
         pv.compare_at_price,
         pv.stock,
         (p.is_active and pv.is_active and pv.stock > 0),
         p.free_shipping,
         ci.created_at
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  join public.colors c on c.id = pv.color_id
  join public.sizes s on s.id = pv.size_id
  left join lateral (
    select pi.url, pi.alt_ar, pi.alt_en
    from public.product_images pi
    where pi.product_id = p.id
    order by (pi.color_id = pv.color_id) desc nulls last, pi.sort_order, pi.id
    limit 1
  ) img on true
  where ci.user_id = (select auth.uid())
  order by ci.created_at desc, ci.id desc;
$$;

revoke all on function public.get_cart() from public, anon;
grant execute on function public.get_cart() to authenticated;

-- ---------- addresses.area_id ----------
alter table public.addresses
  add column if not exists area_id bigint references public.areas (id) on delete set null;
create index if not exists addresses_area_id_idx on public.addresses (area_id);
-- save_address() runs with her rights, so she may set the area of her own addresses (RLS).
grant update (area_id) on public.addresses to authenticated;

-- ---------- my_addresses(only_default) ----------
-- Her saved addresses, default first then newest, with the governorate and area names and the
-- area's delivery fee (null when the address has no area or we stopped delivering there).
-- security definer: a turned-off area is hidden by RLS, but her address must still show its name.
create or replace function public.my_addresses(only_default boolean default false)
returns table (
  id                   bigint,
  label                text,
  recipient_name       text,
  phone                text,
  governorate          text,
  governorate_name_en  text,
  governorate_name_ar  text,
  area_id              bigint,
  city                 text,
  area_name_en         text,
  area_name_ar         text,
  shipping_fee         numeric,
  street               text,
  building             text,
  floor                text,
  apartment            text,
  landmark             text,
  is_default           boolean,
  created_at           timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.label, a.recipient_name, a.phone,
         coalesce(g.code, a.governorate), g.name_en, g.name_ar,
         a.area_id, a.city, ar.name_en, ar.name_ar,
         case when ar.is_active and g.is_active then ar.shipping_fee end,
         a.street, a.building, a.floor, a.apartment, a.landmark,
         a.is_default, a.created_at
  from public.addresses a
  left join public.areas ar on ar.id = a.area_id
  left join public.governorates g on g.id = ar.governorate_id
  where a.user_id = (select auth.uid())
    and (not my_addresses.only_default or a.is_default)
  order by a.is_default desc, a.created_at desc, a.id desc;
$$;

revoke all on function public.my_addresses(boolean) from public, anon;
grant execute on function public.my_addresses(boolean) to authenticated;

-- ---------- save_address(address_id, payload, make_default) ----------
-- Adds (address_id null) or changes one of her addresses. payload:
--   {"label": "home"|"work", "area_id", "recipient_name", "phone", "street", "building",
--    "floor", "apartment", "landmark"}
-- The governorate and city are filled from the area. Her first address is always the default;
-- make_default makes this one the default. Returns the address id.
-- Errors (message): not_authenticated, invalid_label, invalid_area, not_found
-- (and the table's checks: phone, lengths).
create or replace function public.save_address(address_id bigint, payload jsonb, make_default boolean default false)
returns bigint
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  uid      uuid := auth.uid();
  v_label  text := payload ->> 'label';
  v_area   bigint := nullif(payload ->> 'area_id', '')::bigint;
  v_gov    text;
  v_city   text;
  v_id     bigint := save_address.address_id;
  has_def  boolean;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if v_label is null or v_label not in ('home', 'work') then
    raise exception 'invalid_label' using errcode = '22023';
  end if;

  select g.code, ar.name_en into v_gov, v_city
  from public.areas ar
  join public.governorates g on g.id = ar.governorate_id
  where ar.id = v_area and ar.is_active and g.is_active;
  if v_gov is null then
    raise exception 'invalid_area' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.addresses (user_id, label, area_id, governorate, city, recipient_name, phone,
                                  street, building, floor, apartment, landmark, is_default)
    values (uid, v_label, v_area, v_gov, v_city,
            trim(payload ->> 'recipient_name'), payload ->> 'phone', trim(payload ->> 'street'),
            nullif(trim(payload ->> 'building'), ''), nullif(trim(payload ->> 'floor'), ''),
            nullif(trim(payload ->> 'apartment'), ''), nullif(trim(payload ->> 'landmark'), ''),
            false)
    returning id into v_id;
  else
    update public.addresses a set
      label          = v_label,
      area_id        = v_area,
      governorate    = v_gov,
      city           = v_city,
      recipient_name = trim(payload ->> 'recipient_name'),
      phone          = payload ->> 'phone',
      street         = trim(payload ->> 'street'),
      building       = nullif(trim(payload ->> 'building'), ''),
      floor          = nullif(trim(payload ->> 'floor'), ''),
      apartment      = nullif(trim(payload ->> 'apartment'), ''),
      landmark       = nullif(trim(payload ->> 'landmark'), '')
    where a.id = v_id and a.user_id = uid;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;

  select exists (select 1 from public.addresses a where a.user_id = uid and a.is_default and a.id <> v_id)
    into has_def;
  if save_address.make_default or not has_def then
    -- Two steps: the one-default-per-customer index is checked row by row.
    update public.addresses a set is_default = false where a.user_id = uid and a.is_default and a.id <> v_id;
    update public.addresses a set is_default = true where a.id = v_id;
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_address(bigint, jsonb, boolean) from public, anon;
grant execute on function public.save_address(bigint, jsonb, boolean) to authenticated;

-- ---------- set_default_address(address_id) ----------
create or replace function public.set_default_address(address_id bigint)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.addresses a where a.id = set_default_address.address_id and a.user_id = uid) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.addresses a set is_default = false where a.user_id = uid and a.is_default;
  update public.addresses a set is_default = true where a.id = set_default_address.address_id;
end;
$$;

revoke all on function public.set_default_address(bigint) from public, anon;
grant execute on function public.set_default_address(bigint) to authenticated;

-- ---------- delete_address(address_id) ----------
-- Removing the default makes her newest remaining address the default.
create or replace function public.delete_address(address_id bigint)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  uid      uuid := auth.uid();
  was_def  boolean;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  delete from public.addresses a
  where a.id = delete_address.address_id and a.user_id = uid
  returning a.is_default into was_def;

  if was_def then
    update public.addresses a set is_default = true
    where a.id = (select a2.id from public.addresses a2 where a2.user_id = uid
                  order by a2.created_at desc, a2.id desc limit 1);
  end if;
end;
$$;

revoke all on function public.delete_address(bigint) from public, anon;
grant execute on function public.delete_address(bigint) to authenticated;

commit;
