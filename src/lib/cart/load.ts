// Server code (API routes): the bag (GET /api/cart/) and her addresses, read and worked out on
// the server. The browser never adds anything up: after a change it loads GET /api/cart/ again.
import type { NextApiResponse } from "next";
import { sendAddressDbError, sendAddressError, toAddress } from "@/lib/address/server";
import type { Address } from "@/lib/address/types";
import type { createClient } from "@/lib/supabase/server";
import { buildCart, sendDbError } from "./server";
import type { Cart } from "./types";

type Supabase = ReturnType<typeof createClient>;
type DbError = { message?: string; code?: string };
type Loaded<T> = { data: T; error: null } | { data: null; error: DbError; fn: string };

/** Her bag with every total (./totals.ts) and the delivery fee of her default address. */
export async function loadCart(supabase: Supabase): Promise<Loaded<Cart>> {
  const [cart, address] = await Promise.all([supabase.rpc("get_cart"), supabase.rpc("my_addresses", { only_default: true })]);
  if (cart.error) return { data: null, error: cart.error, fn: "get_cart" };
  if (address.error) return { data: null, error: address.error, fn: "my_addresses" };
  const row = address.data?.[0];
  return { data: buildCart(cart.data ?? [], row ? toAddress(row) : null), error: null };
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
