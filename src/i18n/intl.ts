import type { Locale } from "./config";

// The locale tag for every Intl formatter (numbers, prices, percents, dates, "3 weeks ago").
//
// Numbers use Western digits (0–9) in both languages: "1,450 ج.م." and "ديسمبر 2026", not ١٬٤٥٠.
// `-u-nu-latn` keeps the Arabic words, month names and currency, and only changes the digits.
// Never pass "ar" / "ar-EG" to Intl or toLocaleString directly: use these.

/** Numbers, prices, percents and relative times. */
export function numberLocale(locale: Locale): string {
  return locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG";
}

/** Dates ("25 November 2026" in English, day before month). */
export function dateLocale(locale: Locale): string {
  return locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
}

/**
 * Text typed by the admin (delivery note, descriptions, names) may have Arabic-Indic (٠–٩) or
 * Persian (۰–۹) digits; the store shows 0–9 everywhere. Used by sanitizeRichText and localized().
 */
export function westernDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) - 0x0660) % 0x90));
}
