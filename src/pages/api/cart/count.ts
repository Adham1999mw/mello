import type { NextApiRequest, NextApiResponse } from "next";
import { fromDbError, noStore, sendError, sendMethodNotAllowed } from "@/lib/cart/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/cart/count/  — pieces in the signed-in customer's bag, for the header badge.
 *
 *   200: { count: 3 }      0 when signed out (no error, so the header can always call it)
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return sendMethodNotAllowed(res, ["GET"]);

  const supabase = createClient({ req, res });
  const { data, error } = await supabase.rpc("cart_count");
  if (error) {
    // A broken / expired session: treat as signed out.
    if (fromDbError(error) === "not_authenticated") {
      noStore(res);
      return res.status(200).json({ count: 0 });
    }
    console.error("cart_count failed", error.code, error.message);
    return sendError(res, "server_error");
  }

  noStore(res);
  return res.status(200).json({ count: data ?? 0 });
}
