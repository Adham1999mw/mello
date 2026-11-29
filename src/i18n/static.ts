import type { GetStaticProps } from "next";
import { defaultLocale, toLocale, type Locale } from "./config";

// Languages come from Next's built-in i18n routing (`i18n` in next.config.ts):
//   English (default) has no prefix:  /product/layla/
//   Arabic is under /ar/:             /ar/product/layla/
// Next builds each static page once per language. Pages with no per-request data use:
//
//   export { getStaticProps } from "@/i18n/static";
//
// Pages that load data per request use `getServerSideProps` and return `locale` (from the
// context) in their props (see pages/product/[slug].tsx).
export const getStaticProps: GetStaticProps<{ locale: Locale }> = async ({ locale }) => ({
  props: { locale: toLocale(locale) },
});

/**
 * Address of `path` (e.g. "/products?sort=new") in `locale`: "/products/?sort=new" in English,
 * "/ar/products/?sort=new" in Arabic. Links in the page's own language can use it as is; a link
 * to the other language must also pass `locale={false}` to <Link> (or Next adds the current one).
 */
export function localePath(locale: Locale, path = "/"): string {
  const [pathname, query] = path.split("?");
  const clean = pathname.replace(/^\/+|\/+$/g, "");
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  const localized = clean ? `${prefix}/${clean}/` : `${prefix}/`;
  return query ? `${localized}?${query}` : localized;
}

/** True on the home page (`/` in English, `/ar/` in Arabic: the same route). */
export function isHomePage(pathname: string): boolean {
  return pathname === "/";
}

/** The path without the language and query: "/ar/products/?x=1" -> "/products/"... -> "/products". */
export function stripLocale(asPath: string): string {
  const [pathname] = asPath.split(/[?#]/);
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "ar" || parts[0] === "en") parts.shift();
  return `/${parts.join("/")}`;
}
