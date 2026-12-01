import type { NextApiRequest, NextApiResponse } from "next";
import { buildCart, noStore, sendDbError, sendMethodNotAllowed } from "@/lib/cart/server";
import type { Cart } from "@/lib/cart/types";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/cart/  — the signed-in customer's bag, for the bag page.
 *
 *   200: Cart (src/lib/cart/types.ts)
 *     lines     every piece, newest first: name, photo, color, size, unit price, old price,
 *               stock, maxQuantity, available, overStock, lineTotal
 *     summary   { pieces, subtotal, savings, total, currency }  (delivery is added at checkout)
 *     count     all pieces in the bag, same as /api/cart/count/
 *   401 not_authenticated
 *
 * Pieces that are no longer available stay in `lines` with available: false and lineTotal 0,
 * so the page can say so; they are not in the summary.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<Cart | { error: string }>) {
  if (req.method !== "GET") return sendMethodNotAllowed(res, ["GET"]);

  const supabase = createClient({ req, res });
  const { data, error } = await supabase.rpc("get_cart");
  if (error) return sendDbError(res, "get_cart", error);

  noStore(res);
  return res.status(200).json(buildCart(data ?? []));
}
