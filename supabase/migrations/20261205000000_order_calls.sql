-- =====================================================================
-- Order calls: what happened when the store called the customer
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261204000000_admin_orders.sql.
--
-- Cash orders are confirmed by a phone call. Every call is kept (order_calls), and the order
-- carries the last result (orders.call_status), so the dashboard can list "No answer" orders
-- to try again, and the customer's order page can later say "We called you".
--
--   call_status   not_called | confirmed | no_answer | call_later | wrong_number | customer_cancelled
--
--   admin_log_order_call(order_id, outcome, note)   admins only. Saves the call, updates the
--     order's call_status, last_called_at and call_attempts, and:
--       confirmed           a New order becomes Confirmed
--       customer_cancelled  the order is cancelled (pieces back in stock)
--     Not allowed on delivered or cancelled orders.
-- =====================================================================

begin;

alter table public.orders
  add column if not exists call_status text not null default 'not_called'
    check (call_status in ('not_called', 'confirmed', 'no_answer', 'call_later', 'wrong_number', 'customer_cancelled')),
  add column if not exists call_attempts int not null default 0 check (call_attempts >= 0),
  add column if not exists last_called_at timestamptz;

create index if not exists orders_call_status_idx on public.orders (call_status, created_at desc);

create table public.order_calls (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references public.orders (id) on delete cascade,
  outcome     text not null
                check (outcome in ('confirmed', 'no_answer', 'call_later', 'wrong_number', 'customer_cancelled')),
  -- For the team only (not shown to the customer).
  note        text check (char_length(note) <= 300),
  called_by   uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create index order_calls_order_id_idx on public.order_calls (order_id, created_at desc);

alter table public.order_calls enable row level security;

create policy "Admins read order calls"
  on public.order_calls for select to authenticated
  using ((select public.is_admin()));

-- Only admin_log_order_call() writes calls.
revoke all on public.order_calls from anon, authenticated;
grant select on public.order_calls to authenticated;

-- ---------- admin_log_order_call(order_id, outcome, note) ----------
-- Returns the order's status after the call.
-- Errors (message): not_admin, not_found, invalid_outcome, invalid_status
create or replace function public.admin_log_order_call(order_id bigint, outcome text, note text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_status text;
  v_note text := nullif(btrim(coalesce(admin_log_order_call.note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  if admin_log_order_call.outcome not in ('confirmed', 'no_answer', 'call_later', 'wrong_number', 'customer_cancelled') then
    raise exception 'invalid_outcome' using errcode = '22023';
  end if;

  select o.status into current_status
  from public.orders o
  where o.id = admin_log_order_call.order_id
  for update;

  if current_status is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if current_status in ('delivered', 'cancelled') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  insert into public.order_calls (order_id, outcome, note)
  values (admin_log_order_call.order_id, admin_log_order_call.outcome, left(v_note, 300));

  update public.orders o
     set call_status    = admin_log_order_call.outcome,
         call_attempts  = o.call_attempts + 1,
         last_called_at = now()
   where o.id = admin_log_order_call.order_id;

  if admin_log_order_call.outcome = 'confirmed' and current_status = 'placed' then
    perform public.admin_set_order_status(admin_log_order_call.order_id, 'confirmed');
    return 'confirmed';
  end if;

  if admin_log_order_call.outcome = 'customer_cancelled' then
    perform public.admin_set_order_status(admin_log_order_call.order_id, 'cancelled');
    return 'cancelled';
  end if;

  return current_status;
end;
$$;

revoke all on function public.admin_log_order_call(bigint, text, text) from public, anon;
grant execute on function public.admin_log_order_call(bigint, text, text) to authenticated;

commit;
