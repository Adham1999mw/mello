import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Supabase client for public data on the server (getServerSideProps, getStaticProps, API routes):
// anon key, no login, no cookies. Because it never reads or sets cookies, a page that only uses
// this client can be cached by the CDN (see pages/product/[slug].tsx).
// For the signed-in user's data, use ./server.ts instead.
export function createAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    // NEXT_PUBLIC_ values are copied into the code when the site is built, so on Vercel they must
    // be set (Settings → Environment Variables) before the deploy is built, then redeployed.
    throw new Error(
      "Supabase is not set up: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY were empty when the site was built.",
    );
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
