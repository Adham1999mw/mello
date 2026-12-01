import type { NextApiRequest, NextApiResponse } from "next";
import type { PromoErrorCode } from "@/lib/cart/types";
import { createClient } from "@/lib/supabase/server";

/**
 * Her promo code. The code is kept on her bag on the server, and its discount is worked out by
 * the database (promo_quote); GET /api/cart/ shows it (summary.discount, promo).
 *
 * POST   { code }   check it and keep it on her bag (replaces another one)
 *   200 { code }    the code as saved ("SAVE10")
 *   400 invalid_code   404 promo_not_found
 *   409 promo_inactive | promo_not_started | promo_expired | promo_used_up | promo_already_used
 * DELETE            take it off   → 204
 * Both: 401 not_authenticated.
 */
const STATUS: Record<PromoErrorCode, number> = {
  method_not_allowed: 405,
  invalid_code: 400,
  not_authenticated: 401,
  promo_not_found: 404,
  promo_inactive: 409,
  promo_not_started: 409,
  promo_expired: 409,
  promo_used_up: 409,
  promo_already_used: 409,
  server_error: 500,
};

function send(res: NextApiResponse, code: PromoErrorCode) {
  res.status(STATUS[code]).json({ error: code });
}

function fromDb(error: { message?: string; code?: string }): PromoErrorCode {
  const msg = error.message as PromoErrorCode | undefined;
  if (msg && msg in STATUS && msg !== "server_error") return msg;
  if (error.code === "PGRST301" || error.code === "42501") return "not_authenticated";
  console.error("promo failed", error.code, error.message);
  return "server_error";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const supabase = createClient({ req, res });

  if (req.method === "POST") {
    const raw = (req.body ?? {}) as { code?: unknown };
    const code = typeof raw.code === "string" ? raw.code.trim().toUpperCase() : "";
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return send(res, "invalid_code");
    const { data, error } = await supabase.rpc("apply_promo", { code });
    if (error) return send(res, fromDb(error));
    return res.status(200).json({ code: data });
  }

  if (req.method === "DELETE") {
    const { error } = await supabase.rpc("remove_promo");
    if (error) return send(res, fromDb(error));
    return res.status(204).end();
  }

  res.setHeader("Allow", "POST, DELETE");
  return send(res, "method_not_allowed");
}
