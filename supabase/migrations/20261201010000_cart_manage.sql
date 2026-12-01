-- =====================================================================
-- Shopping bag: read it, change a quantity, remove a piece
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261201000000_cart.sql.
--
--   get_cart()                       every piece in the signed-in customer's bag, with what
--                                    the bag page shows (name, photo, color, size, price, stock)
--   set_cart_qty(variant_sku, qty)   set the quantity of a piece already in the bag
--                                    (capped at the stock; 0 removes it)
--   remove_from_cart(variant_sku)    take a piece out of the bag
--
-- Used by the API routes in src/pages/api/cart/.
-- =====================================================================

begin;

-- ---------- get_cart() ----------
-- Newest piece first. `available` is false when the product or the variant was turned off
-- or the size sold out: the bag still shows it (so she knows), but it is left out of the total.
-- image_* = the first photo of the piece's color, else the product's cover photo.
-- color_slug: the bag links to the product page on this color and size
--             (/product/<slug>?color=<color_slug>&size=<size_code>).
-- Dropped first: create or replace can't change the columns a function returns.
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

-- ---------- set_cart_qty(variant_sku, qty) ----------
-- Sets the quantity of a piece that is already in the bag (the bag page's − / + buttons).
--   qty = 0   removes the piece
--   qty > 0   capped at the stock and 99; `limited` = true when the cap cut it
-- Returns: sku, quantity (0 when removed), limited, stock, cart_count
-- Errors (message): not_authenticated, invalid_quantity, not_in_cart, out_of_stock
create or replace function public.set_cart_qty(variant_sku text, qty int)
returns table (
  sku         text,
  quantity    int,
  limited     boolean,
  stock       int,
  cart_count  int
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid        uuid := auth.uid();
  v_id       bigint;
  v_sku      text;
  v_stock    int;
  v_active   boolean;
  row_id     bigint;
  new_qty    int := 0;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if set_cart_qty.qty is null or set_cart_qty.qty < 0 or set_cart_qty.qty > 99 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select pv.id, pv.sku, pv.stock, (pv.is_active and p.is_active), ci.id
    into v_id, v_sku, v_stock, v_active, row_id
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  where ci.user_id = uid
    and pv.sku = set_cart_qty.variant_sku
  for update of ci;

  if row_id is null then
    raise exception 'not_in_cart' using errcode = 'P0002';
  end if;

  if set_cart_qty.qty = 0 then
    delete from public.cart_items ci where ci.id = row_id;
  else
    if not v_active or v_stock <= 0 then
      raise exception 'out_of_stock' using errcode = 'P0001';
    end if;
    new_qty := least(set_cart_qty.qty, v_stock, 99);
    update public.cart_items ci set quantity = new_qty where ci.id = row_id;
  end if;

  return query
  select v_sku,
         new_qty,
         set_cart_qty.qty > 0 and new_qty < set_cart_qty.qty,
         v_stock,
         (select coalesce(sum(c.quantity), 0)::int
          from public.cart_items c
          where c.user_id = uid);
end;
$$;

revoke all on function public.set_cart_qty(text, int) from public, anon;
grant execute on function public.set_cart_qty(text, int) to authenticated;

-- ---------- remove_from_cart(variant_sku) ----------
-- Takes the piece out of the bag. Removing a piece that is not there is not an error.
-- Returns the pieces left in the bag (cart_count).
create or replace function public.remove_from_cart(variant_sku text)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  left_count int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  delete from public.cart_items ci
  using public.product_variants pv
  where pv.id = ci.variant_id
    and ci.user_id = uid
    and pv.sku = remove_from_cart.variant_sku;

  select coalesce(sum(c.quantity), 0)::int into left_count
  from public.cart_items c
  where c.user_id = uid;

  return left_count;
end;
$$;

revoke all on function public.remove_from_cart(text) from public, anon;
grant execute on function public.remove_from_cart(text) to authenticated;

commit;
