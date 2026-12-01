import type { Cart, CartDelivery, CartLine, CartPromo } from "./types";

// Bag maths, shared by the API (src/lib/cart/server.ts) and the browser (the instant update
// after − / + / Remove in src/store/services/cart.ts), so both always agree.
// Sums are done in piastres (whole numbers) so they don't pick up float errors.

/** Most pieces of one variant a bag can hold (cart_items.quantity check). */
export const MAX_QTY = 99;

const toPiastres = (egp: number) => Math.round(Number(egp) * 100);
const toEgp = (piastres: number) => piastres / 100;

/** The pieces of a line that count toward the total: capped at the stock, 0 when not available. */
const countedQty = (line: Pick<CartLine, "available" | "quantity" | "maxQuantity">) =>
  line.available ? Math.min(line.quantity, line.maxQuantity) : 0;

/** The line with a new quantity, and its overStock and lineTotal worked out again. */
export function withQuantity<L extends Omit<CartLine, "overStock" | "lineTotal">>(line: L, quantity: number): CartLine {
  const next = { ...line, quantity };
  return {
    ...next,
    overStock: next.available && quantity > next.maxQuantity,
    lineTotal: toEgp(toPiastres(next.unitPrice) * countedQty(next)),
  };
}

/**
 * The whole bag (summary and count) from its lines and where it goes.
 * Delivery: free only when EVERY piece that counts has free shipping; otherwise the fee of the
 * default address's area (unknown = null while there is no address or area).
 */
export function summarize(
  lines: CartLine[],
  delivery: CartDelivery = { address: null, arrives: null },
  promo: CartPromo | null = null,
): Cart {
  let pieces = 0;
  let count = 0;
  let subtotal = 0;
  let items = 0;
  let allFree = true;

  for (const line of lines) {
    const qty = countedQty(line);
    const price = toPiastres(line.unitPrice);
    count += line.quantity;
    pieces += qty;
    items += price * qty;
    subtotal += (line.unitCompareAtPrice == null ? price : toPiastres(line.unitCompareAtPrice)) * qty;
    if (qty > 0 && !line.freeShipping) allFree = false;
  }

  const freeShipping = pieces > 0 && allFree;
  const fee = delivery.address?.shipping_fee;
  const shipping = pieces === 0 ? null : freeShipping ? 0 : fee == null ? null : toPiastres(fee);
  // The discount itself is worked out by the database (promo_quote); here it only comes off.
  const discount = promo && !promo.reason ? Math.min(toPiastres(promo.discount), items) : 0;

  return {
    lines,
    summary: {
      pieces,
      subtotal: toEgp(subtotal),
      savings: toEgp(subtotal - items),
      itemsTotal: toEgp(items),
      shipping: shipping == null ? null : toEgp(shipping),
      freeShipping,
      discount: toEgp(discount),
      total: toEgp(items - discount + (shipping ?? 0)),
      currency: "EGP",
    },
    count,
    delivery,
    promo,
  };
}
