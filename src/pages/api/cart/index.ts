import type { NextApiRequest, NextApiResponse } from "next";
import { cartOrSendError } from "@/lib/cart/load";
import { noStore, sendMethodNotAllowed } from "@/lib/cart/server";
import type { Cart } from "@/lib/cart/types";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/cart/  — the signed-in customer's bag, for the bag page.
 *
 *   200: Cart (src/lib/cart/types.ts)
 *     lines     every piece, newest first: name, photo, color, size, unit price, old price,
 *               stock, maxQuantity, available, overStock, lineTotal
 *     summary   { pieces, subtotal, savings, itemsTotal, shipping, freeShipping, total, currency }
 *               shipping: 0 when every piece has free shipping, else her default address's
 *               area fee; null while there is no address. total = itemsTotal + shipping.
 *     count     all pieces in the bag, same as /api/cart/count/
 *     delivery  { address }  her default address (names, area, fee), or null
 *   401 not_authenticated
 *
 * Pieces that are no longer available stay in `lines` with available: false and lineTotal 0,
 * so the page can say so; they are not in the summary.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<Cart | { error: string }>) {
  if (req.method !== "GET") return sendMethodNotAllowed(res, ["GET"]);

  const supabase = createClient({ req, res });
  const cart = await cartOrSendError(res, supabase);
  if (!cart) return;
  noStore(res);
  return res.status(200).json(cart);
}
