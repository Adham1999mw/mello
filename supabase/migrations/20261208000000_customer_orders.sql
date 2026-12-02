-- =====================================================================
-- Her orders: cancelling an order herself
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261207000000_promo_codes.sql.
--
-- She can already read her own orders (RLS in 20261203000000_orders.sql), with the time of
-- each step (confirmed_at, shipped_at, delivered_at, cancelled_at from 20261204000000_admin_orders.sql).
-- This adds:
--   orders.cancelled_by    'customer' (she cancelled: on the site, or by phone) | 'store' | null
--   cancel_my_order(order_number)   she cancels her own order, only while it is still 'placed'
--     (before the store confirms it). In one transaction: the order becomes 'cancelled', the
--     pieces go back in stock, and the promo code use is given back (orders_release_promo trigger).
--     Errors (message): not_authenticated, not_found, not_cancellable
-- Orders cancelled before this file get cancelled_by from the last call ('customer_cancelled').
-- =====================================================================

begin;

alter table public.orders
  add column if not exists cancelled_by text check (cancelled_by in ('customer', 'store'));

-- Orders cancelled before this column existed.
update public.orders o
   set cancelled_by = case when o.call_status = 'customer_cancelled' then 'customer' else 'store' end
 where o.status = 'cancelled' and o.cancelled_by is null;

-- Every cancel fills cancelled_by: the store's dashboard (admin_set_order_status) doesn't know
-- about the column, so a cancel without one counts as the store's, unless the last call says
-- she asked for it.
create or replace function public.set_cancelled_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' and new.cancelled_by is null then
    new.cancelled_by := case when new.call_status = 'customer_cancelled' then 'customer' else 'store' end;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_set_cancelled_by on public.orders;
create trigger orders_set_cancelled_by
  before update of status on public.orders
  for each row execute function public.set_cancelled_by();

-- ---------- cancel_my_order(order_number) ----------
create or replace function public.cancel_my_order(order_number text)
returns text
language plpgsql
volatile
-- security definer: orders and the stock have no update rights for customers. It only touches
-- an order whose user_id is the caller's.
security definer
set search_path = ''
as $$
declare
  uid       uuid := auth.uid();
  v_id      bigint;
  v_status  text;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select o.id, o.status into v_id, v_status
  from public.orders o
  where o.number = cancel_my_order.order_number and o.user_id = uid
  for update;

  if v_id is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- Once the store confirmed it, the pieces may already be packed: she calls us instead.
  if v_status <> 'placed' then
    raise exception 'not_cancellable' using errcode = '22023';
  end if;

  update public.orders o
     set status       = 'cancelled',
         cancelled_at = now(),
         cancelled_by = 'customer'
   where o.id = v_id;

  -- The pieces go back in stock.
  update public.product_variants pv
     set stock = pv.stock + oi.quantity
  from public.order_items oi
  where oi.order_id = v_id and pv.id = oi.variant_id;

  return 'cancelled';
end;
$$;

revoke all on function public.cancel_my_order(text) from public, anon;
grant execute on function public.cancel_my_order(text) to authenticated;

-- Her order list: newest first, by user.
create index if not exists orders_user_status_idx on public.orders (user_id, status, created_at desc);

commit;
