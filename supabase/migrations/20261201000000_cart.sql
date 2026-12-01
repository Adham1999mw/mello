-- =====================================================================
-- Shopping bag (cart) for signed-in customers
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261125000000_catalog.sql and 20261127000000_customers.sql.
--
-- How it works
--   1. One row per customer per variant (color × size), found by its SKU.
--      Adding the same SKU again adds to the quantity of the same row.
--   2. The quantity never goes above the variant's stock (and at most 99).
--   3. Prices are NOT stored here: the bag always reads the current price
--      from product_variants, so sales and price changes show at once.
--   4. Customers can read and delete their own rows. Adding and changing the
--      quantity only go through add_to_cart(), which checks the stock.
--
--   add_to_cart(variant_sku, qty)  add a variant to the signed-in customer's bag
--   cart_count()                    number of pieces in the bag (for the header badge)
--
-- Used by the API routes in src/pages/api/cart/.
-- =====================================================================

begin;

-- ---------- cart_items ----------
create table public.cart_items (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  variant_id  bigint not null references public.product_variants (id) on delete cascade,
  quantity    int not null check (quantity between 1 and 99),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, variant_id)
);

create index cart_items_variant_id_idx on public.cart_items (variant_id);

create trigger cart_items_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

alter table public.cart_items enable row level security;

create policy "Customers read their bag"
  on public.cart_items for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Customers remove from their bag"
  on public.cart_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- No insert/update for customers: add_to_cart() does that and checks the stock.
revoke all on public.cart_items from anon, authenticated;
grant select, delete on public.cart_items to authenticated;

-- ---------- add_to_cart(variant_sku, qty) ----------
-- Adds qty pieces of the variant with this SKU to the signed-in customer's bag.
-- The bag's quantity is capped at the stock (and 99). Returns one row:
--   variant_id, sku, quantity   the bag row after adding
--   added                       pieces actually added (less than qty when capped)
--   limited                     true when the stock cap cut the quantity
--   stock                       the variant's stock
--   cart_count                  all pieces in the bag after adding
-- Errors (message): not_authenticated, invalid_quantity, variant_not_found, out_of_stock
create or replace function public.add_to_cart(variant_sku text, qty int default 1)
returns table (
  variant_id  bigint,
  sku         text,
  quantity    int,
  added       int,
  limited     boolean,
  stock       int,
  cart_count  int
)
language plpgsql
volatile
-- security definer: customers can't insert/update cart_items directly.
-- It only ever writes the caller's own row (user_id = auth.uid()).
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid       uuid := auth.uid();
  v_id      bigint;
  v_sku     text;
  v_stock   int;
  cap       int;
  prev_qty  int;
  new_qty   int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if add_to_cart.qty is null or add_to_cart.qty < 1 or add_to_cart.qty > 99 then
    raise exception 'invalid_quantity' using errcode = '22023';
  end if;

  select pv.id, pv.sku, pv.stock
    into v_id, v_sku, v_stock
  from public.product_variants pv
  join public.products p on p.id = pv.product_id
  where pv.sku = add_to_cart.variant_sku
    and pv.is_active
    and p.is_active;

  if v_id is null then
    raise exception 'variant_not_found' using errcode = 'P0002';
  end if;

  if v_stock <= 0 then
    raise exception 'out_of_stock' using errcode = 'P0001';
  end if;

  cap := least(v_stock, 99);

  select ci.quantity into prev_qty
  from public.cart_items ci
  where ci.user_id = uid and ci.variant_id = v_id;
  prev_qty := coalesce(prev_qty, 0);

  -- Add to what is in the row at write time (safe when two adds run at once).
  insert into public.cart_items as ci (user_id, variant_id, quantity)
  values (uid, v_id, least(add_to_cart.qty, cap))
  on conflict on constraint cart_items_user_id_variant_id_key do update
    set quantity = least(ci.quantity + excluded.quantity, cap)
  returning ci.quantity into new_qty;

  return query
  select v_id,
         v_sku,
         new_qty,
         greatest(new_qty - prev_qty, 0),
         (prev_qty + add_to_cart.qty) > cap,
         v_stock,
         (select coalesce(sum(c.quantity), 0)::int
          from public.cart_items c
          where c.user_id = uid);
end;
$$;

revoke all on function public.add_to_cart(text, int) from public, anon;
grant execute on function public.add_to_cart(text, int) to authenticated;

-- ---------- cart_count() ----------
-- Pieces in the signed-in customer's bag (sum of quantities). 0 when signed out.
create or replace function public.cart_count()
returns int
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(ci.quantity), 0)::int
  from public.cart_items ci
  where ci.user_id = (select auth.uid());
$$;

revoke all on function public.cart_count() from public;
grant execute on function public.cart_count() to anon, authenticated;

commit;
