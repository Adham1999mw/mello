import type { NextApiRequest, NextApiResponse } from "next";
import { listMyOrders, loadOrder, sendOrderDbError, sendOrderError } from "@/lib/orders/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/orders/  — her orders, newest first ("My orders").
 *   200 { orders: OrderListItem[] }   401 not_authenticated
 *
 * POST /api/orders/  { notes? }  — place an order from her bag (cash on delivery).
 *
 * The browser sends only the courier notes. The database (place_order) reads her default
 * address, her bag and today's prices, checks the stock, works out every amount (subtotal,
 * savings, delivery, total) and the delivery dates, saves the order, takes the stock down and
 * empties the ordered pieces from her bag, all in one transaction.
 *
 *   201: { order: Order }   (src/lib/orders/types.ts), with its number ("N-10001")
 *   400 invalid_notes   401 not_authenticated
 *   409 no_address | invalid_area (we no longer deliver there) | empty_bag | over_stock
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "GET") return list(req, res);
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return sendOrderError(res, "method_not_allowed");
  }

  const raw = (req.body ?? {}) as { notes?: unknown };
  if (raw.notes !== undefined && raw.notes !== null && typeof raw.notes !== "string") return sendOrderError(res, "invalid_notes");
  const notes = typeof raw.notes === "string" ? raw.notes.trim() : "";
  if (notes.length > 300) return sendOrderError(res, "invalid_notes");

  const supabase = createClient({ req, res });
  const placed = await supabase.rpc("place_order", { notes: notes || null });
  if (placed.error) return sendOrderDbError(res, "place_order", placed.error);

  const loaded = await loadOrder(supabase, placed.data);
  if (loaded.error) return sendOrderDbError(res, "orders", loaded.error);
  if (!loaded.order) return sendOrderError(res, "server_error");
  return res.status(201).json({ order: loaded.order });
}

async function list(req: NextApiRequest, res: NextApiResponse) {
  const supabase = createClient({ req, res });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return sendOrderError(res, "not_authenticated");

  const loaded = await listMyOrders(supabase, auth.user.id);
  if (loaded.error) return sendOrderDbError(res, "orders", loaded.error);
  return res.status(200).json({ orders: loaded.orders });
}
