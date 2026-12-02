import type { Order, OrderErrorCode, OrderListItem, PlaceOrderBody } from "@/lib/orders/types";
import { useCustomer } from "../hooks";
import { api } from "./api";

/**
 * Orders (/api/orders/). The browser only sends the courier notes and shows what comes back:
 * the address, prices, delivery fee, total and dates are all worked out by the database.
 *
 *   const [placeOrder, { isLoading }] = usePlaceOrderMutation();
 *   const order = await placeOrder({ notes }).unwrap();     // { number: "N-10001", total, ... }
 *   const { order } = useOrder("N-10001");                  // "Order placed", the order page
 *   const { orders } = useMyOrders();                       // "My orders"
 *   const [cancelOrder] = useCancelOrderMutation();          // only while order.canCancel
 *   await cancelOrder({ number: "N-10001" }).unwrap();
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
        { type: "Order", id: "LIST" },
      ],
    }),

    getOrder: build.query<Order, { number: string; userId: string }>({
      query: ({ number }) => `orders/${encodeURIComponent(number)}/`,
      transformResponse: (res: { order: Order }) => res.order,
      providesTags: (_r, _e, { number }) => [{ type: "Order", id: number }],
    }),

    listOrders: build.query<OrderListItem[], { userId: string }>({
      query: () => "orders/",
      transformResponse: (res: { orders: OrderListItem[] }) => res.orders,
      providesTags: [{ type: "Order", id: "LIST" }],
    }),

    /** She cancels her order (only while order.canCancel). Returns the order, now cancelled. */
    cancelOrder: build.mutation<Order, { number: string }>({
      query: ({ number }) => ({ url: `orders/${encodeURIComponent(number)}/cancel/`, method: "POST" }),
      transformResponse: (res: { order: Order }) => res.order,
      // Also on failure (409 not_cancellable: the store confirmed it meanwhile): show it as it is now.
      invalidatesTags: (_r, _e, { number }) => [
        { type: "Order", id: number },
        { type: "Order", id: "LIST" },
      ],
    }),
  }),
});

export const { usePlaceOrderMutation, useGetOrderQuery, useListOrdersQuery, useCancelOrderMutation } = ordersApi;

/** Her orders, newest first. `orders` is null while loading or signed out. */
export function useMyOrders() {
  const { user } = useCustomer();
  const query = useListOrdersQuery({ userId: user?.id ?? "" }, { skip: !user, refetchOnMountOrArgChange: 30 });
  return {
    orders: user ? (query.currentData ?? null) : null,
    isError: query.isError,
    refetch: query.refetch,
  };
}

/** One of her orders. `order` is null while loading, signed out or not found. */
export function useOrder(number: string | null) {
  const { status, user } = useCustomer();
  const query = useGetOrderQuery({ number: number ?? "", userId: user?.id ?? "" }, { skip: !user || !number, refetchOnMountOrArgChange: 30 });
  return {
    order: user ? (query.currentData ?? null) : null,
    isLoading: status === "loading" || (!!user && !!number && query.isLoading),
    notFound: !number || status === "signedOut" || query.isError,
  };
}
