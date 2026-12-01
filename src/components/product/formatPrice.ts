import type { Locale } from "@/i18n/config";
import { numberLocale } from "@/i18n/intl";

// Prices are stored in Egyptian pounds. Arabic: "1,200 ج.م.‏", English: "EGP 1,200".
// Western digits (0–9) in both languages (see src/i18n/intl.ts).
export function formatPrice(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(locale), {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
  }).format(amount);
}

// A whole percent: 20 → "20%" in both languages.
export function formatPercent(percent: number, locale: Locale): string {
  return new Intl.NumberFormat(numberLocale(locale), {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(percent / 100);
}

// A plain number: 3 → "3" (photo counters, review counts).
// `digits` fixes the decimals: formatNumber(4.7, "ar", 1) → "4.7".
export function formatNumber(value: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(numberLocale(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
