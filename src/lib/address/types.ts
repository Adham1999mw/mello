// Delivery addresses and the places we deliver to, as the API sends them
// (src/pages/api/addresses/, src/pages/api/locations.ts). Safe to import in the browser.
// Money is EGP.

export type AddressLabel = "home" | "work";

export type Localized = { ar: string; en: string };

/** An area inside a governorate, with its delivery fee. */
export type Area = { id: number; name: Localized; fee: number };

/** A governorate and the areas we deliver to in it. */
export type Governorate = { id: number; code: string; name: Localized; areas: Area[] };

/** GET /api/locations/ */
export type Locations = { governorates: Governorate[] };

/** One of her saved addresses. */
export type Address = {
  id: number;
  label: AddressLabel;
  recipient_name: string;
  /** "01012345678". */
  phone: string;
  governorate: { code: string; name: Localized | null };
  /** null for an address saved before areas existed (she is asked to pick one). */
  area: { id: number; name: Localized } | null;
  street: string;
  building: string | null;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
  is_default: boolean;
  /** The area's delivery fee; null when there is no area or we stopped delivering there. */
  shipping_fee: number | null;
};

/** What the form sends (POST / PUT /api/addresses/). */
export type AddressInput = {
  label: AddressLabel;
  area_id: number;
  recipient_name: string;
  phone: string;
  street: string;
  building: string;
  floor: string | null;
  apartment: string | null;
  landmark: string | null;
};

export type SaveAddressBody = { address: AddressInput; makeDefault?: boolean };

/** Error codes the addresses API sends back as `{ error }`. */
export type AddressErrorCode =
  | "method_not_allowed"
  | "invalid_address"
  | "invalid_area"
  | "not_found"
  | "not_authenticated"
  | "server_error";
