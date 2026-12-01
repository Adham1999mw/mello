import type { NextApiRequest, NextApiResponse } from "next";
import { readAddressBody, sendAddressDbError, sendAddressError, toAddress } from "@/lib/address/server";
import { sendAddresses } from "@/lib/cart/load";
import type { Address } from "@/lib/address/types";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in customer's delivery addresses (public.addresses, her rows only).
 *
 * GET   → 200 { addresses: Address[] }   default first, then newest. Each has the governorate and
 *         area names and the area's delivery fee (src/lib/address/types.ts).
 * POST  { address: AddressInput, makeDefault? } → 201 { address, addresses }   add one.
 *         Her first address is always the default. The page then loads
 *         GET /api/cart/ again (its delivery fee follows the default address).
 *
 * Errors: 400 invalid_address | invalid_area (the area isn't one we deliver to), 401 not_authenticated.
 * Change / remove / make default: ./[id].ts and ./[id]/default.ts.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const supabase = createClient({ req, res });

  if (req.method === "GET") {
    const { data, error } = await supabase.rpc("my_addresses", {});
    if (error) return sendAddressDbError(res, "my_addresses", error);
    return res.status(200).json({ addresses: (data ?? []).map(toAddress) satisfies Address[] });
  }

  if (req.method === "POST") {
    const body = readAddressBody(req.body);
    if (!body) return sendAddressError(res, "invalid_address");
    const { data: id, error } = await supabase.rpc("save_address", {
      address_id: null,
      payload: body.address as unknown as Json,
      make_default: body.makeDefault,
    });
    if (error) return sendAddressDbError(res, "save_address", error);
    return sendAddresses(res, supabase, 201, id);
  }

  res.setHeader("Allow", "GET, POST");
  return sendAddressError(res, "method_not_allowed");
}
