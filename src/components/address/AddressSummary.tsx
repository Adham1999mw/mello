import { Typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { addressLine, addressPhone } from "@/lib/address/format";
import type { Address } from "@/lib/address/types";
import { PinIcon } from "./AddressFormSheet";

/**
 * An address as she reads it: the pin on a leather circle, her name with a HOME / WORK tag
 * (and DEFAULT when `showDefault`), the address on one line, the phone left to right.
 * Used by the bag's "Deliver to" card and the addresses page.
 */
export default function AddressSummary({ address, showDefault = false }: { address: Address; showDefault?: boolean }) {
  const { t, locale } = useTranslation();
  return (
    <div className="flex items-start gap-4">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-leather text-burgundy">
        <PinIcon />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2">
          <Typography variant="subtitle" as="span">
            {address.recipient_name}
          </Typography>
          <Tag>{t(`address.labels.${address.label}`)}</Tag>
          {showDefault && address.is_default && <Tag tone="burgundy">{t("address.defaultTag")}</Tag>}
        </p>
        <Typography variant="bodySm" color="muted" className="break-words">
          {addressLine(address, locale, t)}
        </Typography>
        <Typography variant="bodySm" color="muted">
          <bdi dir="ltr">{addressPhone(address)}</bdi>
        </Typography>
      </div>
    </div>
  );
}

function Tag({ children, tone = "leather" }: { children: string; tone?: "leather" | "burgundy" }) {
  return (
    <Typography
      variant="note"
      as="span"
      className={tone === "burgundy" ? "rounded-brand bg-burgundy px-2 py-1 text-champagne" : "rounded-brand bg-leather px-2 py-1 text-burgundy"}
    >
      {children}
    </Typography>
  );
}
