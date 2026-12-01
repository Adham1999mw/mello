import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { summarize, withQuantity } from "@/lib/cart/totals";
import type {
  AddToCartResult,
  Cart,
  CartErrorCode,
  RemoveFromCartResult,
  SetCartQtyResult,
} from "@/lib/cart/types";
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
 * − / + and Remove change the page at once (optimistic) and go back if the server says no.
 * Every answer carries the new count, so the badge updates without asking again.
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

const userIdOf = (getState: () => unknown) => (getState() as RootState).auth.user?.id ?? null;

export const cartApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCart: build.query<Cart, string>({
      query: () => "cart/",
      providesTags: [{ type: "Cart", id: "BAG" }],
    }),

    getCartCount: build.query<number, string>({
      query: () => "cart/count/",
      transformResponse: (res: { count: number }) => res.count,
      providesTags: [{ type: "Cart", id: "COUNT" }],
    }),

    addToCart: build.mutation<AddToCartResult, { sku: string; qty?: number }>({
      query: (body) => ({ url: "cart/items/", method: "POST", body }),
      async onQueryStarted(_arg, { dispatch, getState, queryFulfilled }) {
        const userId = userIdOf(getState);
        try {
          const { data } = await queryFulfilled;
          if (userId) dispatch(cartApi.util.upsertQueryData("getCartCount", userId, data.cartCount));
        } catch {
          // The caller shows the error (cartErrorCode).
        }
      },
      // A new piece: the bag page (if open) loads again to get its photo, name and price.
      invalidatesTags: (result) => (result ? [{ type: "Cart", id: "BAG" }] : []),
    }),

    setCartQty: build.mutation<SetCartQtyResult, { sku: string; qty: number }>({
      query: (body) => ({ url: "cart/items/", method: "PATCH", body }),
      async onQueryStarted({ sku, qty }, { dispatch, getState, queryFulfilled }) {
        const userId = userIdOf(getState);
        if (!userId) return;
        const undo = applyToBag(dispatch, userId, (cart) =>
          summarize(
            cart.lines.flatMap((line) =>
              line.sku !== sku ? [line] : qty <= 0 ? [] : [withQuantity(line, Math.min(qty, line.maxQuantity))],
            ),
          ),
        );
        try {
          const { data } = await queryFulfilled;
          dispatch(cartApi.util.upsertQueryData("getCartCount", userId, data.cartCount));
          // The server capped it at a lower stock than we knew: show its number.
          if (data.item.quantity > 0) {
            applyToBag(dispatch, userId, (cart) =>
              summarize(
                cart.lines.map((line) =>
                  line.sku === sku && line.quantity !== data.item.quantity
                    ? withQuantity({ ...line, stock: data.item.stock }, data.item.quantity)
                    : line,
                ),
              ),
            );
          }
        } catch {
          undo();
          // Stock or availability changed under her: load the bag again to show the truth.
          dispatch(api.util.invalidateTags([{ type: "Cart", id: "BAG" }]));
        }
      },
    }),

    removeFromCart: build.mutation<RemoveFromCartResult, { sku: string }>({
      query: ({ sku }) => ({ url: `cart/items/?sku=${encodeURIComponent(sku)}`, method: "DELETE" }),
      async onQueryStarted({ sku }, { dispatch, getState, queryFulfilled }) {
        const userId = userIdOf(getState);
        if (!userId) return;
        const undo = applyToBag(dispatch, userId, (cart) => summarize(cart.lines.filter((line) => line.sku !== sku)));
        try {
          const { data } = await queryFulfilled;
          dispatch(cartApi.util.upsertQueryData("getCartCount", userId, data.cartCount));
        } catch {
          undo();
        }
      },
    }),
  }),
});

/** Changes the cached bag at once (and the badge with it). Returns a function that puts both back. */
function applyToBag(
  dispatch: (action: unknown) => unknown,
  userId: string,
  change: (cart: Cart) => Cart,
): () => void {
  let nextCount: number | null = null;
  const bag = dispatch(
    cartApi.util.updateQueryData("getCart", userId, (draft) => {
      const next = change(draft as Cart);
      nextCount = next.count;
      return next;
    }),
  ) as { undo: () => void };
  const count = dispatch(
    cartApi.util.updateQueryData("getCartCount", userId, (draft) => (nextCount ?? draft) as number),
  ) as { undo: () => void };
  return () => {
    bag.undo();
    count.undo();
  };
}

export const {
  useGetCartQuery,
  useGetCartCountQuery,
  useAddToCartMutation,
  useSetCartQtyMutation,
  useRemoveFromCartMutation,
} = cartApi;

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
    error: query.error,
    refetch: query.refetch,
  };
}

/** Pieces in the bag, for the header badge. 0 while signed out or loading. */
export function useCartCount(): number {
  const { user } = useCustomer();
  const { currentData } = useGetCartCountQuery(user?.id ?? "", { skip: !user });
  return user ? (currentData ?? 0) : 0;
}
