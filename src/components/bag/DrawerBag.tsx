import Image from "next/image";
import Link from "next/link";
import { Button, Typography, cn } from "@/components/ui";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { Cart } from "@/lib/cart/types";
import { productPath } from "@/lib/catalog/products";
import { BagIcon } from "./BagIcons";
import { CheckoutButton } from "./OrderSummary";
import { SHOP_NEW_PATH } from "./links";

/** Pieces shown in the drawer; the rest are "+ N more". */
const SHOWN = 2;

/**
 * The bag, short, in the side drawer (SiteDrawer): a white card with the 2 newest pieces
 * (photo, name, "White · M · Qty 1", line price), "+ N more", the subtotal, and two buttons:
 * View bag and Checkout. Empty (or signed out): the bag icon on leather, one line, Shop new arrivals.
 *
 * `onNavigate` closes the drawer when she follows a link.
 */
export default function DrawerBag({
  cart,
  loading = false,
  onNavigate,
}: {
  /** null: signed out or nothing yet (shows the empty card). */
  cart: Cart | null;
  loading?: boolean;
  onNavigate: () => void;
}) {
  const { t, locale } = useTranslation();
  const n = (value: number) => formatNumber(value, locale);
  const lines = cart?.lines ?? [];
  const more = lines.length - SHOWN;
  const checkoutDisabled = !cart || cart.summary.pieces === 0 || lines.some((line) => line.overStock);

  return (
    <section aria-labelledby="drawer-bag-title" className="flex flex-col gap-4 rounded-field border border-ink/10 bg-white p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <Typography variant="h3" as="h2" id="drawer-bag-title">
          {t("bag.title")}
        </Typography>
        {cart && cart.count > 0 && (
          <Typography variant="bodySm" color="muted">
            {cart.count === 1 ? t("bag.piecesOne", { count: n(1) }) : t("bag.pieces", { count: n(cart.count) })}
          </Typography>
        )}
      </div>

      {loading ? (
        <div aria-hidden="true" className="flex animate-pulse flex-col gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3">
              <div className="aspect-[3/4] bg-leather/60" />
              <div className="flex flex-col gap-2">
                <div className="h-4 w-3/4 rounded-brand bg-ink/10" />
                <div className="h-3 w-1/2 rounded-brand bg-ink/10" />
              </div>
            </div>
          ))}
        </div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-leather text-burgundy">
            <BagIcon size={24} />
          </span>
          <Typography variant="h4" as="p" italic className="font-normal">
            {t("bag.empty.title")}
          </Typography>
          <Typography variant="bodySm" color="muted">
            {t("drawer.emptyBody")}
          </Typography>
          <Button variant="outline" shape="field" size="sm" fullWidth href={localePath(locale, SHOP_NEW_PATH)} onClick={onNavigate} className="mt-1">
            {t("bag.empty.cta")}
          </Button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {lines.slice(0, SHOWN).map((line) => {
              const href = localePath(locale, productPath(line.productSlug, line.color.slug, line.size.code));
              return (
                <li key={line.sku} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3">
                  <Link href={href} onClick={onNavigate} tabIndex={-1} aria-hidden="true" className="relative block aspect-[3/4] overflow-hidden bg-leather">
                    {line.image && (
                      <Image
                        src={line.image.url}
                        alt=""
                        fill
                        sizes="56px"
                        className={cn("object-cover", !line.available && "opacity-60 grayscale-[50%]")}
                      />
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link href={href} onClick={onNavigate} className="line-clamp-2 hover:opacity-70">
                      <Typography variant="h4" as="span" className="font-normal">
                        {line.name[locale]}
                      </Typography>
                    </Link>
                    <Typography variant="caption" color={line.available ? "muted" : "wine"} className="truncate">
                      {line.available
                        ? t("drawer.pieceLine", { color: line.color[locale], size: line.size.code, qty: n(line.quantity) })
                        : t("bag.item.unavailable")}
                    </Typography>
                  </div>
                  {line.available && (
                    <Typography variant="priceSm" as="span" color="ink" className="font-medium">
                      {formatPrice(line.lineTotal, locale)}
                    </Typography>
                  )}
                </li>
              );
            })}
          </ul>

          {more > 0 && (
            <Typography variant="bodySm" color="muted">
              {more === 1 ? t("drawer.moreOne") : t("drawer.more", { count: n(more) })}
            </Typography>
          )}

          <div className="flex items-baseline justify-between gap-3 border-t border-ink/10 pt-4">
            <Typography variant="bodySm" color="muted">
              {t("bag.summary.subtotal")}
            </Typography>
            <Typography variant="priceDisplay" as="span" color="ink">
              {formatPrice(cart!.summary.itemsTotal, locale)}
            </Typography>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" shape="field" size="sm" fullWidth href={localePath(locale, "/bag")} onClick={onNavigate}>
              {t("bag.view")}
            </Button>
            <CheckoutButton size="sm" disabled={checkoutDisabled} onClick={onNavigate} />
          </div>
        </>
      )}
    </section>
  );
}
