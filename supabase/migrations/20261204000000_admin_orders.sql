-- =====================================================================
-- Orders in the dashboard: status changes and counts
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261203000000_orders.sql.
--
--   admin_set_order_status(order_id, new_status)   move an order on, admins only:
--       placed     → confirmed | cancelled
--       confirmed  → shipped   | cancelled
--       shipped    → delivered | cancelled
--       delivered and cancelled are final.
--     The time of each step is kept (confirmed_at, shipped_at, ...). Cancelling puts the
--     pieces back in stock.
--   admin_order_counts()   how many orders are in each status (the dashboard's tabs)
--
-- Admins already read every order (RLS in 20261203000000_orders.sql).
-- =====================================================================

begin;

alter table public.orders
  add column if not exists confirmed_at  timestamptz,
  add column if not exists shipped_at    timestamptz,
  add column if not exists delivered_at  timestamptz,
  add column if not exists cancelled_at  timestamptz;

create index if not exists orders_status_idx on public.orders (status, created_at desc);

-- ---------- admin_set_order_status(order_id, new_status) ----------
-- Errors (message): not_admin, not_found, invalid_status
create or replace function public.admin_set_order_status(order_id bigint, new_status text)
returns text
language plpgsql
volatile
-- security definer: orders and the stock have no update rights for anyone; this checks is_admin().
security definer
set search_path = ''
as $$
declare
  current_status text;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  select o.status into current_status
  from public.orders o
  where o.id = admin_set_order_status.order_id
  for update;

  if current_status is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if not (
    (current_status = 'placed'    and new_status in ('confirmed', 'cancelled')) or
    (current_status = 'confirmed' and new_status in ('shipped', 'cancelled')) or
    (current_status = 'shipped'   and new_status in ('delivered', 'cancelled'))
  ) then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  update public.orders o
     set status       = new_status,
         confirmed_at = case when new_status = 'confirmed' then now() else o.confirmed_at end,
         shipped_at   = case when new_status = 'shipped'   then now() else o.shipped_at end,
         delivered_at = case when new_status = 'delivered' then now() else o.delivered_at end,
         cancelled_at = case when new_status = 'cancelled' then now() else o.cancelled_at end
   where o.id = admin_set_order_status.order_id;

  -- Cancelled: the pieces go back in stock.
  if new_status = 'cancelled' then
    update public.product_variants pv
       set stock = pv.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = admin_set_order_status.order_id and pv.id = oi.variant_id;
  end if;

  return new_status;
end;
$$;

revoke all on function public.admin_set_order_status(bigint, text) from public, anon;
grant execute on function public.admin_set_order_status(bigint, text) to authenticated;

-- ---------- admin_order_counts() ----------
create or replace function public.admin_order_counts()
returns table (status text, total int)
language sql
stable
security definer
set search_path = ''
as $$
  select o.status, count(*)::int
  from public.orders o
  where public.is_admin()
  group by o.status;
$$;

revoke all on function public.admin_order_counts() from public, anon;
grant execute on function public.admin_order_counts() to authenticated;

commit;
