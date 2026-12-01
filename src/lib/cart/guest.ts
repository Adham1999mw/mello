// Pieces she added while signed out, kept in this browser (localStorage) until she signs in.
// Then <GuestBagSync /> adds them to her bag on the server (POST /api/cart/items/, by SKU) and
// clears them. Only the SKU and quantity are kept: prices and stock always come from the server.
//
//   addGuestItem("NDL-LIN-WHT-M", 2);   // adds to the quantity if the SKU is already there
//   readGuestBag();                      // [{ sku, qty, addedAt }]
//   guestBagCount();                     // pieces waiting (for the header badge)

import { useSyncExternalStore } from "react";
import { MAX_QTY } from "./totals";

export type GuestItem = { sku: string; qty: number; addedAt: string };

const KEY = "needle.guestBag";
/** Fired on this tab when the saved pieces change (localStorage's own event only reaches other tabs). */
export const GUEST_BAG_EVENT = "needle:guest-bag";

function isItem(value: unknown): value is GuestItem {
  const v = value as GuestItem;
  return !!v && typeof v.sku === "string" && v.sku.length > 0 && v.sku.length <= 64 && Number.isInteger(v.qty) && v.qty > 0;
}

export function readGuestBag(): GuestItem[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isItem) : [];
  } catch {
    return [];
  }
}

function write(items: GuestItem[]) {
  try {
    if (items.length) window.localStorage.setItem(KEY, JSON.stringify(items));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Private mode or storage full: the piece just isn't kept.
  }
  window.dispatchEvent(new Event(GUEST_BAG_EVENT));
}

/** Saves a piece (the same SKU again adds to its quantity, up to MAX_QTY). */
export function addGuestItem(sku: string, qty: number) {
  const items = readGuestBag();
  const found = items.find((item) => item.sku === sku);
  if (found) found.qty = Math.min(found.qty + qty, MAX_QTY);
  else items.push({ sku, qty: Math.min(qty, MAX_QTY), addedAt: new Date().toISOString() });
  write(items);
}

/** Takes every saved piece out (to add them to her bag). Put back the ones that failed with `restoreGuestItems`. */
export function takeGuestBag(): GuestItem[] {
  const items = readGuestBag();
  if (items.length) write([]);
  return items;
}

export function restoreGuestItems(items: GuestItem[]) {
  for (const item of items) addGuestItem(item.sku, item.qty);
}

export function guestBagCount(): number {
  return readGuestBag().reduce((sum, item) => sum + item.qty, 0);
}

function subscribe(onChange: () => void) {
  window.addEventListener(GUEST_BAG_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(GUEST_BAG_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Pieces waiting in this browser, kept up to date (0 on the server and before hydration). */
export function useGuestBagCount(): number {
  return useSyncExternalStore(subscribe, guestBagCount, () => 0);
}
