import type { Address, AddressErrorCode, Locations, SaveAddressBody } from "@/lib/address/types";
import type { RootState } from "../store";
import { useAppSelector, useCustomer } from "../hooks";
import { api } from "./api";
import { BAG } from "./cart";

/**
 * Her delivery addresses (/api/addresses/) and the places we deliver to (/api/locations/).
 *
 *   const { data } = useGetLocationsQuery();                 // governorates → areas (with fees)
 *   const { addresses, defaultAddress, save, remove, makeDefault } = useAddresses();
 *   const saved = await save({ address, makeDefault: true }, id);   // id left out = new
 *
 * Every change answers with her addresses (they go straight into the cache, no new request for
 * them), and the bag is loaded again from GET /api/cart/ for its delivery fee (worked out on the
 * server; nothing is added up here).
 * The list is cached per account (its argument is the user id).
 */

/** What every address change answers with (src/lib/cart/load.ts). */
type AddressChange = { addresses: Address[] };
const LIST = { type: "Address" as const, id: "LIST" };

/** Puts the server's list of addresses in the cache. */
async function storeChange({
  dispatch,
  getState,
  queryFulfilled,
}: {
  dispatch: (action: unknown) => unknown;
  getState: () => unknown;
  queryFulfilled: Promise<{ data: AddressChange }>;
}) {
  const userId = (getState() as RootState).auth.user?.id;
  try {
    const { data } = await queryFulfilled;
    if (!userId) return;
    dispatch(addressesApi.util.upsertQueryData("getAddresses", userId, data.addresses));
  } catch {
    // The caller shows the error (addressErrorCode).
  }
}

export function addressErrorCode(error: unknown): AddressErrorCode {
  return ((error as { data?: { error?: AddressErrorCode } } | undefined)?.data?.error ?? "server_error") as AddressErrorCode;
}

export const addressesApi = api.injectEndpoints({
  endpoints: (build) => ({
    getLocations: build.query<Locations, void>({
      query: () => "locations/",
      // Fees change rarely; keep them for the visit.
      keepUnusedDataFor: 30 * 60,
    }),

    getAddresses: build.query<Address[], string>({
      query: () => "addresses/",
      transformResponse: (res: { addresses: Address[] }) => res.addresses,
      providesTags: [LIST],
    }),

    saveAddress: build.mutation<AddressChange & { address: Address }, { body: SaveAddressBody; id?: number }>({
      query: ({ body, id }) => ({ url: id ? `addresses/${id}/` : "addresses/", method: id ? "PUT" : "POST", body }),
      onQueryStarted: (_arg, api) => storeChange(api),
      // Her delivery fee may have changed: load the bag again.
      invalidatesTags: (result) => (result ? [BAG] : []),
    }),

    deleteAddress: build.mutation<AddressChange, number>({
      query: (id) => ({ url: `addresses/${id}/`, method: "DELETE" }),
      onQueryStarted: (_arg, api) => storeChange(api),
      // Her delivery fee may have changed: load the bag again.
      invalidatesTags: (result) => (result ? [BAG] : []),
    }),

    setDefaultAddress: build.mutation<AddressChange, number>({
      query: (id) => ({ url: `addresses/${id}/default/`, method: "POST" }),
      onQueryStarted: (_arg, api) => storeChange(api),
      // Her delivery fee may have changed: load the bag again.
      invalidatesTags: (result) => (result ? [BAG] : []),
    }),
  }),
});

export const {
  useGetLocationsQuery,
  useGetAddressesQuery,
  useSaveAddressMutation,
  useDeleteAddressMutation,
  useSetDefaultAddressMutation,
} = addressesApi;

const NONE: Address[] = [];

/** Her saved addresses (signed in only; empty for guests). */
/**
 * `load: false`: don't ask for the list (GET /api/addresses/); use it only if it's already
 * loaded. The bag and checkout show the default address from GET /api/cart/ and load the list
 * only when she taps "Change address".
 */
export function useAddresses({ load = true }: { load?: boolean } = {}) {
  const { status, user } = useCustomer();
  const query = useGetAddressesQuery(user?.id ?? "", { skip: !user || !load });
  // Without loading: whatever is already in the cache (or nothing).
  const cached = useAppSelector((state) => (user ? addressesApi.endpoints.getAddresses.select(user.id)(state).data : undefined));
  // One shared save state, so the sheet's Save button sees the form inside it saving.
  const [saveAddress, saving] = useSaveAddressMutation({ fixedCacheKey: "save-address" });
  const [deleteAddress] = useDeleteAddressMutation();
  const [setDefault] = useSetDefaultAddressMutation();
  const addresses = user ? ((load ? query.currentData : cached) ?? NONE) : NONE;

  return {
    addresses,
    defaultAddress: addresses.find((a) => a.is_default) ?? null,
    /** The list is known (signed out counts as known: no addresses). */
    ready: status === "signedOut" || (!!user && (load ? !query.isLoading : true)),
    /** The list was loaded (in this visit). */
    known: !!user && (load ? query.currentData !== undefined : cached !== undefined),
    isError: query.isError,
    saving: saving.isLoading,
    /** The saved address (names and fee filled in by the server). */
    save: (body: SaveAddressBody, id?: number) => saveAddress({ body, id }).unwrap().then((res) => res.address),
    remove: (id: number) => deleteAddress(id).unwrap().then(() => undefined),
    makeDefault: (id: number) => setDefault(id).unwrap().then(() => undefined),
  };
}
