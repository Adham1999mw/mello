import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { Typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import RichTextEditor from "./RichTextEditor";
import { type AdminSize, type SpecsForm } from "@/lib/admin/api";

export type SpecsErrors = Partial<Record<"fabric_weight_gsm" | "model_height_cm", string>>;

/** Checks the number fields. Returns translated messages per field. */
export function validateSpecs(specs: SpecsForm, t: ReturnType<typeof useTranslation>["t"]): SpecsErrors {
  const errors: SpecsErrors = {};
  const inRange = (value: string, min: number, max: number) => {
    if (value.trim() === "") return true;
    const n = Number(value);
    return Number.isInteger(n) && n >= min && n <= max;
  };
  if (!inRange(specs.fabric_weight_gsm, 1, 2000)) errors.fabric_weight_gsm = t("admin.specs.invalidWeight");
  if (!inRange(specs.model_height_cm, 120, 220)) errors.model_height_cm = t("admin.specs.invalidHeight");
  return errors;
}

/**
 * "Fabric, care & fit" fields of a product: fabric, weight, origin, care text,
 * the model's height and size, and an optional delivery note. Phone first: one column,
 * Arabic and English side by side from md.
 */
export default function SpecsEditor({
  specs,
  sizes,
  errors,
  onChange,
}: {
  specs: SpecsForm;
  sizes: AdminSize[];
  errors: SpecsErrors;
  onChange: (specs: SpecsForm) => void;
}) {
  const { t, locale } = useTranslation();
  const set = (patch: Partial<SpecsForm>) => onChange({ ...specs, ...patch });
  const digits = (value: string) => value.replace(/\D/g, "").slice(0, 4);

  return (
    <div className="flex flex-col gap-4">
      <Typography variant="bodySm" color="muted">
        {t("admin.specs.help")}
      </Typography>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label={t("admin.specs.fabricAr")}
          placeholder={t("admin.ph.fabricAr")}
          value={specs.fabric_ar}
          onChange={(e) => set({ fabric_ar: e.target.value })}
          helperText={t("admin.specs.fabricHelp")}
          slotProps={{ htmlInput: { dir: "rtl" } }}
        />
        <TextField
          label={t("admin.specs.fabricEn")}
          placeholder={t("admin.ph.fabricEn")}
          value={specs.fabric_en}
          onChange={(e) => set({ fabric_en: e.target.value })}
          slotProps={{ htmlInput: { dir: "ltr" } }}
        />
        <TextField
          label={t("admin.specs.weight")}
          placeholder={t("admin.ph.weight")}
          value={specs.fabric_weight_gsm}
          onChange={(e) => set({ fabric_weight_gsm: digits(e.target.value) })}
          error={Boolean(errors.fabric_weight_gsm)}
          helperText={errors.fabric_weight_gsm}
          slotProps={{ htmlInput: { inputMode: "numeric", dir: "ltr" } }}
        />
        <div className="hidden md:block" />
        <TextField
          label={t("admin.specs.originAr")}
          placeholder={t("admin.ph.originAr")}
          value={specs.origin_ar}
          onChange={(e) => set({ origin_ar: e.target.value })}
          slotProps={{ htmlInput: { dir: "rtl" } }}
        />
        <TextField
          label={t("admin.specs.originEn")}
          placeholder={t("admin.ph.originEn")}
          value={specs.origin_en}
          onChange={(e) => set({ origin_en: e.target.value })}
          slotProps={{ htmlInput: { dir: "ltr" } }}
        />
        <RichTextEditor
          label={t("admin.specs.careAr")}
          value={specs.care_ar}
          onChange={(html) => set({ care_ar: html })}
          dir="rtl"
        />
        <RichTextEditor
          label={t("admin.specs.careEn")}
          value={specs.care_en}
          onChange={(html) => set({ care_en: html })}
          dir="ltr"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label={t("admin.specs.modelHeight")}
          placeholder={t("admin.ph.modelHeight")}
          value={specs.model_height_cm}
          onChange={(e) => set({ model_height_cm: digits(e.target.value) })}
          error={Boolean(errors.model_height_cm)}
          helperText={errors.model_height_cm ?? t("admin.specs.modelHelp")}
          slotProps={{ htmlInput: { inputMode: "numeric", dir: "ltr" } }}
        />
        <TextField
          select
          label={t("admin.specs.modelSize")}
          value={specs.model_size_code}
          onChange={(e) => set({ model_size_code: e.target.value })}
        >
          <MenuItem value="">{t("admin.specs.noSize")}</MenuItem>
          {sizes.map((s) => (
            <MenuItem key={s.id} value={s.code}>
              {locale === "en" ? s.name_en : s.name_ar}
            </MenuItem>
          ))}
        </TextField>
        <RichTextEditor
          label={t("admin.specs.deliveryNoteAr")}
          value={specs.delivery_note_ar}
          onChange={(html) => set({ delivery_note_ar: html })}
          dir="rtl"
          helperText={t("admin.specs.deliveryNoteHelp")}
        />
        <RichTextEditor
          label={t("admin.specs.deliveryNoteEn")}
          value={specs.delivery_note_en}
          onChange={(html) => set({ delivery_note_en: html })}
          dir="ltr"
        />
      </div>
    </div>
  );
}
