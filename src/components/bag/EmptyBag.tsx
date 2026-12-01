import { Button, Typography } from "@/components/ui";
import { authHref } from "@/components/auth/useAuthPage";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { formatNumber } from "@/components/product/formatPrice";
import { useGuestBagCount } from "@/lib/cart/guest";
import { BagIcon } from "./BagIcons";
import { SHOP_NEW_PATH } from "./links";

/**
 * The bag with nothing to show: the bag icon on a leather circle, one warm line, one way on.
 *   empty      "Your bag is empty" → Shop new arrivals
 *   signedOut  "Sign in to see your bag" → Sign in, and back to the bag after. With pieces she
 *              picked while signed out: "You picked 2 pieces. Sign in and they go into your bag."
 * The tab bar shows on this state (nothing to check out).
 */
export default function EmptyBag({ kind = "empty" }: { kind?: "empty" | "signedOut" }) {
  const { t, locale } = useTranslation();
  const waiting = useGuestBagCount();
  const href = kind === "signedOut" ? authHref(locale, { next: "/bag/" }) : localePath(locale, SHOP_NEW_PATH);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center md:py-20">
      <span className="mb-2 flex size-[120px] items-center justify-center rounded-full bg-leather text-burgundy">
        <BagIcon size={36} />
      </span>
      <Typography variant="h3" as="h2" italic>
        {t(`bag.${kind}.title`)}
      </Typography>
      <Typography variant="body" color="muted" className="text-pretty">
        {kind === "signedOut" && waiting > 0
          ? waiting === 1
            ? t("bag.guest.waitingOne")
            : t("bag.guest.waiting", { count: formatNumber(waiting, locale) })
          : t(`bag.${kind}.body`)}
      </Typography>
      <Button href={href} fullWidth="mobile" size="lg" className="mt-4">
        {t(`bag.${kind}.cta`)}
      </Button>
    </div>
  );
}
