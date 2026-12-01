import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SIGNED_IN_HOME, isResetLink } from "@/lib/auth/guestOnly";
import { AUTH_COOKIE_NAME } from "@/lib/supabase/cookie";

// Next.js Proxy (formerly "middleware"): runs on the server before a page loads.
//
// What it does: a signed-in customer who opens a sign-in page (sign in / create account,
// forgot password, reset password) is redirected to the home page. Rules: src/lib/auth/guestOnly.ts.
//
// Languages come from Next's i18n routing: `request.nextUrl.pathname` has no language in it
// ("/sign-in/" for /ar/sign-in/ too) and `nextUrl.locale` holds it, so a redirect built from
// `nextUrl` stays in the same language.

export async function proxy(request: NextRequest) {
  const [, page] = request.nextUrl.pathname.split("/");

  if (isResetLink(page, request.nextUrl.searchParams)) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: { name: AUTH_COOKIE_NAME },
    cookies: {
      getAll: () => request.cookies.getAll(),
      // Supabase may refresh an expired session here; pass the new cookies on to the browser.
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims() checks the session's signature (not just whether a cookie exists).
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return response;

  const home = request.nextUrl.clone();
  home.pathname = SIGNED_IN_HOME;
  home.search = "";
  const redirect = NextResponse.redirect(home);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

// Next needs literal values here. With i18n routing the matcher also matches the /ar/ versions.
export const config = {
  // The sign-in pages (keep in step with GUEST_ONLY_PAGES).
  matcher: ["/:page(sign-in|forgot-password|reset-password)/:rest*"],
};
