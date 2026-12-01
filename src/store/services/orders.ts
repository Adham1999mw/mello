import type { Order, OrderErrorCode, PlaceOrderBody } from "@/lib/orders/types";
import { useCustomer } from "../hooks";
import { api } from "./api";

/**
 * Orders (/api/orders/). The browser only sends the courier notes and shows what comes back:
 * the address, prices, delivery fee, total and dates are all worked out by the database.
 *
 *   const [placeOrder, { isLoading }] = usePlaceOrderMutation();
 *   const order = await placeOrder({ notes }).unwrap();     // { number: "N-10001", total, ... }
 *   const { order } = useOrder("N-10001");                  // the "Order placed" page
 *
 * Placing an order empties the ordered pieces from her bag, so the bag and its count load again.
 */

export function orderErrorCode(error: unknown): OrderErrorCode {
  return ((error as { data?: { error?: OrderErrorCode } } | undefined)?.data?.error ?? "server_error") as OrderErrorCode;
}

export const ordersApi = api.injectEndpoints({
  endpoints: (build) => ({
    placeOrder: build.mutation<Order, PlaceOrderBody>({
      query: (body) => ({ url: "orders/", method: "POST", body }),
      transformResponse: (res: { order: Order }) => res.order,
      // Also on failure: stock, prices or her address changed, so show the bag as it is now.
      invalidatesTags: [
        { type: "Cart", id: "BAG" },
        { type: "Cart", id: "COUNT" },
      ],
    }),

    getOrder: build.query<Order, { number: string; userId: string }>({
      query: ({ number }) => `orders/${encodeURIComponent(number)}/`,
      transformResponse: (res: { order: Order }) => res.order,
      providesTags: (_r, _e, { number }) => [{ type: "Order", id: number }],
    }),
  }),
});

export const { usePlaceOrderMutation, useGetOrderQuery } = ordersApi;

/** One of her orders. `order` is null while loading, signed out or not found. */
export function useOrder(number: string | null) {
  const { status, user } = useCustomer();
  const query = useGetOrderQuery({ number: number ?? "", userId: user?.id ?? "" }, { skip: !user || !number });
  return {
    order: user ? (query.currentData ?? null) : null,
    isLoading: status === "loading" || (!!user && !!number && query.isLoading),
    notFound: !number || status === "signedOut" || query.isError,
  };
}
