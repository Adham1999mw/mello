// Shapes the cart API (src/pages/api/cart/) sends back. Safe to import in the browser.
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
  addedAt: string;
};

export type CartSummary = {
  /** Pieces that count toward the total. */
  pieces: number;
  /** Before sale prices: Σ (old price, or price) × quantity. */
  subtotal: number;
  /** subtotal − total. 0 when nothing is on sale. */
  savings: number;
  /** What she pays for the pieces. Delivery is added at checkout. */
  total: number;
  currency: "EGP";
};

export type Cart = {
  lines: CartLine[];
  summary: CartSummary;
  /** All pieces in the bag (same number as the header badge, /api/cart/count/). */
  count: number;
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
