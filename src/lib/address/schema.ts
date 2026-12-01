import * as yup from "yup";
import { isValidPhoneDigits } from "@/lib/auth/form";
import type { MessageKey } from "@/i18n/useTranslation";

// The address form's rules (react-hook-form + yupResolver), with messages that say how to fix it.
// The phone is its 10 national digits in the form ("1012345678"); send it with toLocalPhone().
// Governorate and area come from /api/locations/; the API and the database check them again.

type T = (key: MessageKey) => string;

const optional = (max: number, t: T) => yup.string().trim().max(max, t("address.errors.tooLong")).default("");

export const addressSchema = (t: T) =>
  yup.object({
    label: yup.mixed<"home" | "work">().oneOf(["home", "work"]).required(),
    governorate: yup.string().required(t("address.errors.governorate")),
    areaId: yup.string().required(t("address.errors.city")),
    street: yup.string().trim().required(t("address.errors.street")).min(5, t("address.errors.street")).max(200, t("address.errors.tooLong")),
    building: yup.string().trim().required(t("address.errors.building")).max(40, t("address.errors.tooLong")),
    floor: optional(20, t),
    apartment: optional(20, t),
    landmark: optional(200, t),
    recipientName: yup.string().trim().required(t("auth.errors.name")).min(2, t("auth.errors.name")).max(120, t("auth.errors.name")),
    phone: yup
      .string()
      .required(t("address.errors.phone"))
      .test("phone", t("auth.errors.phone"), (v) => !v || isValidPhoneDigits(v)),
    makeDefault: yup.boolean().default(true),
  });

export type AddressFormValues = yup.InferType<ReturnType<typeof addressSchema>>;
