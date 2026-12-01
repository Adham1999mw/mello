// Shapes the cart API (src/pages/api/cart/) sends back. Safe to import in the browser.
import type { Address } from "@/lib/address/types";
// Money is EGP as a number with up to 2 decimals.

/** One piece (a variant: color × size) in the bag. */
export type CartLine = {
  sku: string;
  /** Pieces of this SKU in the bag. */
  quantity: number;
  /** The most she can have: min(stock, 99). 0 when sold out. */
  maxQuantity: number;
  stock: number;
  /** false = the product / size was turned off or sold out: shown, but not in the total. */
  available: boolean;
  /** quantity is more than the stock left (stock dropped after she added it). */
  overStock: boolean;
  productSlug: string;
  name: { ar: string; en: string };
  /** `slug` opens the product page on this color. */
  color: { slug: string; ar: string; en: string; hex: string };
  size: { code: string; ar: string; en: string };
  /** Full image URL, or null when the product has no photos. */
  image: { url: string; alt: { ar: string | null; en: string | null } } | null;
  /** Price of one piece now. */
  unitPrice: number;
  /** Old price of one piece when on sale, else null. */
  unitCompareAtPrice: number | null;
  /** unitPrice × the quantity that counts (capped at the stock). 0 when not available. */
  lineTotal: number;
  /** The product ships for free (admin switch). Delivery is free only when every piece is. */
  freeShipping: boolean;
  addedAt: string;
};

export type CartSummary = {
  /** Pieces that count toward the total. */
  pieces: number;
  /** Before sale prices: Σ (old price, or price) × quantity. */
  subtotal: number;
  /** subtotal − itemsTotal. 0 when nothing is on sale. */
  savings: number;
  /** What she pays for the pieces. */
  itemsTotal: number;
  /**
   * Delivery fee: 0 when every piece has free shipping, else the fee of her default address's
   * area. null = not known yet (no address, or we no longer deliver to its area).
   */
  shipping: number | null;
  /** Every piece in the bag has free shipping. */
  freeShipping: boolean;
  /** Taken off the pieces by her promo code (0 without one, or when it doesn't apply). */
  discount: number;
  /** itemsTotal − discount + shipping (shipping counts as 0 while it is unknown). */
  total: number;
  currency: "EGP";
};

/** Where the bag goes: her default address (with its area's fee), or null. */
/** Errors of POST / DELETE /api/cart/promo/. */
export type PromoErrorCode =
  | "method_not_allowed"
  | "invalid_code"
  | "not_authenticated"
  | "promo_not_found"
  | "promo_inactive"
  | "promo_not_started"
  | "promo_expired"
  | "promo_used_up"
  | "promo_already_used"
  | "server_error";

/** Why a code on her bag doesn't take anything off right now (null = it applies). */
export type PromoReason =
  | "inactive"
  | "not_started"
  | "expired"
  | "used_up"
  | "already_used"
  | "min_order"
  | "empty_bag";

/** Her promo code and what it does to this bag, worked out by the database (promo_quote). */
export type CartPromo = {
  code: string;
  kind: "percent" | "amount";
  /** 10 (percent) or 100 (EGP). */
  value: number;
  /** EGP taken off (0 when `reason` is set). */
  discount: number;
  /** Pieces total needed, or null. */
  minOrder: number | null;
  reason: PromoReason | null;
};

export type CartDelivery = {
  address: Address | null;
  /** When an order to that address arrives ("2026-12-03" … "2026-12-05"), worked out by the
   *  database (delivery_window). Null without an address or when the store set no days. */
  arrives: { from: string; to: string } | null;
};

export type Cart = {
  lines: CartLine[];
  summary: CartSummary;
  /** All pieces in the bag (same number as the header badge, /api/cart/count/). */
  count: number;
  delivery: CartDelivery;
  /** Her promo code, or null. */
  promo: CartPromo | null;
};

/** POST /api/cart/items/ */
export type AddToCartResult = {
  item: { variantId: number; sku: string; quantity: number; added: number; limited: boolean; stock: number };
  cartCount: number;
};

/** PATCH /api/cart/items/ */
export type SetCartQtyResult = {
  item: { sku: string; quantity: number; limited: boolean; stock: number };
  cartCount: number;
};

/** DELETE /api/cart/items/ */
export type RemoveFromCartResult = { cartCount: number };

/** Error codes the cart API sends back as `{ error }`. The UI picks the message from these. */
export type CartErrorCode =
  | "method_not_allowed"
  | "invalid_sku"
  | "invalid_quantity"
  | "not_authenticated"
  | "variant_not_found"
  | "not_in_cart"
  | "out_of_stock"
  | "server_error";
