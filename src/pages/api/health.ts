import type { NextApiRequest, NextApiResponse } from "next";
import { createAnonClient } from "@/lib/supabase/anon";

// GET /api/health/ : is the server able to load the store's data?
// Open it on a deploy (e.g. https://<site>.vercel.app/api/health/) when pages fail with a 500.
// It says whether the Supabase settings were present when the site was built, and whether each
// table the product page reads can be queried. It never shows the keys themselves.
//   { ok: true, supabaseConfigured: true, checks: { products: "ok", ... } }
//   { ok: false, ..., checks: { product_review_stats: "PGRST205: Could not find the table ..." } }

export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  const supabaseConfigured = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseConfigured) {
    res.status(500).json({ ok: false, supabaseConfigured, checks: {} });
    return;
  }

  const supabase = createAnonClient();
  const queries = {
    products: supabase.from("products").select("id").limit(1),
    product_review_stats: supabase.from("product_review_stats").select("slug").limit(1),
    store_settings: supabase.from("store_settings").select("cod_enabled").limit(1),
  };
  const checks: Record<string, string> = {};
  await Promise.all(
    Object.entries(queries).map(async ([table, query]) => {
      try {
        const { error } = await query;
        checks[table] = error ? `${error.code}: ${error.message}` : "ok";
      } catch (error) {
        checks[table] = error instanceof Error ? error.message : String(error);
      }
    }),
  );
  const ok = Object.values(checks).every((v) => v === "ok");
  res.status(ok ? 200 : 500).json({ ok, supabaseConfigured, checks });
}
