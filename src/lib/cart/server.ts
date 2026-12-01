// Server code (API routes). Not "server-only": that package throws in Pages Router API routes.
import type { NextApiResponse } from "next";
import { productImageUrl } from "@/lib/catalog/products";
import type { Database } from "@/lib/supabase/database.types";
import { MAX_QTY, summarize, withQuantity } from "./totals";
import type { Address } from "@/lib/address/types";
import type { Cart, CartDelivery, CartErrorCode, CartPromo } from "./types";

export { MAX_QTY };

const STATUS: Record<CartErrorCode, number> = {
  method_not_allowed: 405,
  invalid_sku: 400,
  invalid_quantity: 400,
  not_authenticated: 401,
  variant_not_found: 404,
  not_in_cart: 404,
  out_of_stock: 409,
  server_error: 500,
};

/** The bag is per customer: never let a CDN or the browser cache these answers. */
export function noStore(res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
}

export function sendError(res: NextApiResponse, code: CartErrorCode) {
  noStore(res);
  res.status(STATUS[code]).json({ error: code });
}

export function sendMethodNotAllowed(res: NextApiResponse, allow: string[]) {
  res.setHeader("Allow", allow.join(", "));
  sendError(res, "method_not_allowed");
}

/** The messages our cart functions raise (supabase/migrations/20261201*_cart*.sql). */
const DB_ERRORS = new Set<CartErrorCode>([
  "not_authenticated",
  "invalid_quantity",
  "variant_not_found",
  "not_in_cart",
  "out_of_stock",
]);

/** Maps a Supabase RPC error (its message is our code) to a cart error code. */
export function fromDbError(error: { message?: string; code?: string }): CartErrorCode {
  const msg = error.message as CartErrorCode | undefined;
  if (msg && DB_ERRORS.has(msg)) return msg;
  // An expired / missing session can also fail before our function runs.
  if (error.code === "PGRST301" || error.code === "42501") return "not_authenticated";
  return "server_error";
}

/** Sends the RPC error as a cart error, and logs the unexpected ones. */
export function sendDbError(res: NextApiResponse, fn: string, error: { message?: string; code?: string }) {
  const code = fromDbError(error);
  if (code === "server_error") console.error(`${fn} failed`, error.code, error.message);
  sendError(res, code);
}

// ---------- reading the request body ----------

type Body = { sku?: unknown; qty?: unknown };
const body = (req: { body?: unknown }) => (req.body ?? {}) as Body;

/** The SKU from the body, trimmed, or null when missing / too long. */
export function readSku(req: { body?: unknown }): string | null {
  const { sku } = body(req);
  const value = typeof sku === "string" ? sku.trim() : "";
  return value && value.length <= 64 ? value : null;
}

/** The whole-number qty from the body (min..99), `fallback` when left out, or null when invalid. */
export function readQty(req: { body?: unknown }, { min, fallback }: { min: number; fallback?: number }): number | null {
  const { qty } = body(req);
  if (qty === undefined) return fallback ?? null;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < min || qty > MAX_QTY) return null;
  return qty;
}

// ---------- the bag ----------

type CartRow = Database["public"]["Functions"]["get_cart"]["Returns"][number];

/**
 * Turns get_cart() rows into the bag the page shows, with the totals worked out (./totals.ts).
 * `address`: her default address (my_addresses(true)), for the delivery fee; `arrives`: when an
 * order to it arrives (delivery_window).
 */
export function buildCart(
  rows: CartRow[],
  address: Address | null = null,
  arrives: CartDelivery["arrives"] = null,
  promo: CartPromo | null = null,
): Cart {
  const lines = rows.map((row) => {
    const imageUrl = productImageUrl(row.image_url);
    return withQuantity(
      {
        sku: row.sku,
        quantity: row.quantity,
        maxQuantity: row.available ? Math.min(row.stock, MAX_QTY) : 0,
        stock: row.stock,
        available: row.available,
        productSlug: row.product_slug,
        name: { ar: row.name_ar, en: row.name_en },
        color: { slug: row.color_slug, ar: row.color_name_ar, en: row.color_name_en, hex: row.color_hex },
        size: { code: row.size_code, ar: row.size_name_ar, en: row.size_name_en },
        image: imageUrl ? { url: imageUrl, alt: { ar: row.image_alt_ar, en: row.image_alt_en } } : null,
        unitPrice: Number(row.price),
        unitCompareAtPrice: row.compare_at_price == null ? null : Number(row.compare_at_price),
        addedAt: row.added_at,
        freeShipping: row.free_shipping,
      },
      row.quantity,
    );
  });
  return summarize(lines, { address, arrives }, promo);
}
