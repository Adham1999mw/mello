-- =====================================================================
-- Promo codes
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261206000000_admin_carts.sql.
--
-- A code takes money off the pieces (not the delivery):
--   percent   value% off (1–100), optionally capped at max_discount EGP
--   amount    value EGP off (never more than the pieces cost)
-- Limits: max_uses (all customers together; null = no limit), per_customer (uses per customer),
-- min_order (pieces total needed), starts_at / ends_at, is_active.
--
-- Her code is kept on the server (cart_promos) and the discount is worked out ONLY here, by
-- promo_quote(), which both the bag (my_promo → GET /api/cart/) and place_order() use, so the
-- bag and the order always agree. A use is counted when an order is placed with the code, and
-- given back if that order is cancelled.
--
--   apply_promo(code)   check a code and keep it on her bag
--   remove_promo()      take it off
--   my_promo()          her code and its discount for the bag now (or nothing)
--   place_order(notes)  re-made: takes the discount off and records the use
-- =====================================================================

begin;

-- ---------- promo_codes ----------
create table public.promo_codes (
  id            bigint generated always as identity primary key,
  code          text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),
  kind          text not null check (kind in ('percent', 'amount')),
  value         numeric(10, 2) not null check (value > 0),
  max_discount  numeric(10, 2) check (max_discount > 0),
  min_order     numeric(10, 2) check (min_order >= 0),
  max_uses      int check (max_uses > 0),
  per_customer  int not null default 1 check (per_customer > 0),
  starts_at     timestamptz,
  ends_at       timestamptz,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create trigger promo_codes_updated_at
  before update on public.promo_codes
  for each row execute function public.set_updated_at();

alter table public.promo_codes enable row level security;

-- Customers never read the list (they could guess codes); they go through apply_promo().
create policy "Admins manage promo codes"
  on public.promo_codes for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke all on public.promo_codes from anon, authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;

-- ---------- the code on her bag ----------
create table public.cart_promos (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  promo_id    bigint not null references public.promo_codes (id) on delete cascade,
  applied_at  timestamptz not null default now()
);

alter table public.cart_promos enable row level security;
revoke all on public.cart_promos from anon, authenticated;

