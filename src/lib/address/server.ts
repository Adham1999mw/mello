// Server code for the addresses and locations API routes (src/pages/api/addresses/, locations.ts).
import type { NextApiResponse } from "next";
import type { Database } from "@/lib/supabase/database.types";
import type { Address, AddressErrorCode, AddressInput } from "./types";

const STATUS: Record<AddressErrorCode, number> = {
  method_not_allowed: 405,
  invalid_address: 400,
  invalid_area: 400,
  not_found: 404,
  not_authenticated: 401,
  server_error: 500,
};

export function sendAddressError(res: NextApiResponse, code: AddressErrorCode) {
  res.setHeader("Cache-Control", "private, no-store");
  res.status(STATUS[code]).json({ error: code });
}

/** Maps a Supabase error from the address functions (their message is our code). */
export function sendAddressDbError(res: NextApiResponse, fn: string, error: { message?: string; code?: string }) {
  const msg = error.message ?? "";
  let code: AddressErrorCode = "server_error";
  if (msg === "not_authenticated" || error.code === "PGRST301" || error.code === "42501") code = "not_authenticated";
  else if (msg === "invalid_area") code = "invalid_area";
  else if (msg === "not_found") code = "not_found";
  // invalid_label, or a table check (phone format, lengths): the form sent something wrong.
  else if (msg === "invalid_label" || error.code === "23514" || error.code === "22001") code = "invalid_address";
  if (code === "server_error") console.error(`${fn} failed`, error.code, error.message);
  sendAddressError(res, code);
}

type AddressRow = Database["public"]["Functions"]["my_addresses"]["Returns"][number];

/** A my_addresses() row as the API sends it. */
export function toAddress(row: AddressRow): Address {
  return {
    id: row.id,
    label: row.label === "work" ? "work" : "home",
    recipient_name: row.recipient_name,
    phone: row.phone,
    governorate: {
      code: row.governorate,
      name: row.governorate_name_en && row.governorate_name_ar ? { en: row.governorate_name_en, ar: row.governorate_name_ar } : null,
    },
    area:
      row.area_id != null && row.area_name_en && row.area_name_ar
        ? { id: row.area_id, name: { en: row.area_name_en, ar: row.area_name_ar } }
        : null,
    street: row.street,
    building: row.building,
    floor: row.floor,
    apartment: row.apartment,
    landmark: row.landmark,
    is_default: row.is_default,
    shipping_fee: row.shipping_fee == null ? null : Number(row.shipping_fee),
  };
}

const str = (v: unknown, max: number, required: boolean): string | null | undefined => {
  if (v == null || v === "") return required ? undefined : null;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (!s) return required ? undefined : null;
  return s.length <= max ? s : undefined;
};

/**
 * The address from a request body ({ address, makeDefault }), checked, or null when something
 * is missing or wrong. The database checks again (phone format, lengths, the area exists).
 */
export function readAddressBody(body: unknown): { address: AddressInput; makeDefault: boolean } | null {
  const b = (body ?? {}) as { address?: Record<string, unknown>; makeDefault?: unknown };
  const a = b.address ?? {};
  const label = a.label === "home" || a.label === "work" ? a.label : null;
  const areaId = typeof a.area_id === "number" && Number.isInteger(a.area_id) && a.area_id > 0 ? a.area_id : null;
  const phone = typeof a.phone === "string" && /^01[0125][0-9]{8}$/.test(a.phone) ? a.phone : null;
  const recipient = str(a.recipient_name, 120, true);
  const street = str(a.street, 200, true);
  const building = str(a.building, 40, true);
  const floor = str(a.floor, 20, false);
  const apartment = str(a.apartment, 20, false);
  const landmark = str(a.landmark, 200, false);
  if (!label || !areaId || !phone || !recipient || !street || !building) return null;
  if (floor === undefined || apartment === undefined || landmark === undefined) return null;
  return {
    address: { label, area_id: areaId, recipient_name: recipient, phone, street, building, floor, apartment, landmark },
    makeDefault: b.makeDefault === true,
  };
}
