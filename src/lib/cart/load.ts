// Server code (API routes): the bag (GET /api/cart/) and her addresses, read and worked out on
// the server. The browser never adds anything up: after a change it loads GET /api/cart/ again.
import type { NextApiResponse } from "next";
import { sendAddressDbError, sendAddressError, toAddress } from "@/lib/address/server";
import type { Address } from "@/lib/address/types";
import type { createClient } from "@/lib/supabase/server";
import { buildCart, sendDbError } from "./server";
import type { Cart, CartPromo, PromoReason } from "./types";

type Supabase = ReturnType<typeof createClient>;
type DbError = { message?: string; code?: string };
type Loaded<T> = { data: T; error: null } | { data: null; error: DbError; fn: string };

/** Her bag with every total (./totals.ts) and the delivery fee of her default address. */
export async function loadCart(supabase: Supabase): Promise<Loaded<Cart>> {
  const [cart, address, promoRes] = await Promise.all([
    supabase.rpc("get_cart"),
    supabase.rpc("my_addresses", { only_default: true }),
    supabase.rpc("my_promo"),
  ]);
  if (cart.error) return { data: null, error: cart.error, fn: "get_cart" };
  if (address.error) return { data: null, error: address.error, fn: "my_addresses" };
  const row = address.data?.[0];
  const deliverTo = row ? toAddress(row) : null;
  // When it arrives: worked out by the database from the store's delivery days.
  let arrives: Cart["delivery"]["arrives"] = null;
  if (deliverTo?.area) {
    const win = await supabase.rpc("delivery_window", { governorate_code: deliverTo.governorate.code });
    // The dates are extra: without them the bag still works (they just aren't shown).
    if (win.error) console.error("delivery_window failed", win.error.code, win.error.message);
    const w = win.data?.[0];
    if (w) arrives = { from: w.arrives_from, to: w.arrives_to };
  }
  // Her promo code and its discount, worked out by the database (promo_quote). If that call
  // fails the bag still works, without the code.
  if (promoRes.error) console.error("my_promo failed", promoRes.error.code, promoRes.error.message);
  const p = promoRes.data?.[0];
  const promo: CartPromo | null = p
    ? {
        code: p.code,
        kind: p.kind,
        value: Number(p.value),
        discount: Number(p.discount),
        minOrder: p.min_order == null ? null : Number(p.min_order),
        reason: (p.reason as PromoReason | null) ?? null,
      }
    : null;
  return { data: buildCart(cart.data ?? [], deliverTo, arrives, promo), error: null };
}

/** Her addresses (default first), each with its area's delivery fee. */
export async function loadAddresses(supabase: Supabase): Promise<Loaded<Address[]>> {
  const { data, error } = await supabase.rpc("my_addresses", {});
  if (error) return { data: null, error, fn: "my_addresses" };
  return { data: (data ?? []).map(toAddress), error: null };
}

/** Loads the bag, or sends the cart error and returns null. */
export async function cartOrSendError(res: NextApiResponse, supabase: Supabase): Promise<Cart | null> {
  const cart = await loadCart(supabase);
  if (cart.error) {
    sendDbError(res, cart.fn, cart.error);
    return null;
  }
  return cart.data;
}

/**
 * After an address change: { addresses } (and `address`, the saved one, when `savedId`).
 * The bag's delivery fee follows the default address: the page loads GET /api/cart/ again.
 */
export async function sendAddresses(res: NextApiResponse, supabase: Supabase, status: number, savedId?: number) {
  const addresses = await loadAddresses(supabase);
  if (addresses.error) return sendAddressDbError(res, addresses.fn, addresses.error);
  if (savedId === undefined) return res.status(status).json({ addresses: addresses.data });
  const address = addresses.data.find((a) => a.id === savedId);
  if (!address) return sendAddressError(res, "not_found");
  return res.status(status).json({ address, addresses: addresses.data });
}
