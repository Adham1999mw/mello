// Formatting for the checkout and "Order placed" pages. The dates themselves come from the
// server (Cart.delivery.arrives, Order.arrives): nothing about the order is decided here.

/** "Thu 3 Dec", in the page's language with Western digits (pass dateLocale(locale)). */
export function formatDay(date: Date | string, locale: string) {
  // "2026-12-03" is a calendar day: read it as noon so no time zone moves it to another day.
  const d = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00`) : new Date(date);
  return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }).format(d);
}
