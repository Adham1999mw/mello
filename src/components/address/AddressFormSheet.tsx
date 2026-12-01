import { useMemo, useState, type ReactNode } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button, Checkbox, ChipGroup, FieldMessage, PhoneField, PickerField, Sheet, TextField, Typography, cn, toast } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { addressSchema, type AddressFormValues } from "@/lib/address/schema";
import type { Address, AddressLabel } from "@/lib/address/types";
import { phoneDigits, toLocalPhone } from "@/lib/auth/form";
import { useCustomer } from "@/store/hooks";
import { addressErrorCode, useAddresses, useGetLocationsQuery } from "@/store/services/addresses";

/**
 * The delivery address form in a Sheet (bottom sheet on phones, a centered window from md).
 * Design: "Needle Address Form", only the fields she fills in (no map, no location button).
 *
 *   1 · Where should we deliver?   Home / Work, governorate, area (both from /api/locations/;
 *                                  the fee shows only in the bag's summary), street,
 *                                  building / floor / apartment, landmark (optional)
 *   2 · Who will receive it?       full name, mobile (+20), "Make this my default address"
 *
 * Errors show after she leaves a field or presses Save, and say how to fix it. Save is pinned in
 * the footer. Saves to her account (/api/addresses/); the bag reloads with the new delivery fee.
 *
 *   <AddressFormSheet open={open} onClose={close} address={editing} onSaved={(a) => ...} />
 * Keep it mounted and switch `open` (the Sheet animates); the form resets each time it opens.
 */
export default function AddressFormSheet({
  open,
  onClose,
  address,
  onSaved,
  isOnly,
}: {
  open: boolean;
  onClose: () => void;
  /** The address to edit; null/undefined adds a new one. */
  address?: Address | null;
  onSaved?: (address: Address) => void;
  /**
   * This is (or will be) her only address, so it is the default: the "Make this my default"
   * box is hidden. The caller knows (the bag: no default address yet). Left out: worked out
   * from her list if it's already loaded. The form itself never loads the list.
   */
  isOnly?: boolean;
}) {
  const { t } = useTranslation();
  const { saving } = useAddresses({ load: false });
  const formId = "address-form";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={address ? t("address.sheet.edit") : t("address.sheet.add")}
      titleId="address-sheet-title"
      footer={
        <div className="grid gap-2">
          <Button type="submit" form={formId} shape="field" fullWidth loading={saving}>
            {saving ? t("address.saving") : t("address.save")}
          </Button>
          <Typography variant="caption" color="muted" className="text-center">
            {t("address.savedNote")}
          </Typography>
        </div>
      }
    >
      {/* `key`: a fresh form for every address (and every time it opens). */}
      {open && <AddressForm key={address?.id ?? "new"} id={formId} address={address ?? null} onDone={onClose} onSaved={onSaved} isOnly={isOnly} />}
    </Sheet>
  );
}

