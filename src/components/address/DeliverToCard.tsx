import { useState } from "react";
import { Button, FieldMessage, Typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { Address } from "@/lib/address/types";
import AddressFormSheet, { PinIcon } from "./AddressFormSheet";
import AddressPickerSheet from "./AddressPickerSheet";
import AddressSummary from "./AddressSummary";

/**
 * The bag's "Deliver to" card, above the order summary.
 *   No address yet: a dashed "Add a delivery address · Needed before checkout" card; tapping it
 *                   opens the address form.
 *   Saved:          her default address with Change (all her addresses: pick another, edit, add).
 * The default address comes with the bag (GET /api/cart/ → delivery.address); her list
 * (GET /api/addresses/) is loaded only when she taps Change. If we no longer deliver to its
 * area, it says so.
 */
export default function DeliverToCard({ address: defaultAddress }: { address: Address | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <>
      {defaultAddress ? (
        <section aria-labelledby="deliver-to-title" className="flex flex-col gap-4 rounded-field border border-ink/10 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <Typography variant="eyebrow" color="wine" as="h2" id="deliver-to-title">
              {t("address.deliverTo")}
            </Typography>
            <Button variant="link" onClick={() => setPickerOpen(true)} className="-my-3">
              {t("address.change")}
            </Button>
          </div>
          <AddressSummary address={defaultAddress} />
          {defaultAddress.shipping_fee == null && <FieldMessage tone="error">{t("address.errors.areaGone")}</FieldMessage>}
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full cursor-pointer items-center gap-4 rounded-field border border-dashed border-ink/30 p-4 text-start transition-colors hover:border-burgundy hover:bg-burgundy/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
        >
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-leather text-burgundy">
            <PinIcon />
          </span>
          <span className="flex flex-col gap-0.5">
            <Typography variant="subtitle" as="span" color="burgundy">
              {t("address.addTitle")}
            </Typography>
            <Typography variant="bodySm" as="span" color="muted">
              {t("address.addSub")}
            </Typography>
          </span>
        </button>
      )}
      {/* No address yet: straight to the form. */}
      <AddressFormSheet open={open} onClose={() => setOpen(false)} address={null} isOnly={!defaultAddress} />
      <AddressPickerSheet open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </>
  );
}
