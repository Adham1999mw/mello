import { Button, Typography, cn } from "@/components/ui";
import { formatPrice } from "@/components/product/formatPrice";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { Address } from "@/lib/address/types";
import type { CartSummary } from "@/lib/cart/types";
import { LockIcon } from "./BagIcons";
import { CHECKOUT_PATH, SHOP_NEW_PATH } from "./links";

/**
 * The white summary card: Subtotal (before sale), You save (in wine, only when on sale),
 * Delivery, then the Total (pieces + delivery) in the display face and "Tax included" under it.
 *   Delivery  "Free" when every piece has free shipping; "EGP 60 · Tanta" from her default
 *             address's area; "Add an address" when there is none yet.
 *
 * Checkout sits in this card from `md` up. On phones it is in the CheckoutBar at the bottom of
 * the screen instead, so here it is hidden below `md`.
 */
export default function OrderSummary({
  summary,
  address = null,
  checkoutDisabled = false,
  updating = false,
  className,
}: {
  /** The bag is loading again after a change: the numbers are about to change. */
  updating?: boolean;
  summary: CartSummary;
  /** Her default address (Cart.delivery.address): its area names the delivery fee. */
  address?: Address | null;
  /** Nothing to pay for (every piece unavailable) or a piece is over the stock. */
  checkoutDisabled?: boolean;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const price = (amount: number) => formatPrice(amount, locale);

  return (
    <section
      aria-labelledby="bag-summary-title"
      aria-busy={updating || undefined}
      className={cn("flex flex-col gap-5 rounded-field border border-ink/10 bg-white p-5 md:gap-6 md:p-7", className)}
    >
      <Typography variant="h2" as="h2" id="bag-summary-title" className="flex items-center justify-between gap-3">
        {t("bag.summary.title")}
        {updating && <Spinner />}
      </Typography>

      <dl className={cn("transition-opacity flex flex-col gap-3", updating && "opacity-50")}>
        <SummaryRow label={t("bag.summary.subtotal")} value={price(summary.subtotal)} />
        {summary.savings > 0 && (
          <SummaryRow label={t("bag.summary.savings")} value={`−${price(summary.savings)}`} valueColor="wine" />
        )}
        <SummaryRow
          label={t("bag.summary.delivery")}
          value={
            summary.freeShipping
              ? t("bag.summary.deliveryFree")
              : summary.shipping != null
                ? address?.area
                  ? `${price(summary.shipping)} · ${address.area.name[locale]}`
                  : price(summary.shipping)
                : address
                  ? t("bag.summary.deliveryUnavailable")
                  : t("bag.summary.deliveryNeedsAddress")
          }
          valueColor={summary.freeShipping ? "wine" : "ink"}
        />
      </dl>

      <div className={cn("flex flex-col gap-2 border-t border-ink/10 pt-5 transition-opacity", updating && "opacity-50")}>
        <div className="flex items-baseline justify-between gap-4">
          <Typography variant="subtitle" as="span">
            {t("bag.summary.total")}
          </Typography>
          <Typography variant="priceDisplay" as="span" color="ink">
            {price(summary.total)}
          </Typography>
        </div>
        <Typography variant="caption" color="muted">
          {t("bag.summary.note")}
        </Typography>
      </div>

      <div className="flex flex-col items-center gap-2">
        <div className="hidden w-full md:block">
          <CheckoutButton disabled={checkoutDisabled || updating} />
        </div>
        <Button variant="link" href={localePath(locale, SHOP_NEW_PATH)}>
          {t("bag.continue")}
        </Button>
      </div>
    </section>
  );
}

function SummaryRow({ label, value, valueColor = "ink" }: { label: string; value: string; valueColor?: "ink" | "wine" }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <Typography variant="bodySm" color="muted" as="dt">
        {label}
      </Typography>
      <Typography variant="bodySm" color={valueColor} as="dd" className="font-medium tabular-nums">
        {value}
      </Typography>
    </div>
  );
}

/** The main action, shared by the summary card (md+) and the phone CheckoutBar. */
export function CheckoutButton({
  disabled = false,
  onClick,
  size,
}: {
  disabled?: boolean;
  onClick?: () => void;
  /** "sm": 44px (the side drawer). */
  size?: "sm";
}) {
  const { t, locale } = useTranslation();
  const label = t("bag.checkout");

  // A disabled link can still be followed, so show a real disabled button instead.
  if (disabled) {
    return (
      <Button shape="field" size={size} fullWidth disabled startIcon={<LockIcon />}>
        {label}
      </Button>
    );
  }
  return (
    <Button shape="field" size={size} fullWidth href={localePath(locale, CHECKOUT_PATH)} onClick={onClick} startIcon={<LockIcon />}>
      {label}
    </Button>
  );
}

/** Shown by the summary's title while the bag loads again. */
function Spinner() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="animate-spin text-burgundy motion-reduce:animate-none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.2" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
