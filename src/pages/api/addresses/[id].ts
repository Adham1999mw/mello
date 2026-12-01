import type { NextApiRequest, NextApiResponse } from "next";
import { readAddressBody, sendAddressDbError, sendAddressError } from "@/lib/address/server";
import { sendAddresses } from "@/lib/cart/load";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/**
 * One of her addresses.
 *
 * PUT     { address: AddressInput, makeDefault? } → 200 { address, addresses }   change it
 * DELETE  → 200 { addresses }   remove it (if it was the default, her newest other address
 *           becomes the default)
 * After any change the page loads GET /api/cart/ again (its delivery fee follows the default address).
 *
 * Errors: 400 invalid_address | invalid_area, 401 not_authenticated, 404 not_found.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const id = Number(req.query.id);
  if (!Number.isInteger(id) || id <= 0) return sendAddressError(res, "not_found");
  const supabase = createClient({ req, res });

  if (req.method === "PUT") {
    const body = readAddressBody(req.body);
    if (!body) return sendAddressError(res, "invalid_address");
    const { error } = await supabase.rpc("save_address", {
      address_id: id,
      payload: body.address as unknown as Json,
      make_default: body.makeDefault,
    });
    if (error) return sendAddressDbError(res, "save_address", error);
    return sendAddresses(res, supabase, 200, id);
  }

  if (req.method === "DELETE") {
    const { error } = await supabase.rpc("delete_address", { address_id: id });
    if (error) return sendAddressDbError(res, "delete_address", error);
    return sendAddresses(res, supabase, 200);
  }

  res.setHeader("Allow", "PUT, DELETE");
  return sendAddressError(res, "method_not_allowed");
}
