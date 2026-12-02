import { dateLocale } from "@/i18n/intl";
import type { Locale } from "@/i18n/config";
import { formatDay } from "@/lib/checkout/order";
import type { OrderStatus, OrderTimeline } from "@/lib/orders/types";

// How an order's status reads to the customer. The status itself and every time come from the
// database (admin_set_order_status): placed → confirmed → shipped → delivered, or cancelled
// from any step before delivered.

/** The road an order takes, in order. Cancelled is not on it: it ends the road early. */
export const ORDER_STEPS = ["placed", "confirmed", "shipped", "delivered"] as const satisfies readonly OrderStatus[];
export type OrderStep = (typeof ORDER_STEPS)[number];

/** Still on its way to her (shown under "In progress"). */
export function isActive(status: OrderStatus): boolean {
  return status !== "delivered" && status !== "cancelled";
}

/** When the order reached `step`, or null. */
export function stepTime(timeline: OrderTimeline, step: OrderStep | "cancelled"): string | null {
  switch (step) {
    case "placed":
      return timeline.placedAt;
    case "confirmed":
      return timeline.confirmedAt;
    case "shipped":
      return timeline.shippedAt;
    case "delivered":
      return timeline.deliveredAt;
    case "cancelled":
      return timeline.cancelledAt;
  }
}

/**
 * The steps a cancelled order reached before it was cancelled. Older orders may miss a time, so
 * a later step's time also counts for the ones before it.
 */
export function reachedBeforeCancel(timeline: OrderTimeline): OrderStep[] {
  const last = [...ORDER_STEPS].reverse().find((step) => stepTime(timeline, step));
  return ORDER_STEPS.slice(0, ORDER_STEPS.indexOf(last ?? "placed") + 1);
}

/** "2 Dec" (this year) or "2 Dec 2025", with Western digits. */
export function shortDate(iso: string, locale: Locale): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat(dateLocale(locale), {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

/** "Thu 3 – Sat 5 Dec": the delivery window (calendar days from the server). */
export function arrivesRange(arrives: { from: string; to: string }, locale: Locale): string {
  const from = formatDay(arrives.from, dateLocale(locale));
  if (arrives.from === arrives.to) return from;
  return `${from} – ${formatDay(arrives.to, dateLocale(locale))}`;
}