function AddressForm({
  id,
  address,
  onDone,
  onSaved,
  isOnly,
}: {
  id: string;
  address: Address | null;
  onDone: () => void;
  onSaved?: (address: Address) => void;
  isOnly?: boolean;
}) {
  const { t, locale } = useTranslation();
  const { profile } = useCustomer();
  const { addresses, known, save } = useAddresses({ load: false });
  const locations = useGetLocationsQuery();
  const schema = useMemo(() => addressSchema(t), [t]);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Her only address is the default whatever the box says.
  const onlyOne =
    isOnly ??
    (known && (addresses.length === 0 || (addresses.length === 1 && address?.id === addresses[0].id)));

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues>({
    resolver: yupResolver(schema),
    mode: "onTouched",
    defaultValues: address
      ? {
          label: address.label,
          governorate: address.governorate.code,
          // An old address without an area: she picks one again.
          areaId: address.area ? String(address.area.id) : "",
          street: address.street,
          building: address.building ?? "",
          floor: address.floor ?? "",
          apartment: address.apartment ?? "",
          landmark: address.landmark ?? "",
          recipientName: address.recipient_name,
          phone: phoneDigits(address.phone),
          makeDefault: address.is_default,
        }
      : {
          label: "home",
          governorate: "",
          areaId: "",
          street: "",
          building: "",
          floor: "",
          apartment: "",
          landmark: "",
          recipientName: profile?.full_name ?? "",
          phone: profile?.phone ? phoneDigits(profile.phone) : "",
          makeDefault: true,
        },
  });

  const governorateCode = useWatch({ control, name: "governorate" });
  const governorates = locations.data?.governorates ?? [];
  // Search finds a place by its name in either language.
  const other = locale === "ar" ? "en" : "ar";
  const governorate = governorates.find((g) => g.code === governorateCode);

  async function submit(values: AddressFormValues) {
    setSaveError(null);
    const empty = (v: string | undefined) => (v && v.trim() ? v.trim() : null);
    try {
      const saved = await save(
        {
          address: {
            label: values.label as AddressLabel,
            area_id: Number(values.areaId),
            recipient_name: values.recipientName.trim(),
            phone: toLocalPhone(values.phone),
            street: values.street.trim(),
            building: values.building.trim(),
            floor: empty(values.floor),
            apartment: empty(values.apartment),
            landmark: empty(values.landmark),
          },
          makeDefault: onlyOne || values.makeDefault,
        },
        address?.id,
      );
      toast.success({ title: t("address.saved") });
      onSaved?.(saved);
      onDone();
    } catch (error) {
      const code = addressErrorCode(error);
      setSaveError(t(code === "invalid_area" ? "address.errors.areaGone" : code === "not_authenticated" ? "address.errors.signIn" : "address.errors.save"));
    }
  }

  if (locations.isError) {
    return (
      <div className="grid justify-items-start gap-3 py-6">
        <Typography variant="body" color="muted">
          {t("address.errors.locations")}
        </Typography>
        <Button variant="outline" onClick={() => locations.refetch()}>
          {t("bag.error.retry")}
        </Button>
      </div>
    );
  }

  return (
    <form id={id} noValidate onSubmit={handleSubmit(submit)} aria-busy={isSubmitting} className="grid gap-[18px]">
      {saveError && (
        <FieldMessage tone="error" className="rounded-field bg-danger/[0.06] px-4 py-3">
          {saveError}
        </FieldMessage>
      )}

      <Step n={1}>{t("address.where")}</Step>

      <Controller
        name="label"
        control={control}
        render={({ field }) => (
          <ChipGroup<AddressLabel>
            label={t("address.fields.label")}
            value={field.value as AddressLabel}
            onChange={field.onChange}
            options={[
              { value: "home", label: t("address.labels.home"), icon: <HomeIcon /> },
              { value: "work", label: t("address.labels.work"), icon: <WorkIcon /> },
            ]}
          />
        )}
      />

      {/* Governorate and area side by side, as in the design (fine down to 360px). The area list
          is the chosen governorate's; picking another governorate clears the area. */}
      <div className="grid grid-cols-2 items-start gap-3">
        <Controller
          name="governorate"
          control={control}
          render={({ field, fieldState }) => (
            <PickerField
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(value) => {
                field.onChange(value);
                setValue("areaId", "", { shouldValidate: false });
              }}
              label={t("address.fields.governorate")}
              placeholder={locations.isLoading ? t("address.fields.loading") : t("address.fields.choose")}
              disabled={locations.isLoading}
              options={governorates.map((g) => ({ value: g.code, label: g.name[locale], keywords: g.name[other] }))}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          name="areaId"
          control={control}
          render={({ field, fieldState }) => (
            <PickerField
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={field.onChange}
              label={t("address.fields.city")}
              placeholder={t("address.fields.choose")}
              disabled={!governorate}
              options={(governorate?.areas ?? []).map((a) => ({
                value: String(a.id),
                label: a.name[locale],
                keywords: a.name[other],
              }))}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>

      <Controller
        name="street"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label={t("address.fields.street")}
            placeholder={t("address.fields.streetPlaceholder")}
            autoComplete="address-line1"
            error={fieldState.error?.message}
          />
        )}
      />

      <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-3">
        <Controller
          name="building"
          control={control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label={t("address.fields.building")}
              placeholder={t("address.fields.buildingPlaceholder")}
              invalid={Boolean(fieldState.error)}
            />
          )}
        />
        <Controller
          name="floor"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field} label={t("address.fields.floor")} placeholder={t("address.fields.floorPlaceholder")} inputMode="numeric" invalid={Boolean(fieldState.error)} />
          )}
        />
        <Controller
          name="apartment"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field} label={t("address.fields.apartment")} placeholder={t("address.fields.apartmentPlaceholder")} inputMode="numeric" invalid={Boolean(fieldState.error)} />
          )}
        />
      </div>
      {/* The three short fields share one message line, under the row. */}
      {errors.building?.message && (
        <FieldMessage tone="error" className="-mt-3">
          {errors.building.message}
        </FieldMessage>
      )}

      <Controller
        name="landmark"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label={t("address.fields.landmark")}
            placeholder={t("address.fields.landmarkPlaceholder")}
            optional
            error={fieldState.error?.message}
          />
        )}
      />

      <Step n={2} className="mt-3">
        {t("address.who")}
      </Step>

      <Controller
        name="recipientName"
        control={control}
        render={({ field, fieldState }) => (
          <TextField {...field} label={t("address.fields.recipient")} placeholder={t("auth.fields.namePlaceholder")} autoComplete="name" autoCapitalize="words" error={fieldState.error?.message} />
        )}
      />
      <Controller
        name="phone"
        control={control}
        render={({ field, fieldState }) => (
          <PhoneField {...field} label={t("address.fields.phone")} hint={t("address.fields.phoneHint")} error={fieldState.error?.message} />
        )}
      />

      {/* The first address is always the default, so the box only shows when there is a choice. */}
      {!onlyOne && <Checkbox label={t("address.fields.makeDefault")} {...register("makeDefault")} />}
    </form>
  );
}

/** "① Where should we deliver?": a numbered burgundy dot and the question in the display face. */
function Step({ n, children, className }: { n: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-burgundy text-sm text-champagne">
        {n}
      </span>
      <Typography variant="h3" as="h3">
        {children}
      </Typography>
    </div>
  );
}

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5 } as const;

function HomeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 10.5 12 4l8 6.5V20H4z" strokeLinejoin="round" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

function WorkIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg {...iconProps}>
      <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="2.3" />
    </svg>
  );
}

export { PinIcon };
