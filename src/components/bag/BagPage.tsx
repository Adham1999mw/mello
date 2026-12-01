import { useState } from "react";
import { Button, Typography, toast } from "@/components/ui";
import ServiceStrip from "@/components/product/ServiceStrip";
import { formatNumber } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import { useTranslation } from "@/i18n/useTranslation";
import type { CartLine } from "@/lib/cart/types";
import {
  cartErrorCode,
  useCart,
  useRemoveFromCartMutation,
  useSetCartQtyMutation,
} from "@/store/services/cart";
import { useGetStoreSettingsQuery } from "@/store/services/products";
import AddressFormSheet from "@/components/address/AddressFormSheet";
import DeliverToCard from "@/components/address/DeliverToCard";
import BagItem from "./BagItem";
import CheckoutBar, { CheckoutBarSpacer } from "./CheckoutBar";
import EmptyBag from "./EmptyBag";
import OrderSummary from "./OrderSummary";
import PromoCode from "./PromoCode";

/**
 * /bag/ (and /ar/bag/): the signed-in customer's bag. Design: "Needle Bag Design" v2.
 *
 * Phone first, one column: the title, the pieces (hairlines between them), the summary card and
 * the service strip. The total and Checkout are pinned to the bottom of the screen (CheckoutBar),
 * and the tab bar steps aside while the bag has pieces (BottomNav).
 * From md: pieces on one side, the summary (with Checkout) and the strip on the other, sticky.
 *
 * The bag is per person, so it loads in the browser (useCart); the page itself is static.
 * Checkout is off while a piece is over the stock left or nothing can be bought. No address yet
 * is fine: "Add an address" in the summary (or the "Deliver to" card) opens the form, and the
 * checkout page asks for one too.
 */
export default function BagPage() {
  const { t, locale } = useTranslation();
  const { cart, signedOut, isLoading, isError, isFetching, refetch } = useCart();
  const { data: settings } = useGetStoreSettingsQuery();
  const [setQty, qtyState] = useSetCartQtyMutation();
  const [remove, removeState] = useRemoveFromCartMutation();
  // A change is on its way, or the bag is loading again for its new prices and delivery fee
  // (everything is worked out on the server: GET /api/cart/). Nothing else can change meanwhile.
  const updating = qtyState.isLoading || removeState.isLoading || isFetching;

  // If the server says no, this explains why (the bag loads again to show the truth).
  function explain(error: unknown) {
    const code = cartErrorCode(error);
    toast.info({ title: t(code === "out_of_stock" ? "bag.error.outOfStock" : "bag.error.generic") });
  }
  const changeQty = (line: CartLine, qty: number) => setQty({ sku: line.sku, qty }).unwrap().catch(explain);
  const removeLine = (line: CartLine) => remove({ sku: line.sku }).unwrap().catch(explain);

  const hasLines = !!cart && cart.lines.length > 0;
  // The delivery address and its fee as the server worked them out.
  const deliveryAddress = cart?.delivery.address ?? null;
  // Checkout needs something to pay for and no piece over the stock. The address can be added
  // (or changed) on the checkout page too, so it isn't needed here.
  const checkoutDisabled =
    !cart || cart.summary.pieces === 0 || cart.lines.some((line) => line.overStock) || updating;
  const [addressOpen, setAddressOpen] = useState(false);

  return (
    <>
      <Seo title={t("bag.seoTitle")} noindex />

      <div className="mx-auto w-full max-w-[1184px] px-4 pt-6 pb-12 md:px-8 md:pt-12 md:pb-24 xl:px-0">
        <div className="flex items-end justify-between gap-4 border-b border-ink/10 pb-5 md:pb-8">
          <div className="flex flex-col gap-2 md:gap-3">
            <Typography variant="eyebrow" color="wine">
              {t("bag.eyebrow")}
            </Typography>
            <Typography variant="h1" italic>
              {t("bag.title")}
            </Typography>
          </div>
          {hasLines && (
            <Typography variant="bodySm" color="muted" className="pb-1">
              {cart.count === 1
                ? t("bag.piecesOne", { count: formatNumber(1, locale) })
                : t("bag.pieces", { count: formatNumber(cart.count, locale) })}
            </Typography>
          )}
        </div>

        {isLoading ? (
          <BagSkeleton />
        ) : signedOut ? (
          <EmptyBag kind="signedOut" />
        ) : isError && !cart ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <Typography variant="body" color="muted">
              {t("bag.error.load")}
            </Typography>
            <Button variant="outline" onClick={() => refetch()}>
              {t("bag.error.retry")}
            </Button>
          </div>
        ) : !hasLines ? (
          <EmptyBag />
        ) : (
          <div className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,1fr)_288px] md:items-start md:gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-20">
            <ul className="flex flex-col divide-y divide-ink/10 border-b border-ink/10">
              {cart.lines.map((line) => (
                <li key={line.sku} className="py-6 md:py-8">
                  <BagItem line={line} busy={updating} onQty={(qty) => changeQty(line, qty)} onRemove={() => removeLine(line)} />
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-4 md:sticky md:top-28 md:pt-8">
              <DeliverToCard address={deliveryAddress} />
              <PromoCode promo={cart.promo} disabled={updating} />
              <OrderSummary
                summary={cart.summary}
                address={deliveryAddress}
                checkoutDisabled={checkoutDisabled}
                updating={updating}
                onAddAddress={() => setAddressOpen(true)}
                promo={cart.promo}
              />
              {settings && <ServiceStrip settings={settings} />}
            </div>
          </div>
        )}
      </div>

      {hasLines && (
        <>
          <CheckoutBarSpacer />
          <CheckoutBar total={cart.summary.total} disabled={checkoutDisabled} />
        </>
      )}
      <AddressFormSheet open={addressOpen} onClose={() => setAddressOpen(false)} address={null} isOnly={!deliveryAddress} />
    </>
  );
}

/** Two grey pieces while the bag loads, the same size as real ones (no jump when they arrive). */
function BagSkeleton() {
  return (
    <ul aria-hidden="true" className="flex animate-pulse flex-col divide-y divide-ink/10 md:max-w-[calc(100%-320px)] lg:max-w-[calc(100%-460px)]">
      {[0, 1].map((i) => (
        <li key={i} className="grid grid-cols-[92px_minmax(0,1fr)] gap-4 py-6 md:grid-cols-[112px_minmax(0,1fr)] md:gap-6 md:py-8 lg:grid-cols-[128px_minmax(0,1fr)]">
          <div className="aspect-[3/4] bg-leather/60" />
          <div className="flex flex-col gap-3 pt-1">
            <div className="h-5 w-3/4 rounded-brand bg-ink/10" />
            <div className="h-4 w-1/2 rounded-brand bg-ink/10" />
            <div className="h-4 w-1/3 rounded-brand bg-ink/10" />
            <div className="mt-2 h-11 w-36 rounded-field bg-ink/10" />
          </div>
        </li>
      ))}
    </ul>
  );
}
