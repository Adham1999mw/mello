import { Typography } from "@/components/ui";
import { formatPrice } from "@/components/product/formatPrice";
import { useTranslation } from "@/i18n/useTranslation";
import { CheckoutButton } from "./OrderSummary";

/**
 * Phones only: the total and Checkout, fixed to the bottom of the screen in thumb reach (the same
 * bar as Add to bag on the product page). The tab bar steps aside on the bag page while it has
 * pieces (see BottomNav), so there is only one bar. Hidden from `md` up, where Checkout is in
 * the summary card.
 *
 * Put <CheckoutBarSpacer /> at the end of the page so the footer isn't hidden under the bar.
 */
export default function CheckoutBar({ total, disabled = false }: { total: number; disabled?: boolean }) {
  const { t, locale } = useTranslation();

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t border-burgundy/10
                 bg-ivory/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_26px_rgb(62_6_20/0.10)]
                 backdrop-blur-md md:hidden"
    >
      <div className="flex flex-col gap-1.5">
        <Typography variant="note" color="muted">
          {t("bag.summary.total")}
        </Typography>
        <Typography variant="price" as="span" color="ink" className="font-medium">
          {formatPrice(total, locale)}
        </Typography>
      </div>
      <CheckoutButton disabled={disabled} />
    </div>
  );
}

/** Room at the end of the page for the fixed bar (phones only). */
export function CheckoutBarSpacer() {
  return <div aria-hidden="true" className="h-28 md:hidden" />;
}
