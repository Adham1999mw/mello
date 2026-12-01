import { Button, Typography, cn } from "@/components/ui";
import { formatPrice } from "@/components/product/formatPrice";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { CartSummary } from "@/lib/cart/types";
import { LockIcon } from "./BagIcons";
import { CHECKOUT_PATH, SHOP_NEW_PATH } from "./links";

/**
 * The white summary card: Subtotal (before sale), You save (in wine, only when on sale),
 * Delivery ("At checkout": the fee depends on the address), then the Total in the display face
 * and "Tax included" under it.
 *
 * Checkout sits in this card from `md` up. On phones it is in the CheckoutBar at the bottom of
 * the screen instead, so here it is hidden below `md`.
 */
export default function OrderSummary({
  summary,
  checkoutDisabled = false,
  className,
}: {
  summary: CartSummary;
  /** Nothing to pay for (every piece unavailable) or a piece is over the stock. */
  checkoutDisabled?: boolean;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const price = (amount: number) => formatPrice(amount, locale);

  return (
    <section
      aria-labelledby="bag-summary-title"
      className={cn("flex flex-col gap-5 rounded-field border border-ink/10 bg-white p-5 md:gap-6 md:p-7", className)}
    >
      <Typography variant="h2" as="h2" id="bag-summary-title">
        {t("bag.summary.title")}
      </Typography>

      <dl className="flex flex-col gap-3">
        <SummaryRow label={t("bag.summary.subtotal")} value={price(summary.subtotal)} />
        {summary.savings > 0 && (
          <SummaryRow label={t("bag.summary.savings")} value={`−${price(summary.savings)}`} valueColor="wine" />
        )}
        <SummaryRow label={t("bag.summary.delivery")} value={t("bag.summary.deliveryAtCheckout")} />
      </dl>

      <div className="flex flex-col gap-2 border-t border-ink/10 pt-5">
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
          <CheckoutButton disabled={checkoutDisabled} />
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
