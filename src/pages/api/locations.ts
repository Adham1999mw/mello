import type { NextApiRequest, NextApiResponse } from "next";
import { sendAddressError } from "@/lib/address/server";
import type { Locations } from "@/lib/address/types";
import { createAnonClient } from "@/lib/supabase/anon";

/**
 * GET /api/locations/  — where we deliver: the active governorates, each with its active areas
 * and their delivery fee. For the address form's two lists. Public (no login).
 *
 *   200: { governorates: [{ id, code, name: { ar, en }, areas: [{ id, name: { ar, en }, fee }] }] }
 *        governorates in the store's order; a governorate with no area yet is left out.
 *
 * Cached by the CDN for 5 minutes (the admin changes fees rarely), then refreshed in the background.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse<Locations | { error: string }>) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendAddressError(res, "method_not_allowed");
  }

  const supabase = createAnonClient();
  const [govs, areas] = await Promise.all([
    supabase.from("governorates").select("id, code, name_en, name_ar, sort_order").order("sort_order").order("name_en"),
    supabase.from("areas").select("id, governorate_id, name_en, name_ar, shipping_fee, sort_order").order("sort_order").order("name_en"),
  ]);
  if (govs.error || areas.error) {
    console.error("locations failed", govs.error?.message, areas.error?.message);
    return sendAddressError(res, "server_error");
  }

  const byGov = new Map<number, Locations["governorates"][number]["areas"]>();
  for (const a of areas.data) {
    const list = byGov.get(a.governorate_id) ?? [];
    list.push({ id: a.id, name: { en: a.name_en, ar: a.name_ar }, fee: Number(a.shipping_fee) });
    byGov.set(a.governorate_id, list);
  }

  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  return res.status(200).json({
    governorates: govs.data
      .filter((g) => byGov.has(g.id))
      .map((g) => ({ id: g.id, code: g.code, name: { en: g.name_en, ar: g.name_ar }, areas: byGov.get(g.id)! })),
  });
}
