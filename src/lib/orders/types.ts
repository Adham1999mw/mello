// Shapes the orders API (src/pages/api/orders/) sends back. Safe to import in the browser.
// Every amount is worked out by the database (place_order), never in the browser.

export type OrderErrorCode =
  | "method_not_allowed"
  | "not_authenticated"
  | "no_address"
  | "invalid_area"
  | "empty_bag"
  | "over_stock"
  | "promo_invalid"
  | "invalid_notes"
  | "not_found"
  | "not_cancellable"
  | "server_error";

export type OrderLine = {
  sku: string;
  productSlug: string;
  name: { ar: string; en: string };
  color: { ar: string; en: string };
  size: { code: string; ar: string; en: string };
  imageUrl: string | null;
  unitPrice: number;
  unitCompareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
};

export type OrderStatus = "placed" | "confirmed" | "shipped" | "delivered" | "cancelled";

/** When the order reached each step (ISO times, null until it does). Set by admin_set_order_status. */
export type OrderTimeline = {
  placedAt: string;
  confirmedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
};

export type Order = {
  number: string;
  status: OrderStatus;
  timeline: OrderTimeline;
  /** Who cancelled it: she did (on the site, or asked on the phone) or the store. Null unless cancelled. */
  cancelledBy: "customer" | "store" | null;
  /** She can still cancel it herself (POST /api/orders/:number/cancel/): only before the store confirms it. */
  canCancel: boolean;
  /** The last call from the store about this order (for the customer's order page). */
  call: {
    status: "not_called" | "confirmed" | "no_answer" | "call_later" | "wrong_number" | "customer_cancelled";
    attempts: number;
    lastAt: string | null;
  };
  paymentMethod: "cash";
  recipientName: string;
  /** "01012345678". */
  phone: string;
  governorate: { code: string; name: { ar: string; en: string } };
  area: { name: { ar: string; en: string } };
  /** The rest of the address, as it was when she ordered. */
  street: string;
  building: string | null;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
  notes: string | null;
  pieces: number;
  subtotal: number;
  savings: number;
  itemsTotal: number;
  shipping: number;
  freeShipping: boolean;
  /** The promo code used, and what it took off the pieces. */
  promoCode: string | null;
  discount: number;
  total: number;
  /** ISO dates, or null when the store set no delivery days. */
  arrives: { from: string; to: string } | null;
  /** ISO time. */
  placedAt: string;
  lines: OrderLine[];
};

/** POST /api/orders/ body. Everything else (address, pieces, prices) is read on the server. */
export type PlaceOrderBody = { notes?: string };

/** One row of "My orders" (GET /api/orders/): enough for the card, the rest loads on the order page. */
export type OrderListItem = {
  number: string;
  status: OrderStatus;
  timeline: OrderTimeline;
  cancelledBy: "customer" | "store" | null;
  canCancel: boolean;
  pieces: number;
  total: number;
  arrives: { from: string; to: string } | null;
  /** The first pieces, for the photo stack on the card. */
  previews: { name: { ar: string; en: string }; imageUrl: string | null }[];
};
