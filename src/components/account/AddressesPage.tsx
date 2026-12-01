import { useState } from "react";
import AddressFormSheet from "@/components/address/AddressFormSheet";
import AddressSummary from "@/components/address/AddressSummary";
import Seo from "@/components/seo/Seo";
import { Button, Switch, Typography, toast } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { useAddresses } from "@/store/services/addresses";
import type { Address } from "@/lib/address/types";
import AccountLayout from "./AccountLayout";

// /account/addresses/: her saved delivery addresses. Each one: name, HOME / WORK, the address and
// phone, a "Default address" toggle (switching another one on moves the default), Edit / Remove. "Add a new address" opens
// the same form as the bag. Saved in her account (/api/addresses/).
export default function AddressesPage() {
  const { t } = useTranslation();
  return (
    <>
      <Seo title={t("address.page.seo")} noindex />
      <AccountLayout page="addresses">
        <Addresses />
      </AccountLayout>
    </>
  );
}

function Addresses() {
  const { t } = useTranslation();
  const { addresses, ready, isError, remove, makeDefault } = useAddresses();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Address | null>(null);

  function openForm(address: Address | null) {
    setEditing(address);
    setOpen(true);
  }

  async function act(address: Address, action: "remove" | "default") {
    setBusyId(address.id);
    try {
      if (action === "remove") {
        await remove(address.id);
        toast.info({ title: t("address.page.removed") });
      } else {
        await makeDefault(address.id);
      }
    } catch {
      toast.info({ title: t("address.errors.save") });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid max-w-[620px] gap-6">
      <div className="grid gap-2">
        <Typography variant="h1">{t("address.page.title")}</Typography>
        <Typography variant="bodySm" color="muted">
          {t("address.page.subtitle")}
        </Typography>
      </div>

      {!ready ? (
        <div aria-hidden="true" className="h-32 animate-pulse rounded-field bg-ink/[0.04]" />
      ) : isError ? (
        <Typography color="danger">{t("account.loadError")}</Typography>
      ) : addresses.length === 0 ? (
        <div className="grid justify-items-start gap-1 rounded-field border border-dashed border-ink/30 p-5">
          <Typography variant="subtitle" as="p">
            {t("address.page.empty")}
          </Typography>
          <Typography variant="bodySm" color="muted">
            {t("address.page.emptyBody")}
          </Typography>
        </div>
      ) : (
        <ul className="grid gap-3">
          {addresses.map((address) => (
            <li key={address.id} className="grid gap-3 rounded-field border border-ink/[0.08] bg-white p-5">
              <AddressSummary address={address} />
              <Switch
                label={t("address.page.defaultToggle")}
                checked={address.is_default}
                busy={busyId === address.id}
                onChange={(on) => {
                  // There is always one default: switch another address on to move it.
                  if (on) act(address, "default");
                  else toast.info({ title: t("address.page.defaultHint") });
                }}
                className="border-t border-ink/[0.08] pt-2"
              />
              <div className="-mt-2 -mb-2 flex flex-wrap items-center gap-x-1 ps-[60px]">
                <Button variant="text" size="sm" onClick={() => openForm(address)} className="-ms-4">
                  {t("address.page.edit")}
                </Button>
                <Button
                  variant="text"
                  tone="danger"
                  size="sm"
                  disabled={busyId === address.id}
                  onClick={() => act(address, "remove")}
                  aria-label={t("address.page.removeLabel", { name: address.recipient_name })}
                >
                  {t("address.page.remove")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Button variant="outline" shape="field" fullWidth="mobile" onClick={() => openForm(null)} startIcon={<PlusIcon />} className="md:justify-self-start">
        {t("address.page.add")}
      </Button>

      <AddressFormSheet open={open} onClose={() => setOpen(false)} address={editing} />
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}
