/**
 * Optional public site address (with the base path, no trailing slash). Share images must be
 * full URLs, so it is put in front of them when set. Set it on Vercel to the site address, e.g. https://needle.vercel.app.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");

/** `path` with the site address in front when it is known ("/og/x.jpg" -> "https://.../og/x.jpg"). */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Open Graph locale per site locale. */
export const OG_LOCALES = { ar: "ar_EG", en: "en_US" } as const;

/** Default share image (public/og/needle-og.jpg). */
export const DEFAULT_OG_IMAGE = { path: "/og/needle-og.jpg", width: 1200, height: 630 };

/**
 * Text cut to fit a meta description (Google shows about 155–160 characters): whole words,
 * with "…" when cut. Spaces and line breaks are collapsed first.
 */
export function metaDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const atWord = cut.lastIndexOf(" ");
  return `${(atWord > max * 0.6 ? cut.slice(0, atWord) : cut).replace(/[\s,.;:،-]+$/, "")}…`;
}