-- ---------- uses ----------
create table public.promo_redemptions (
  id          bigint generated always as identity primary key,
  promo_id    bigint not null references public.promo_codes (id) on delete restrict,
  order_id    bigint not null unique references public.orders (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  discount    numeric(10, 2) not null check (discount >= 0),
  created_at  timestamptz not null default now()
);

create index promo_redemptions_promo_idx on public.promo_redemptions (promo_id, user_id);

alter table public.promo_redemptions enable row level security;

create policy "Admins read promo uses"
  on public.promo_redemptions for select to authenticated
  using ((select public.is_admin()));

revoke all on public.promo_redemptions from anon, authenticated;
grant select on public.promo_redemptions to authenticated;

-- ---------- orders: the code and its discount ----------
alter table public.orders
  add column if not exists promo_code text,
  add column if not exists discount numeric(10, 2) not null default 0 check (discount >= 0);

-- A cancelled order gives its use of the code back.
create or replace function public.release_promo_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    delete from public.promo_redemptions r where r.order_id = new.id;
  end if;
  return new;
end;
$$;

create trigger orders_release_promo
  after update of status on public.orders
  for each row execute function public.release_promo_on_cancel();

-- ---------- promo_quote(uid) ----------
-- The one place the discount is worked out. For this customer's bag now:
--   promo_id, code, kind, value, min_order, items_total, discount,
--   reason: null when it applies, else
--     inactive | not_started | expired | used_up | already_used | min_order | empty_bag
-- No row when she has no code on her bag. Internal (not callable by customers).
create or replace function public.promo_quote(uid uuid)
returns table (
  promo_id     bigint,
  code         text,
  kind         text,
  value        numeric,
  min_order    numeric,
  items_total  numeric,
  discount     numeric,
  reason       text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  pc     public.promo_codes%rowtype;
  items  numeric(10, 2);
  uses   int;
  mine   int;
  why    text;
  v_off    numeric(10, 2) := 0;
begin
  select p.* into pc
  from public.cart_promos cp
  join public.promo_codes p on p.id = cp.promo_id
  where cp.user_id = promo_quote.uid;

  if pc.id is null then
    return;
  end if;

  -- The pieces, as the bag and place_order() count them (available pieces, capped at the stock).
  select coalesce(sum(pv.price * least(ci.quantity, pv.stock)), 0) into items
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  join public.products p on p.id = pv.product_id
  where ci.user_id = promo_quote.uid and p.is_active and pv.is_active and pv.stock > 0;

  select count(*) into uses from public.promo_redemptions r where r.promo_id = pc.id;
  select count(*) into mine from public.promo_redemptions r where r.promo_id = pc.id and r.user_id = promo_quote.uid;

  why := case
    when not pc.is_active then 'inactive'
    when pc.starts_at is not null and now() < pc.starts_at then 'not_started'
    when pc.ends_at is not null and now() >= pc.ends_at then 'expired'
    when pc.max_uses is not null and uses >= pc.max_uses then 'used_up'
    when mine >= pc.per_customer then 'already_used'
    when items <= 0 then 'empty_bag'
    when pc.min_order is not null and items < pc.min_order then 'min_order'
  end;

  if why is null then
    if pc.kind = 'percent' then
      v_off := round(items * pc.value / 100, 2);
      if pc.max_discount is not null then v_off := least(v_off, pc.max_discount); end if;
    else
      v_off := pc.value;
    end if;
    v_off := least(v_off, items);
  end if;

  return query select pc.id, pc.code, pc.kind, pc.value, pc.min_order, items, v_off, why;
end;
$$;

revoke all on function public.promo_quote(uuid) from public, anon, authenticated;

-- ---------- my_promo() ----------
create or replace function public.my_promo()
returns table (
  promo_id bigint, code text, kind text, value numeric, min_order numeric,
  items_total numeric, discount numeric, reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.promo_quote((select auth.uid())) where (select auth.uid()) is not null;
$$;

revoke all on function public.my_promo() from public, anon;
grant execute on function public.my_promo() to authenticated;

-- ---------- apply_promo(code) ----------
-- Keeps a valid code on her bag (replacing another). A code that only misses the minimum order
-- is kept: the bag then says how much more to add.
-- Errors (message): not_authenticated, promo_not_found, promo_inactive, promo_not_started,
--                   promo_expired, promo_used_up, promo_already_used
create or replace function public.apply_promo(code text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid   uuid := auth.uid();
  pc    public.promo_codes%rowtype;
  uses  int;
  mine  int;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select p.* into pc from public.promo_codes p where p.code = upper(btrim(apply_promo.code));
  if pc.id is null then
    raise exception 'promo_not_found' using errcode = 'P0002';
  end if;
  if not pc.is_active then
    raise exception 'promo_inactive' using errcode = 'P0001';
  end if;
  if pc.starts_at is not null and now() < pc.starts_at then
    raise exception 'promo_not_started' using errcode = 'P0001';
  end if;
  if pc.ends_at is not null and now() >= pc.ends_at then
    raise exception 'promo_expired' using errcode = 'P0001';
  end if;

  select count(*) into uses from public.promo_redemptions r where r.promo_id = pc.id;
  if pc.max_uses is not null and uses >= pc.max_uses then
    raise exception 'promo_used_up' using errcode = 'P0001';
  end if;
  select count(*) into mine from public.promo_redemptions r where r.promo_id = pc.id and r.user_id = uid;
  if mine >= pc.per_customer then
    raise exception 'promo_already_used' using errcode = 'P0001';
  end if;

  insert into public.cart_promos (user_id, promo_id) values (uid, pc.id)
  on conflict (user_id) do update set promo_id = excluded.promo_id, applied_at = now();

  return pc.code;
end;
$$;

revoke all on function public.apply_promo(text) from public, anon;
grant execute on function public.apply_promo(text) to authenticated;

-- ---------- remove_promo() ----------
create or replace function public.remove_promo()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.cart_promos cp where cp.user_id = (select auth.uid());
$$;

revoke all on function public.remove_promo() from public, anon;
grant execute on function public.remove_promo() to authenticated;

-- ---------- place_order(notes): now with the promo code ----------
-- Same as 20261203000000_orders.sql, plus: her code's discount (promo_quote) comes off the
-- pieces, the use is recorded and the code leaves her bag. A code that no longer applies stops
-- the order (promo_invalid) so the total never changes behind her back.
-- Errors (message): not_authenticated, no_address, invalid_area, empty_bag, over_stock, promo_invalid
create or replace function public.place_order(notes text default null)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid        uuid := auth.uid();
  addr       record;
  win        record;
  quote      record;
  v_pieces   int;
  v_subtotal numeric(10, 2);
  v_items    numeric(10, 2);
  v_all_free boolean;
  v_shipping numeric(10, 2);
  v_discount numeric(10, 2) := 0;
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

  -- Her code: lock it so two orders can't both take its last use, then quote it.
  perform 1 from public.promo_codes pc
  join public.cart_promos cp on cp.promo_id = pc.id
  where cp.user_id = uid
  for update of pc;

  select * into quote from public.promo_quote(uid);
  if quote.promo_id is not null then
    if quote.reason is not null then
      raise exception 'promo_invalid' using errcode = 'P0001';
    end if;
    v_discount := quote.discount;
  end if;

  v_shipping := case when v_all_free then 0 else addr.shipping_fee end;

  select * into win from public.delivery_window(addr.gov_code);

  insert into public.orders (
    user_id, address_id, recipient_name, phone,
    governorate_code, governorate_name_en, governorate_name_ar,
    area_id, area_name_en, area_name_ar,
    street, building, floor, apartment, landmark, notes,
    pieces, subtotal, savings, items_total, shipping_fee, free_shipping,
    promo_code, discount, total,
    arrives_from, arrives_to
  ) values (
    uid, addr.id, addr.recipient_name, addr.phone,
    addr.gov_code, addr.gov_en, addr.gov_ar,
    addr.area_id, addr.area_en, addr.area_ar,
    addr.street, addr.building, addr.floor, addr.apartment, addr.landmark, v_notes,
    v_pieces, v_subtotal, v_subtotal - v_items, v_items, v_shipping, v_all_free,
    quote.code, v_discount, v_items - v_discount + v_shipping,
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

  if quote.promo_id is not null then
    insert into public.promo_redemptions (promo_id, order_id, user_id, discount)
    values (quote.promo_id, v_order_id, uid, v_discount);
    delete from public.cart_promos cp where cp.user_id = uid;
  end if;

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
