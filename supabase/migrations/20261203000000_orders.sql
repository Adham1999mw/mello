-- =====================================================================
-- Orders (cash on delivery)
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261202000000_shipping.sql.
--
-- Everything about an order is decided here, never in the browser:
--   delivery_window(code)  when an order to this governorate arrives (store_settings days)
--   place_order(notes)     turns her bag into an order, in one transaction:
--     1. her default address must have an area we deliver to
--     2. the pieces that are available must all be in stock (rows locked while it runs)
--     3. prices are read now from product_variants; subtotal, savings, delivery and total are
--        worked out here (delivery is free only when every piece has free shipping, else the
--        address's area fee)
--     4. the order and its lines are saved with a copy of the address, names and prices
--     5. the stock goes down and the ordered pieces leave her bag
--     Returns the order number ("N-10001").
--
-- Customers can read their own orders; admins can read all. Nobody writes them directly.
-- Used by src/pages/api/orders/ and src/lib/cart/load.ts.
-- =====================================================================

begin;

-- ---------- delivery_window(governorate_code) ----------
-- From today (Cairo time) + the minimum days to today + the maximum. Cairo and Giza use the
-- Cairo days, the rest the other days (admin → Delivery). Null when the store set no days.
create or replace function public.delivery_window(governorate_code text)
returns table (arrives_from date, arrives_to date)
language sql
stable
set search_path = ''
as $$
  with s as (
    select case when delivery_window.governorate_code in ('cairo', 'giza') then st.cairo_days_min else st.other_days_min end as d_min,
           case when delivery_window.governorate_code in ('cairo', 'giza') then st.cairo_days_max else st.other_days_max end as d_max
    from public.store_settings st
    limit 1
  ), today as (
    select (now() at time zone 'Africa/Cairo')::date as d
  )
  select today.d + greatest(s.d_min, 0), today.d + greatest(s.d_min, s.d_max)
  from s, today
  where delivery_window.governorate_code is not null and s.d_max > 0;
$$;

revoke all on function public.delivery_window(text) from public;
grant execute on function public.delivery_window(text) to anon, authenticated;

-- ---------- orders ----------
create sequence public.order_number_seq start 10001;

create table public.orders (
  id                  bigint generated always as identity primary key,
  number              text not null unique default ('N-' || nextval('public.order_number_seq')),
  user_id             uuid not null references auth.users (id) on delete restrict,
  status              text not null default 'placed'
                        check (status in ('placed', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method      text not null default 'cash' check (payment_method in ('cash')),
  -- A copy of the address as it was when she ordered (her saved address may change later).
  address_id          bigint references public.addresses (id) on delete set null,
  recipient_name      text not null,
  phone               text not null,
  governorate_code    text not null,
  governorate_name_en text not null,
  governorate_name_ar text not null,
  area_id             bigint references public.areas (id) on delete set null,
  area_name_en        text not null,
  area_name_ar        text not null,
  street              text not null,
  building            text,
  floor               text,
  apartment           text,
  landmark            text,
  notes               text check (char_length(notes) <= 300),
  -- Money in EGP, worked out by place_order().
  pieces              int not null check (pieces > 0),
  subtotal            numeric(10, 2) not null check (subtotal >= 0),
  savings             numeric(10, 2) not null check (savings >= 0),
  items_total         numeric(10, 2) not null check (items_total >= 0),
  shipping_fee        numeric(10, 2) not null check (shipping_fee >= 0),
  free_shipping       boolean not null default false,
  total               numeric(10, 2) not null check (total >= 0),
  arrives_from        date,
  arrives_to          date,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index orders_user_id_idx on public.orders (user_id, created_at desc);

create trigger orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id                     bigint generated always as identity primary key,
  order_id               bigint not null references public.orders (id) on delete cascade,
  variant_id             bigint references public.product_variants (id) on delete set null,
  sku                    text not null,
  product_slug           text not null,
  name_en                text not null,
  name_ar                text not null,
  color_name_en          text not null,
  color_name_ar          text not null,
  size_code              text not null,
  size_name_en           text not null,
  size_name_ar           text not null,
  image_url              text,
  unit_price             numeric(10, 2) not null check (unit_price >= 0),
  unit_compare_at_price  numeric(10, 2),
  quantity               int not null check (quantity between 1 and 99),
  line_total             numeric(10, 2) not null check (line_total >= 0)
);

create index order_items_order_id_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Customers read their orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Customers read their order lines"
  on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

-- Only place_order() writes orders.
revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

-- ---------- place_order(notes) ----------
-- Errors (message): not_authenticated, no_address, invalid_area, empty_bag, over_stock
create or replace function public.place_order(notes text default null)
returns text
language plpgsql
volatile
-- security definer: writes orders / order_items and the stock, which customers can't.
-- It only reads and changes the caller's own bag and addresses (user_id = auth.uid()).
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid        uuid := auth.uid();
  addr       record;
  win        record;
  v_pieces   int;
  v_subtotal numeric(10, 2);
  v_items    numeric(10, 2);
  v_all_free boolean;
  v_shipping numeric(10, 2);
  v_order_id bigint;
  v_number   text;
  v_notes    text := nullif(btrim(coalesce(place_order.notes, '')), '');
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if v_notes is not null and char_length(v_notes) > 300 then
    v_notes := left(v_notes, 300);
  end if;

  -- 1. Her default address and its area (must be one we deliver to now).
  select a.id, a.recipient_name, a.phone, a.street, a.building, a.floor, a.apartment, a.landmark,
         ar.id as area_id, ar.name_en as area_en, ar.name_ar as area_ar, ar.shipping_fee,
         ar.is_active and g.is_active as deliverable,
         g.code as gov_code, g.name_en as gov_en, g.name_ar as gov_ar
    into addr
  from public.addresses a
  left join public.areas ar on ar.id = a.area_id
  left join public.governorates g on g.id = ar.governorate_id
  where a.user_id = uid and a.is_default;

  if addr.id is null then
    raise exception 'no_address' using errcode = 'P0002';
  end if;
  if addr.area_id is null or not addr.deliverable then
    raise exception 'invalid_area' using errcode = '22023';
  end if;

  -- 2. Lock her available pieces' variants so two orders can't sell the same stock.
  perform 1
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  where ci.user_id = uid and p.is_active and pv.is_active
  for update of pv;

  if exists (
    select 1
    from public.cart_items ci
    join public.product_variants pv on pv.id = ci.variant_id
    join public.products p on p.id = pv.product_id
    where ci.user_id = uid and p.is_active and pv.is_active and pv.stock > 0
      and ci.quantity > pv.stock
  ) then
    raise exception 'over_stock' using errcode = 'P0001';
  end if;

  -- 3. Totals, from today's prices (only pieces that are available count).
  select coalesce(sum(ci.quantity), 0),
         coalesce(sum(coalesce(pv.compare_at_price, pv.price) * ci.quantity), 0),
         coalesce(sum(pv.price * ci.quantity), 0),
         coalesce(bool_and(p.free_shipping), false)
    into v_pieces, v_subtotal, v_items, v_all_free
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  where ci.user_id = uid and p.is_active and pv.is_active and pv.stock > 0;

  if v_pieces = 0 then
    raise exception 'empty_bag' using errcode = 'P0002';
  end if;

  v_shipping := case when v_all_free then 0 else addr.shipping_fee end;

  select * into win from public.delivery_window(addr.gov_code);

  -- 4. The order, with a copy of the address.
  insert into public.orders (
    user_id, address_id, recipient_name, phone,
    governorate_code, governorate_name_en, governorate_name_ar,
    area_id, area_name_en, area_name_ar,
    street, building, floor, apartment, landmark, notes,
    pieces, subtotal, savings, items_total, shipping_fee, free_shipping, total,
    arrives_from, arrives_to
  ) values (
    uid, addr.id, addr.recipient_name, addr.phone,
    addr.gov_code, addr.gov_en, addr.gov_ar,
    addr.area_id, addr.area_en, addr.area_ar,
    addr.street, addr.building, addr.floor, addr.apartment, addr.landmark, v_notes,
    v_pieces, v_subtotal, v_subtotal - v_items, v_items, v_shipping, v_all_free, v_items + v_shipping,
    win.arrives_from, win.arrives_to
  )
  returning id, number into v_order_id, v_number;

  insert into public.order_items (
    order_id, variant_id, sku, product_slug, name_en, name_ar,
    color_name_en, color_name_ar, size_code, size_name_en, size_name_ar, image_url,
    unit_price, unit_compare_at_price, quantity, line_total
  )
  select v_order_id, pv.id, pv.sku, p.slug, p.name_en, p.name_ar,
         c.name_en, c.name_ar, s.code, s.name_en, s.name_ar, img.url,
         pv.price, pv.compare_at_price, ci.quantity, pv.price * ci.quantity
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  join public.colors c on c.id = pv.color_id
  join public.sizes s on s.id = pv.size_id
  left join lateral (
    select pi.url
    from public.product_images pi
    where pi.product_id = p.id
    order by (pi.color_id = pv.color_id) desc nulls last, pi.sort_order, pi.id
    limit 1
  ) img on true
  where ci.user_id = uid and p.is_active and pv.is_active and pv.stock > 0
  order by ci.created_at, ci.id;

  -- 5. Stock down, and the ordered pieces leave her bag (unavailable ones stay, so she sees them).
  update public.product_variants pv
     set stock = pv.stock - oi.quantity
  from public.order_items oi
  where oi.order_id = v_order_id and pv.id = oi.variant_id;

  delete from public.cart_items ci
  using public.order_items oi
  where oi.order_id = v_order_id and ci.user_id = uid and ci.variant_id = oi.variant_id;

  return v_number;
end;
$$;

revoke all on function public.place_order(text) from public, anon;
grant execute on function public.place_order(text) to authenticated;

commit;
