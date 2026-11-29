import { useEffect, useRef } from "react";
import { useRouter } from "next/router";
import { localePath } from "@/i18n/static";

export const AUTH_TITLE_ID = "auth-title";

export type AuthTab = "signIn" | "signUp";

/** Where she goes after signing in or creating an account, unless the link says `?next=`. */
export const AFTER_AUTH_PATH = "/";

/**
 * A `next` value we can follow: a path inside the store without the language
 * ("/product/layla?write-review=1"). Anything else (another site, "//evil.com") gives null.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^\/(?![/\\])[\w\-./?=&%]*$/.test(value) ? value : null;
}

/**
 * Address of the sign-in page (sign in and sign up share one page, switched by tabs):
 *   /sign-in/                                   sign in        (/ar/sign-in/ in Arabic)
 *   /sign-in/?tab=sign-up                       sign up
 *   /sign-in/?next=%2Fproduct%2Flayla           sign in, then back to that product
 */
export function authHref(locale: string, { tab = "signIn", next }: { tab?: AuthTab; next?: string | null } = {}) {
  const params = new URLSearchParams();
  if (tab === "signUp") params.set("tab", "sign-up");
  const back = safeNext(next);
  if (back) params.set("next", back);
  const query = params.toString();
  return localePath(locale as Parameters<typeof localePath>[0], query ? `/sign-in?${query}` : "/sign-in");
}

/** Where to go after signing in on this page: `?next=` when it is safe, else the home page. */
export function useAfterAuthPath(): string {
  const { query } = useRouter();
  return safeNext(query.next) ?? AFTER_AUTH_PATH;
}

/** Moves focus to the screen's title when `key` changes (not on first load), for screen readers. */
export function useFocusTitle(key: unknown, titleId = AUTH_TITLE_ID, enabled = true) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled) return;
    document.getElementById(titleId)?.focus();
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
