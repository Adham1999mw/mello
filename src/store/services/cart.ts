import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import type {
  AddToCartResult,
  Cart,
  CartErrorCode,
  PromoErrorCode,
  RemoveFromCartResult,
  SetCartQtyResult,
} from "@/lib/cart/types";
import { useGuestBagCount } from "@/lib/cart/guest";
import { useCustomer } from "../hooks";
import type { RootState } from "../store";
import { api } from "./api";

/**
 * RTK Query hooks for the shopping bag. They call our API routes (src/pages/api/cart/).
 *
 *   const { cart, isLoading } = useCart();             // the bag page; null when signed out
 *   const count = useCartCount();                      // header badge; 0 when signed out
 *   const [add] = useAddToCartMutation();              await add({ sku, qty: 2 }).unwrap();
 *   const [setQty] = useSetCartQtyMutation();          setQty({ sku, qty: 3 });   // 0 removes
 *   const [remove] = useRemoveFromCartMutation();      remove({ sku });
 *
 * Prices, totals and the delivery fee are worked out only on the server: after every change
 * (add, quantity, remove, another delivery address) the bag is loaded again from GET /api/cart/.
 * The browser never adds anything up. While that is on its way the page shows the bag as busy.
 * The badge takes the new count from the change's answer.
 * Errors: cartErrorCode(error) → "out_of_stock", "not_authenticated", ... (CartErrorCode).
 *
 * The queries are cached per account (their argument is the user id), so after signing out
 * and in as someone else, the badge and the bag never show the previous person's pieces.
 */

/** The error code our API sent (`{ error }`), or "server_error" for anything else. */
export function cartErrorCode(error: unknown): CartErrorCode {
  const data = (error as FetchBaseQueryError | undefined)?.data as { error?: CartErrorCode } | undefined;
  return data?.error ?? "server_error";
}

/** The bag (GET /api/cart/): loaded again after every change, for its prices and fees. */
export const BAG = { type: "Cart" as const, id: "BAG" };
const BAG_ON_SUCCESS = (result: unknown) => (result ? [BAG] : []);

const userIdOf = (getState: () => unknown) => (getState() as RootState).auth.user?.id ?? null;

export const cartApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCart: build.query<Cart, string>({
      query: () => "cart/",
      providesTags: [BAG],
    }),

    getCartCount: build.query<number, string>({
      query: () => "cart/count/",
      transformResponse: (res: { count: number }) => res.count,
      providesTags: [{ type: "Cart", id: "COUNT" }],
    }),

    addToCart: build.mutation<AddToCartResult, { sku: string; qty?: number }>({
      query: (body) => ({ url: "cart/items/", method: "POST", body }),
      onQueryStarted: (_arg, api) => storeCount(api),
      invalidatesTags: BAG_ON_SUCCESS,
    }),

    setCartQty: build.mutation<SetCartQtyResult, { sku: string; qty: number }>({
      query: (body) => ({ url: "cart/items/", method: "PATCH", body }),
      onQueryStarted: (_arg, api) => storeCount(api),
      // Also on failure: stock or availability changed under her, so show the truth.
      invalidatesTags: [BAG],
    }),

    // Her promo code: kept on the server; the bag loads again with its discount (worked out there).
    applyPromo: build.mutation<{ code: string }, string>({
      query: (code) => ({ url: "cart/promo/", method: "POST", body: { code } }),
      invalidatesTags: (result) => (result ? [BAG] : []),
    }),
    removePromo: build.mutation<void, void>({
      query: () => ({ url: "cart/promo/", method: "DELETE" }),
      invalidatesTags: [BAG],
    }),

    removeFromCart: build.mutation<RemoveFromCartResult, { sku: string }>({
      query: ({ sku }) => ({ url: `cart/items/?sku=${encodeURIComponent(sku)}`, method: "DELETE" }),
      onQueryStarted: (_arg, api) => storeCount(api),
      invalidatesTags: BAG_ON_SUCCESS,
    }),
  }),
});

/** The header badge takes the count from the answer (no extra request for it). */
async function storeCount({
  dispatch,
  getState,
  queryFulfilled,
}: {
  dispatch: (action: unknown) => unknown;
  getState: () => unknown;
  queryFulfilled: Promise<{ data: { cartCount: number } }>;
}) {
  const userId = userIdOf(getState);
  try {
    const { data } = await queryFulfilled;
    if (userId) dispatch(cartApi.util.upsertQueryData("getCartCount", userId, data.cartCount));
  } catch {
    // The caller shows the error (cartErrorCode).
  }
}

export const {
  useGetCartQuery,
  useGetCartCountQuery,
  useAddToCartMutation,
  useSetCartQtyMutation,
  useRemoveFromCartMutation,
  useApplyPromoMutation,
  useRemovePromoMutation,
} = cartApi;

/** The error code of a promo request ("promo_expired", ...), or "server_error". */
export function promoErrorCode(error: unknown): PromoErrorCode {
  return ((error as { data?: { error?: PromoErrorCode } } | undefined)?.data?.error ?? "server_error") as PromoErrorCode;
}

/**
 * The signed-in customer's bag. `cart` is null while signed out (or still loading);
 * `signedOut` tells the page to show "Sign in to see your bag".
 */
export function useCart() {
  const { status, user } = useCustomer();
  const query = useGetCartQuery(user?.id ?? "", { skip: !user });
  return {
    cart: user ? (query.currentData ?? null) : null,
    signedOut: status === "signedOut",
    isLoading: status === "loading" || (!!user && query.isLoading),
    isError: query.isError,
    /** Loading it again after a change (prices and fees from the server). */
    isFetching: !!user && query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}

/** Pieces in the bag, for the header badge. Signed out: the pieces waiting in this browser. */
export function useCartCount(): number {
  const { user } = useCustomer();
  const guest = useGuestBagCount();
  const { currentData } = useGetCartCountQuery(user?.id ?? "", { skip: !user });
  return user ? (currentData ?? 0) : guest;
}
