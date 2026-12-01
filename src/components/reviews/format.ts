import { useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { numberLocale } from "@/i18n/intl";

export { shortName } from "@/lib/catalog/reviewName";

/** One or two letters for the round avatar ("Nour H." → "N"). */
export function initial(name: string | null): string {
  return name ? (Array.from(name)[0] ?? "").toUpperCase() : "";
}

const DAY = 24 * 60 * 60 * 1000;

// "Now" in the browser, read once per page load (null on the server).
let browserNow: number | null = null;
const subscribe = () => () => {};
const getNow = () => (browserNow ??= Date.now());
const getServerNow = () => null;

/**
 * "2 weeks ago" / "قبل 2 أسبوع". On the server and the first render in the browser it is the
 * month and year ("Nov 2026"), since "now" isn't the same in both places; the browser then
 * switches to the relative time (reviews are far below the fold, so nobody sees the swap).
 */
export function useReviewDate(iso: string, locale: Locale): string {
  const now = useSyncExternalStore(subscribe, getNow, getServerNow);
  const tag = numberLocale(locale);
  const date = new Date(iso);
  if (now === null) return new Intl.DateTimeFormat(tag, { month: "short", year: "numeric", timeZone: "Africa/Cairo" }).format(date);

  const days = Math.max(0, Math.floor((now - date.getTime()) / DAY));
  const rtf = new Intl.RelativeTimeFormat(tag, { numeric: "auto" });
  if (days < 7) return rtf.format(-days, "day");
  if (days < 30) return rtf.format(-Math.floor(days / 7), "week");
  if (days < 365) return rtf.format(-Math.floor(days / 30), "month");
  return rtf.format(-Math.floor(days / 365), "year");
}
