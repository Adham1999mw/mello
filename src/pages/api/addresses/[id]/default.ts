import type { NextApiRequest, NextApiResponse } from "next";
import { sendAddressDbError, sendAddressError } from "@/lib/address/server";
import { sendAddresses } from "@/lib/cart/load";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /api/addresses/:id/default/  — make this her default address (the one the bag delivers to).
 *   200 { addresses }: her addresses with the new default (the page then loads GET /api/cart/
 *   again for the new delivery fee). 401 not_authenticated, 404 not_found.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendAddressError(res, "method_not_allowed");
  }
  const id = Number(req.query.id);
  if (!Number.isInteger(id) || id <= 0) return sendAddressError(res, "not_found");

  const supabase = createClient({ req, res });
  const { error } = await supabase.rpc("set_default_address", { address_id: id });
  if (error) return sendAddressDbError(res, "set_default_address", error);
  return sendAddresses(res, supabase, 200);
}
