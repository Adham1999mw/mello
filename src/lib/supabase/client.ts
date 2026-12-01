import { createBrowserClient } from "@supabase/ssr";
import { AUTH_COOKIE_NAME } from "./cookie";
import type { Database } from "./database.types";

// Supabase client for Client Components (browser). Uses the public anon key only.
// Typed with `Database`, so `.from("products")` knows every column.
//
// Requests go through our own `/supabase` proxy (see `rewrites` in next.config.ts). The session
// cookie keeps the real project's name (./cookie.ts) so the server can read it.
export function createClient() {
  const proxyPath = process.env.NEXT_PUBLIC_SUPABASE_PROXY_PATH;
  const url = proxyPath ? `${window.location.origin}${proxyPath}` : process.env.NEXT_PUBLIC_SUPABASE_URL!;

  return createBrowserClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: { name: AUTH_COOKIE_NAME },
  });
}
