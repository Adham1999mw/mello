import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CatalogColor, CatalogSize } from "@/lib/catalog/types";

/**
 * The shopping bag. One line per variant (color × size). Each line keeps what the bag page
 * needs to draw it (name, photo, color, size, price, stock) as it was when it was added, so
 * the page opens instantly, with no request. Price and stock are checked again at checkout.
 *
 * The bag lives in the browser (localStorage, see BagSync), so a guest keeps it between visits.
 *
 *   status  "loading" until BagSync has read the saved bag, then "ready". The bag page and
 *           the header count wait for "ready", so an empty bag never flashes before the real one.
 */
export type BagLine = {
  variantId: number;
  sku: string;
  qty: number;
  slug: string;
  name_ar: string;
  name_en: string;
  color: CatalogColor;
  size: Pick<CatalogSize, "code" | "name_ar" | "name_en">;
  /** EGP, one piece. */
  price: number;
  /** Old price (before sale), if any. */
  compare_at_price: number | null;
  /** Stock when it was added: the most she can order of this line. */
  stock: number;
  image: { url: string; alt_ar: string | null; alt_en: string | null } | null;
};

type BagState = { status: "loading" | "ready"; lines: BagLine[] };

const initialState: BagState = { status: "loading", lines: [] };

const clampQty = (qty: number, stock: number) => Math.max(1, Math.min(Math.floor(qty), Math.max(1, stock)));

const bagSlice = createSlice({
  name: "bag",
  initialState,
  reducers: {
    /** The saved bag, read once on load (and again when another tab changes it). */
    hydrated(state, action: PayloadAction<BagLine[]>) {
      state.lines = action.payload;
      state.status = "ready";
    },
    /** Adds `line.qty` pieces; if the variant is already in the bag, adds to that line (up to stock). */
    added(state, action: PayloadAction<BagLine>) {
      const line = action.payload;
      const existing = state.lines.find((l) => l.variantId === line.variantId);
      if (existing) {
        // Newer price, stock and photo win.
        Object.assign(existing, { ...line, qty: clampQty(existing.qty + line.qty, line.stock) });
      } else {
        state.lines.unshift({ ...line, qty: clampQty(line.qty, line.stock) });
      }
    },
    qtyChanged(state, action: PayloadAction<{ variantId: number; qty: number }>) {
      const line = state.lines.find((l) => l.variantId === action.payload.variantId);
      if (line) line.qty = clampQty(action.payload.qty, line.stock);
    },
    removed(state, action: PayloadAction<number>) {
      state.lines = state.lines.filter((l) => l.variantId !== action.payload);
    },
    /** Undo a remove: puts the line back where it was. */
    restored(state, action: PayloadAction<{ line: BagLine; index: number }>) {
      const { line, index } = action.payload;
      if (state.lines.some((l) => l.variantId === line.variantId)) return;
      state.lines.splice(Math.min(index, state.lines.length), 0, line);
    },
    cleared(state) {
      state.lines = [];
    },
  },
});

export const bagActions = bagSlice.actions;
export default bagSlice.reducer;

/** Pieces in the bag (2 of one dress + 1 top = 3). */
export const bagCount = (lines: BagLine[]) => lines.reduce((sum, l) => sum + l.qty, 0);

/** Totals in EGP. `savings` is what the sale takes off the old prices. */
export function bagTotals(lines: BagLine[]) {
  let subtotal = 0;
  let savings = 0;
  for (const l of lines) {
    subtotal += l.price * l.qty;
    if (l.compare_at_price != null && l.compare_at_price > l.price) savings += (l.compare_at_price - l.price) * l.qty;
  }
  return { subtotal, savings, count: bagCount(lines) };
}

/** Reads a saved bag, dropping anything that doesn't look like a line (old format, edited by hand). */
export function parseSavedBag(raw: string | null): BagLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (l): l is BagLine =>
        !!l &&
        typeof l === "object" &&
        typeof l.variantId === "number" &&
        typeof l.qty === "number" &&
        typeof l.price === "number" &&
        typeof l.slug === "string" &&
        !!l.color &&
        !!l.size,
    );
  } catch {
    return [];
  }
}
