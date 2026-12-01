// The name of the Supabase session cookie, the same in the browser and on the server.
//
// Supabase names the cookie after the host of the URL it is given ("sb-<host>-auth-token").
// The browser talks to Supabase through our own /supabase proxy (next.config.ts), so without a
// fixed name the browser would write "sb-localhost-auth-token" (or "sb-www-...") while the API
// routes and src/proxy.ts, which use the real Supabase URL, look for "sb-<project-ref>-auth-token"
// and see nobody signed in (the cart API answered "not_authenticated").
//
// Pass it to every Supabase client that uses cookies: `cookieOptions: { name: AUTH_COOKIE_NAME }`.
const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://supabase").hostname.split(".")[0];

export const AUTH_COOKIE_NAME = `sb-${ref}-auth-token`;
