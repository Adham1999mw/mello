// Server code for the orders API routes (src/pages/api/orders/).
import type { NextApiResponse } from "next";
import { productImageUrl } from "@/lib/catalog/products";
import type { Database } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import type { Order, OrderErrorCode, OrderListItem, OrderTimeline } from "./types";

type Supabase = ReturnType<typeof createClient>;
type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type ItemRow = Database["public"]["Tables"]["order_items"]["Row"];

const STATUS: Record<OrderErrorCode, number> = {
  method_not_allowed: 405,
  not_authenticated: 401,
  no_address: 409,
  invalid_area: 409,
  empty_bag: 409,
  over_stock: 409,
  promo_invalid: 409,
  invalid_notes: 400,
  not_found: 404,
  not_cancellable: 409,
  server_error: 500,
};

export function sendOrderError(res: NextApiResponse, code: OrderErrorCode) {
  res.setHeader("Cache-Control", "private, no-store");
  res.status(STATUS[code]).json({ error: code });
}

/** The messages place_order() and cancel_my_order() raise (supabase/migrations/). */
const DB_ERRORS = new Set<OrderErrorCode>([
  "not_authenticated",
  "no_address",
  "invalid_area",
  "empty_bag",
  "over_stock",
  "promo_invalid",
  "not_found",
  "not_cancellable",
]);

export function sendOrderDbError(res: NextApiResponse, fn: string, error: { message?: string; code?: string }) {
  const msg = error.message as OrderErrorCode | undefined;
  const code: OrderErrorCode =
    msg && DB_ERRORS.has(msg)
      ? msg
      : error.code === "PGRST301" || error.code === "42501"
        ? "not_authenticated"
        : "server_error";
  if (code === "server_error") console.error(`${fn} failed`, error.code, error.message);
  sendOrderError(res, code);
}

const num = (value: unknown) => Number(value);

function toTimeline(row: Pick<OrderRow, "created_at" | "confirmed_at" | "shipped_at" | "delivered_at" | "cancelled_at">): OrderTimeline {
  return {
    placedAt: row.created_at,
    confirmedAt: row.confirmed_at ?? null,
    shippedAt: row.shipped_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    cancelledAt: row.cancelled_at ?? null,
  };
}

/** Who cancelled (orders.cancelled_by, 20261208000000_customer_orders.sql) and whether she still can. */
function cancelFields(row: Pick<OrderRow, "status" | "cancelled_by">) {
  return {
    cancelledBy: row.status === "cancelled" ? (row.cancelled_by ?? "store") : null,
    // The same rule as cancel_my_order(): only before the store confirms it.
    canCancel: row.status === "placed",
  };
}

export function toOrder(row: OrderRow, items: ItemRow[]): Order {
  return {
    number: row.number,
    status: row.status,
    timeline: toTimeline(row),
    ...cancelFields(row),
    call: { status: row.call_status ?? "not_called", attempts: row.call_attempts ?? 0, lastAt: row.last_called_at ?? null },
    paymentMethod: row.payment_method,
    recipientName: row.recipient_name,
    phone: row.phone,
    governorate: { code: row.governorate_code, name: { ar: row.governorate_name_ar, en: row.governorate_name_en } },
    area: { name: { ar: row.area_name_ar, en: row.area_name_en } },
    street: row.street,
    building: row.building,
    floor: row.floor,
    apartment: row.apartment,
    landmark: row.landmark,
    notes: row.notes,
    pieces: row.pieces,
    subtotal: num(row.subtotal),
    savings: num(row.savings),
    itemsTotal: num(row.items_total),
    shipping: num(row.shipping_fee),
    freeShipping: row.free_shipping,
    promoCode: row.promo_code ?? null,
    discount: num(row.discount ?? 0),
    total: num(row.total),
    arrives: row.arrives_from && row.arrives_to ? { from: row.arrives_from, to: row.arrives_to } : null,
    placedAt: row.created_at,
    lines: items.map((item) => ({
      sku: item.sku,
      productSlug: item.product_slug,
      name: { ar: item.name_ar, en: item.name_en },
      color: { ar: item.color_name_ar, en: item.color_name_en },
      size: { code: item.size_code, ar: item.size_name_ar, en: item.size_name_en },
      imageUrl: productImageUrl(item.image_url),
      unitPrice: num(item.unit_price),
      unitCompareAtPrice: item.unit_compare_at_price == null ? null : num(item.unit_compare_at_price),
      quantity: item.quantity,
      lineTotal: num(item.line_total),
    })),
  };
}

type Loaded = { order: Order | null; error: null } | { order: null; error: { message?: string; code?: string } };

/** Her order with this number (RLS: only her own; admins see all), or null. */
export async function loadOrder(supabase: Supabase, number: string): Promise<Loaded> {
  const order = await supabase.from("orders").select("*").eq("number", number).maybeSingle();
  if (order.error) return { order: null, error: order.error };
  if (!order.data) return { order: null, error: null };
  const items = await supabase.from("order_items").select("*").eq("order_id", order.data.id).order("id");
  if (items.error) return { order: null, error: items.error };
  return { order: toOrder(order.data, items.data ?? []), error: null };
}

/** How many orders "My orders" lists (newest first). */
export const ORDER_LIST_LIMIT = 50;
const PREVIEWS = 3;

type ListLoaded = { orders: OrderListItem[]; error: null } | { orders: null; error: { message?: string; code?: string } };

/** Her orders, newest first (RLS: only her own), with the first pieces' photos. */
export async function listMyOrders(supabase: Supabase, userId: string): Promise<ListLoaded> {
  const { data, error } = await supabase
    .from("orders")
    .select(
      "number, status, pieces, total, arrives_from, arrives_to, created_at, confirmed_at, shipped_at, delivered_at, cancelled_at, cancelled_by, order_items(id, name_en, name_ar, image_url)",
    )
    // Admins can read every order: the list is always her own.
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { referencedTable: "order_items", ascending: true })
    .limit(PREVIEWS, { referencedTable: "order_items" })
    .limit(ORDER_LIST_LIMIT);
  if (error) return { orders: null, error };
  return {
    orders: (data ?? []).map((row) => ({
      number: row.number,
      status: row.status,
      timeline: toTimeline(row),
      ...cancelFields(row),
      pieces: row.pieces,
      total: num(row.total),
      arrives: row.arrives_from && row.arrives_to ? { from: row.arrives_from, to: row.arrives_to } : null,
      previews: (row.order_items ?? []).map((item) => ({
        name: { ar: item.name_ar, en: item.name_en },
        imageUrl: productImageUrl(item.image_url),
      })),
    })),
    error: null,
  };
}
