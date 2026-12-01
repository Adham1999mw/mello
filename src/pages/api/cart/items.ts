import type { NextApiRequest, NextApiResponse } from "next";
import {
  noStore,
  readQty,
  readSku,
  sendDbError,
  sendError,
  sendMethodNotAllowed,
} from "@/lib/cart/server";
import type { AddToCartResult, RemoveFromCartResult, SetCartQtyResult } from "@/lib/cart/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Pieces in the signed-in customer's bag. A piece is a variant (color × size), sent by its SKU.
 * The stock checks run in the database (supabase/migrations/20261201*_cart*.sql), so they
 * can't be skipped. Every answer has `cartCount`: all pieces in the bag now (header badge).
 * Prices, totals and the delivery fee come only from GET /api/cart/: the page loads it again
 * after every change.
 *
 * POST   { sku, qty? }   add qty (default 1, 1–99). Adding the same SKU again adds to it.
 *   200: { item: { variantId, sku, quantity, added, limited, stock }, cartCount }
 *          quantity = pieces of this SKU now in the bag (capped at the stock)
 *          added    = pieces actually added (less than qty when `limited`)
 *   404 variant_not_found   409 out_of_stock
 *
 * PATCH  { sku, qty }    set the quantity (0–99) of a piece already in the bag. 0 removes it.
 *   200: { item: { sku, quantity, limited, stock }, cartCount }   capped at the stock
 *   404 not_in_cart   409 out_of_stock
 *
 * DELETE { sku }  (or ?sku=)   take the piece out. Removing one that isn't there is fine.
 *   200: { cartCount }
 *
 * Every method: 400 invalid_sku | invalid_quantity, 401 not_authenticated.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case "POST":
      return add(req, res);
    case "PATCH":
      return setQty(req, res);
    case "DELETE":
      return remove(req, res);
    default:
      return sendMethodNotAllowed(res, ["POST", "PATCH", "DELETE"]);
  }
}

async function add(req: NextApiRequest, res: NextApiResponse<AddToCartResult>) {
  const sku = readSku(req);
  if (!sku) return sendError(res, "invalid_sku");
  const qty = readQty(req, { min: 1, fallback: 1 });
  if (qty === null) return sendError(res, "invalid_quantity");

  const supabase = createClient({ req, res });
  const { data, error } = await supabase.rpc("add_to_cart", { variant_sku: sku, qty });
  if (error) return sendDbError(res, "add_to_cart", error);

  const row = data?.[0];
  if (!row) return sendError(res, "server_error");

  noStore(res);
  return res.status(200).json({
    item: {
      variantId: row.variant_id,
      sku: row.sku,
      quantity: row.quantity,
      added: row.added,
      limited: row.limited,
      stock: row.stock,
    },
    cartCount: row.cart_count,
  });
}

async function setQty(req: NextApiRequest, res: NextApiResponse<SetCartQtyResult>) {
  const sku = readSku(req);
  if (!sku) return sendError(res, "invalid_sku");
  const qty = readQty(req, { min: 0 });
  if (qty === null) return sendError(res, "invalid_quantity");

  const supabase = createClient({ req, res });
  const { data, error } = await supabase.rpc("set_cart_qty", { variant_sku: sku, qty });
  if (error) return sendDbError(res, "set_cart_qty", error);

  const row = data?.[0];
  if (!row) return sendError(res, "server_error");

  noStore(res);
  return res.status(200).json({
    item: { sku: row.sku, quantity: row.quantity, limited: row.limited, stock: row.stock },
    cartCount: row.cart_count,
  });
}

async function remove(req: NextApiRequest, res: NextApiResponse<RemoveFromCartResult>) {
  // DELETE bodies are optional in HTTP, so the SKU may also come in the query string.
  const sku = readSku(req) ?? readSku({ body: { sku: req.query.sku } });
  if (!sku) return sendError(res, "invalid_sku");

  const supabase = createClient({ req, res });
  const { data, error } = await supabase.rpc("remove_from_cart", { variant_sku: sku });
  if (error) return sendDbError(res, "remove_from_cart", error);


  noStore(res);
  return res.status(200).json({ cartCount: data ?? 0 });
}
