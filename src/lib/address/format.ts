import type { Locale } from "@/i18n/config";
import { formatPhone, phoneDigits } from "@/lib/auth/form";
import type { Address } from "./types";

type Translate = (key: "address.line.building" | "address.line.floor" | "address.line.apartment", vars: Record<string, string>) => string;

/**
 * One line for the courier and the cards, most specific first:
 * "Building 14, floor 3, apt 12, El-Geish St., Tanta, Gharbia" / "عمارة 14، الدور 3، شقة 12، ..."
 */
export function addressLine(address: Address, locale: Locale, t: Translate): string {
  const parts = [
    address.building && t("address.line.building", { value: address.building }),
    address.floor && t("address.line.floor", { value: address.floor }),
    address.apartment && t("address.line.apartment", { value: address.apartment }),
    address.street,
    address.area?.name[locale],
    address.governorate.name?.[locale] ?? address.governorate.code,
  ].filter(Boolean);
  return parts.join(locale === "ar" ? "، " : ", ");
}

/** "+20 10 1234 5678" (show it in a left-to-right <bdi>). */
export function addressPhone(address: Address): string {
  return `+20 ${formatPhone(phoneDigits(address.phone))}`;
}
