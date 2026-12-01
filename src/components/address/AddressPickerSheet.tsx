import { useState } from "react";
import { Button, Sheet, Typography, cn, toast } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { Address } from "@/lib/address/types";
import { useAddresses } from "@/store/services/addresses";
import AddressFormSheet from "./AddressFormSheet";
import AddressSummary from "./AddressSummary";

/**
 * The bag's "Change": all her saved addresses in a Sheet.
 *   Each one is a choice (a radio); the default one is picked when it opens. Each has Edit.
 *   "Add a new address" under the list. "Deliver here" makes the picked one her default (the bag
 *   reloads with its delivery fee) and closes.
 * Edit / Add open the address form on top; a new address is picked when it is saved.
 *
 *   <AddressPickerSheet open={open} onClose={() => setOpen(false)} />
 */
export default function AddressPickerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  // Her list is loaded only while this sheet is open ("Change address").
  const { addresses, defaultAddress, makeDefault, ready } = useAddresses({ load: open });
  // null = the default one.
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);

  const pickedId = picked ?? defaultAddress?.id ?? null;

  function close() {
    setPicked(null);
    onClose();
  }

  async function confirm() {
    if (pickedId == null || pickedId === defaultAddress?.id) return close();
    setBusy(true);
    try {
      await makeDefault(pickedId);
      close();
    } catch {
      toast.info({ title: t("address.errors.save") });
    } finally {
      setBusy(false);
    }
  }

  function openForm(address: Address | null) {
    setEditing(address);
    setFormOpen(true);
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title={t("address.picker.title")}
        titleId="address-picker-title"
        footer={
          <Button shape="field" fullWidth loading={busy} disabled={pickedId == null} onClick={confirm}>
            {busy ? t("address.saving") : t("address.picker.confirm")}
          </Button>
        }
      >
        <div className="grid gap-3">
          {!ready && (
            <div aria-hidden="true" className="grid gap-3">
              <div className="h-28 animate-pulse rounded-field bg-ink/[0.05]" />
              <div className="h-28 animate-pulse rounded-field bg-ink/[0.05]" />
            </div>
          )}
          <ul role="radiogroup" aria-labelledby="address-picker-title" className="grid gap-3">
            {addresses.map((address) => {
              const checked = address.id === pickedId;
              return (
                <li
                  key={address.id}
                  className={cn(
                    "rounded-field border bg-white transition-colors",
                    checked ? "border-burgundy ring-1 ring-burgundy" : "border-ink/[0.12]",
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setPicked(address.id)}
                    className="flex w-full cursor-pointer items-start gap-3 p-4 pb-1 text-start outline-none focus-visible:rounded-field focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                  >
                    <span className="min-w-0 flex-1">
                      <AddressSummary address={address} showDefault />
                    </span>
                    <Radio checked={checked} />
                  </button>
                  <div className="ps-[76px] pb-2">
                    <Button variant="text" size="sm" onClick={() => openForm(address)} className="-ms-4">
                      {t("address.page.edit")}
                    </Button>
                  </div>
                  {address.shipping_fee == null && (
                    <Typography variant="caption" color="danger" className="block px-4 pb-3">
                      {t("address.errors.areaGone")}
                    </Typography>
                  )}
                </li>
              );
            })}
          </ul>

          <Button variant="outline" shape="field" fullWidth onClick={() => openForm(null)} startIcon={<PlusIcon />}>
            {t("address.page.add")}
          </Button>
        </div>
      </Sheet>

      <AddressFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        address={editing}
        isOnly={addresses.length === 0 || (addresses.length === 1 && editing?.id === addresses[0].id)}
        onSaved={(saved) => {
          if (!editing) setPicked(saved.id);
        }}
      />
    </>
  );
}

/** The round radio mark at the end of a card. */
function Radio({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "mt-3 grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-colors",
        checked ? "border-burgundy" : "border-ink/25",
      )}
    >
      {checked && <span className="size-2.5 rounded-full bg-burgundy" />}
    </span>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}
