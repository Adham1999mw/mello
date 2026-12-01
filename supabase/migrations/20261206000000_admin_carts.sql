-- =====================================================================
-- Bags in the dashboard: who has pieces in their bag, and which
-- =====================================================================
-- Run this in Supabase (SQL Editor → New query → paste → Run) AFTER
-- 20261205000000_order_calls.sql.
--
--   admin_carts(search, page_limit, page_offset)   admins only. One row per customer with
--     pieces in their bag, the most recently changed first:
--       her name, email, phone, default address (area, governorate), when she last changed
--       the bag, how many pieces, the bag's total (today's prices, available pieces only),
--       and the pieces themselves (product, color, size, quantity, price, stock, available).
--     `search` matches the name, email or phone. `total_count` is the number of bags found
--     (for the pages).
-- Read only: nothing in a customer's bag changes from the dashboard.
-- =====================================================================

begin;

create index if not exists cart_items_user_updated_idx on public.cart_items (user_id, updated_at desc);

create or replace function public.admin_carts(search text default null, page_limit int default 20, page_offset int default 0)
returns table (
  user_id          uuid,
  full_name        text,
  email            text,
  phone            text,
  area_name_en     text,
  area_name_ar     text,
  governorate_en   text,
  governorate_ar   text,
  pieces           int,
  items_total      numeric,
  last_changed_at  timestamptz,
  items            jsonb,
  total_count      int
)
language plpgsql
stable
-- security definer: reads every customer's bag, profile and email (auth.users); admins only.
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  q text := nullif(btrim(coalesce(admin_carts.search, '')), '');
  digits text := regexp_replace(coalesce(admin_carts.search, ''), '\D', '', 'g');
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  -- "+20 10 1234 5678" and "01012345678" find the same phone.
  digits := regexp_replace(digits, '^(0020|20)(?=1)', '');

  return query
  with bags as (
    select ci.user_id as uid,
           max(greatest(ci.updated_at, ci.created_at)) as last_changed,
           sum(ci.quantity) filter (where p.is_active and pv.is_active and pv.stock > 0)::int as live_pieces,
           coalesce(sum(pv.price * least(ci.quantity, pv.stock)) filter (where p.is_active and pv.is_active and pv.stock > 0), 0) as live_total,
           jsonb_agg(
             jsonb_build_object(
               'sku', pv.sku,
               'product_id', p.id,
               'product_slug', p.slug,
               'name_en', p.name_en,
               'name_ar', p.name_ar,
               'color_en', c.name_en,
               'color_ar', c.name_ar,
               'color_hex', c.hex,
               'size', s.code,
               'quantity', ci.quantity,
               'price', pv.price,
               'compare_at_price', pv.compare_at_price,
               'stock', pv.stock,
               'available', p.is_active and pv.is_active and pv.stock > 0,
               'image_url', img.url,
               'added_at', ci.created_at
             )
             order by ci.created_at desc, ci.id desc
           ) as lines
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
    group by ci.user_id
  ), found as (
    select b.*, pr.full_name as f_name, u.email::text as f_email, pr.phone as f_phone,
           ar.name_en as a_en, ar.name_ar as a_ar, g.name_en as g_en, g.name_ar as g_ar
    from bags b
    join auth.users u on u.id = b.uid
    left join public.profiles pr on pr.id = b.uid
    left join public.addresses a on a.user_id = b.uid and a.is_default
    left join public.areas ar on ar.id = a.area_id
    left join public.governorates g on g.id = ar.governorate_id
    where q is null
       or pr.full_name ilike '%' || q || '%'
       or u.email ilike '%' || q || '%'
       or (length(digits) >= 4 and (pr.phone like '%' || digits || '%' or a.phone like '%' || digits || '%'))
  )
  select f.uid, f.f_name, f.f_email, f.f_phone, f.a_en, f.a_ar, f.g_en, f.g_ar,
         coalesce(f.live_pieces, 0), f.live_total, f.last_changed, f.lines,
         (count(*) over ())::int
  from found f
  order by f.last_changed desc, f.uid
  limit greatest(least(admin_carts.page_limit, 100), 1)
  offset greatest(admin_carts.page_offset, 0);
end;
$$;

revoke all on function public.admin_carts(text, int, int) from public, anon;
grant execute on function public.admin_carts(text, int, int) to authenticated;

commit;
