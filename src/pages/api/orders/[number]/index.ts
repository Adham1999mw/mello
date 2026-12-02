import type { NextApiRequest, NextApiResponse } from "next";
import { loadOrder, sendOrderDbError, sendOrderError } from "@/lib/orders/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/orders/:number/  — one of her orders ("Order placed" and her order page), with its
 *   step times (timeline) and whether she can still cancel it (canCancel).
 *   200 { order: Order }   401 not_authenticated   404 not_found (not hers, or no such order)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendOrderError(res, "method_not_allowed");
  }
  const number = String(req.query.number ?? "");
  if (!/^N-\d{1,12}$/.test(number)) return sendOrderError(res, "not_found");

  const supabase = createClient({ req, res });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return sendOrderError(res, "not_authenticated");

  const loaded = await loadOrder(supabase, number);
  if (loaded.error) return sendOrderDbError(res, "orders", loaded.error);
  if (!loaded.order) return sendOrderError(res, "not_found");
  return res.status(200).json({ order: loaded.order });
}
