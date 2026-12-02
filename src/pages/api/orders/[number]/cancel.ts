import type { NextApiRequest, NextApiResponse } from "next";
import { loadOrder, sendOrderDbError, sendOrderError } from "@/lib/orders/server";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/orders/:number/cancel/  — she cancels her own order.
 *
 * Only while it is still "placed" (before the store confirms it); after that she calls us. The
 * database (cancel_my_order) checks it is hers, cancels it, puts the pieces back in stock and
 * gives back the promo code use, in one transaction.
 *
 *   200 { order: Order }  (now cancelled)
 *   401 not_authenticated   404 not_found (not hers, or no such order)
 *   409 not_cancellable (already confirmed, shipped, delivered or cancelled)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendOrderError(res, "method_not_allowed");
  }
  const number = String(req.query.number ?? "");
  if (!/^N-\d{1,12}$/.test(number)) return sendOrderError(res, "not_found");

  const supabase = createClient({ req, res });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return sendOrderError(res, "not_authenticated");

  const cancelled = await supabase.rpc("cancel_my_order", { order_number: number });
  if (cancelled.error) return sendOrderDbError(res, "cancel_my_order", cancelled.error);

  const loaded = await loadOrder(supabase, number);
  if (loaded.error) return sendOrderDbError(res, "orders", loaded.error);
  if (!loaded.order) return sendOrderError(res, "not_found");
  return res.status(200).json({ order: loaded.order });
}
