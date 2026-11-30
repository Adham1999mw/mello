import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Seo from "@/components/seo/Seo";
import ServiceStrip from "@/components/product/ServiceStrip";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { Button, QuantityStepper, Typography, cn, toast } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { LOW_STOCK, localized, productPath } from "@/lib/catalog/products";
import { bagActions, type BagLine } from "@/store/bagSlice";
import { useAppDispatch, useBag } from "@/store/hooks";
import { useGetStoreSettingsQuery } from "@/store/services/products";

/**
 * The bag (/bag/, /ar/bag/). Phone first:
 *   - one column: the title, the free delivery meter, the pieces, then the order summary and
 *     the store's promises (same strip as the product page);
 *   - Checkout stays in thumb reach in a bar at the bottom of the screen, with the total
 *     (the tab bar is hidden here while the bag has pieces, like on the product page).
 * From md: the pieces on one side, the summary on the other, sticky while you scroll.
 *
 * Remove takes the piece out at once and leaves a slim "removed · Undo" row in its place, so a
 * slip of the thumb costs one tap, without a "Are you sure?" dialog in the way every time.
 *
 * The bag is read from the browser (bagSlice + BagSync), so the page is static and opens
 * instantly; until the saved bag is read it shows a skeleton, never a false "empty".
 */
export default function BagPage() {
  const { t, locale } = useTranslation();
  const dispatch = useAppDispatch();
  const { ready, lines, count, subtotal, savings } = useBag();
  // Delivery promises and the free delivery threshold. Optional: the page works without them.
  const { data: settings } = useGetStoreSettingsQuery();
  // Pieces removed on this visit, so each can be put back (Undo) where it was.
  const [removed, setRemoved] = useState<{ line: BagLine; index: number }[]>([]);

  function remove(line: BagLine) {
    const index = lines.findIndex((l) => l.variantId === line.variantId);
    dispatch(bagActions.removed(line.variantId));
    setRemoved((list) => [...list.filter((r) => r.line.variantId !== line.variantId), { line, index }]);
  }
  function undo(variantId: number) {
    const item = removed.find((r) => r.line.variantId === variantId);
    if (!item) return;
    dispatch(bagActions.restored(item));
    setRemoved((list) => list.filter((r) => r.line.variantId !== variantId));
  }
  function checkout() {
    // TODO(checkout): go to the checkout page once it exists.
    toast.info({ title: t("bag.toast.checkoutSoon"), message: t("bag.toast.checkoutSoonDetail") });
  }

  // The pieces in order, with each removed piece's Undo row where it used to be.
  const rows: ({ kind: "line"; line: BagLine } | { kind: "removed"; line: BagLine })[] = lines.map((line) => ({
    kind: "line",
    line,
  }));
  for (const r of [...removed].sort((a, b) => a.index - b.index)) {
    rows.splice(Math.min(r.index, rows.length), 0, { kind: "removed", line: r.line });
  }

  const freeAt = settings?.free_shipping_threshold ?? null;
  const freeDelivery = freeAt != null && subtotal >= freeAt;
  const shopHref = `${localePath(locale)}#new-arrivals`;
  const hasLines = ready && lines.length > 0;

  return (
    <>
      <Seo title={t("bag.seoTitle")} noindex path="/bag" />

      <div className="mx-auto max-w-[1184px] px-4 pt-6 pb-12 md:px-8 md:pt-12 md:pb-24 xl:px-0">
        <header className="mb-5 flex items-end justify-between gap-4 md:mb-8">
          <div className="grid gap-2">
            <Typography variant="eyebrow" color="wine">
              {t("bag.eyebrow")}
            </Typography>
            <Typography variant="h1" italic>
              {t("bag.title")}
            </Typography>
          </div>
          {hasLines && (
            <Typography variant="bodySm" color="muted" className="pb-1 tabular-nums" aria-live="polite">
              {count === 1 ? t("bag.countOne") : t("bag.count", { count: formatNumber(count, locale) })}
            </Typography>
          )}
        </header>

        {!ready ? (
          <BagSkeleton label={t("bag.loading")} />
        ) : (
          <div className="md:grid md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-[72px]">
            <section aria-labelledby="bag-items" className="min-w-0">
              <h2 id="bag-items" className="sr-only">
                {t("bag.title")}
              </h2>
              {hasLines && freeAt != null && <FreeDeliveryMeter subtotal={subtotal} threshold={freeAt} />}

              {rows.length > 0 && (
                <ul className="border-b border-ink/10">
                  {rows.map((row) =>
                    row.kind === "line" ? (
                      <BagItem key={row.line.variantId} line={row.line} onRemove={() => remove(row.line)} />
                    ) : (
                      <RemovedRow key={`removed-${row.line.variantId}`} line={row.line} onUndo={() => undo(row.line.variantId)} />
                    ),
                  )}
                </ul>
              )}

              {lines.length === 0 && <EmptyBag shopHref={shopHref} />}
            </section>

            {hasLines && (
              <aside className="mt-8 grid gap-4 md:sticky md:top-28 md:mt-0">
                <Summary
                  subtotal={subtotal}
                  savings={savings}
                  freeDelivery={freeDelivery}
                  onCheckout={checkout}
                  shopHref={shopHref}
                />
                {settings && <ServiceStrip settings={settings} />}
              </aside>
            )}
          </div>
        )}
      </div>

      {/* Phones: the total and Checkout stay at the bottom of the screen, in thumb reach.
          The spacer keeps the footer from going under the bar. */}
      {hasLines && (
        <>
          <div aria-hidden="true" className="h-24 md:hidden" />
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-burgundy/10 bg-ivory/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_26px_rgb(62_6_20/0.10)] backdrop-blur-md md:hidden">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
              <div className="grid gap-1">
                <Typography variant="note" color="muted">
                  {t("bag.summary.total")}
                </Typography>
                <Typography variant="price" color="ink" className="font-medium">
                  {formatPrice(subtotal, locale)}
                </Typography>
              </div>
              <Button shape="field" fullWidth onClick={checkout} startIcon={<LockIcon />}>
                {t("bag.summary.checkout")}
              </Button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** One piece: photo, name, color and size, price, quantity and Remove. */
function BagItem({ line, onRemove }: { line: BagLine; onRemove: () => void }) {
  const { t, locale } = useTranslation();
  const dispatch = useAppDispatch();
  const name = localized(line, "name", locale);
  const href = localePath(locale, productPath(line.slug, line.color.slug));
  const onSale = line.compare_at_price != null && line.compare_at_price > line.price;
  const atMax = line.qty >= line.stock;
  const low = line.stock <= LOW_STOCK;
  const n = (value: number) => formatNumber(value, locale);
  const alt = (line.image && localized(line.image, "alt", locale)) || name;

  return (
    <li className="grid grid-cols-[92px_minmax(0,1fr)] gap-4 border-t border-ink/10 py-5 sm:grid-cols-[112px_minmax(0,1fr)] md:gap-6 md:py-6 lg:grid-cols-[128px_minmax(0,1fr)]">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-[3/4] self-start overflow-hidden rounded-brand bg-leather"
      >
        {line.image && (
          <Image src={line.image.url} alt={alt} fill sizes="(min-width: 1024px) 128px, (min-width: 640px) 112px, 92px" className="object-cover" />
        )}
      </Link>

      <div className="flex min-w-0 flex-col">
        <Link
          href={href}
          className="self-start rounded-brand hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
        >
          <Typography variant="h4" as="h3" className="line-clamp-2">
            {name}
          </Typography>
        </Link>

        <Typography variant="caption" color="muted" className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-3 rounded-full border border-ink/15"
              style={{ backgroundColor: line.color.hex }}
            />
            {localized(line.color, "name", locale)}
          </span>
          <span aria-hidden="true" className="text-ink/25">
            |
          </span>
          <span>
            {t("product.options.size")} {localized(line.size, "name", locale)}
          </span>
        </Typography>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <Typography variant="price" color="ink" className="font-medium" aria-live="polite">
            {formatPrice(line.price * line.qty, locale)}
          </Typography>
          {onSale && (
            <Typography variant="priceSm" color="muted" as="s">
              <span className="sr-only">{t("product.head.oldPrice")} </span>
              {formatPrice(line.compare_at_price! * line.qty, locale)}
            </Typography>
          )}
          {line.qty > 1 && (
            <Typography variant="caption" color="muted" className="basis-full">
              {t("bag.line.each", { price: formatPrice(line.price, locale) })}
            </Typography>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 md:mt-auto md:justify-start md:gap-x-6 md:pt-4">
          <QuantityStepper
            size="sm"
            value={line.qty}
            max={Math.max(1, line.stock)}
            onChange={(qty) => dispatch(bagActions.qtyChanged({ variantId: line.variantId, qty }))}
            format={n}
            labels={{ group: t("product.buy.qty"), decrease: t("product.buy.dec"), increase: t("product.buy.inc") }}
          />
          <Button
            variant="text"
            tone="ink"
            size="sm"
            onClick={onRemove}
            aria-label={t("bag.line.removeLabel", { name })}
            startIcon={<TrashIcon />}
            className="-me-2 px-2.5"
          >
            {t("bag.line.remove")}
          </Button>
        </div>

        {(low || atMax) && (
          <Typography variant="caption" color={low ? "wine" : "muted"} className="mt-2 font-medium" aria-live="polite">
            {low ? t("bag.line.left", { count: n(line.stock) }) : t("bag.line.max")}
          </Typography>
        )}
      </div>
    </li>
  );
}

/** Where a removed piece was: one quiet line with Undo. */
function RemovedRow({ line, onUndo }: { line: BagLine; onUndo: () => void }) {
  const { t, locale } = useTranslation();
  return (
    <li className="flex items-center justify-between gap-3 border-t border-ink/10 py-2" aria-live="polite">
      <Typography variant="bodySm" color="muted" className="min-w-0 truncate">
        {t("bag.line.removed", { name: localized(line, "name", locale) })}
      </Typography>
      <Button variant="link" tone="burgundy" onClick={onUndo}>
        {t("bag.line.undo")}
      </Button>
    </li>
  );
}

/**
 * "You're EGP 450 away from free delivery" with a thin bar that fills up, on the leather
 * surface of the brand label. Turns into "Your order ships free" once she's there.
 */
function FreeDeliveryMeter({ subtotal, threshold }: { subtotal: number; threshold: number }) {
  const { t, locale } = useTranslation();
  const reached = subtotal >= threshold;
  const percent = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 100;

  return (
    <div className="mb-2 grid gap-2.5 rounded-field bg-leather/60 px-4 py-3.5 md:px-5">
      <Typography variant="bodySm" color="ink" className="flex items-center gap-2" aria-live="polite">
        <span className="text-wine">
          <TruckIcon />
        </span>
        {reached ? t("bag.free.reached") : t("bag.free.away", { amount: formatPrice(threshold - subtotal, locale) })}
      </Typography>
      <div
        role="progressbar"
        aria-label={t("bag.free.label")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1 overflow-hidden rounded-full bg-ink/10"
      >
        <div
          className="h-full rounded-full bg-burgundy transition-[width] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function Summary({
  subtotal,
  savings,
  freeDelivery,
  onCheckout,
  shopHref,
}: {
  subtotal: number;
  savings: number;
  freeDelivery: boolean;
  onCheckout: () => void;
  shopHref: string;
}) {
  const { t, locale } = useTranslation();
  const price = (value: number) => formatPrice(value, locale);

  return (
    <section aria-labelledby="bag-summary" className="grid gap-5 rounded-field border border-ink/[0.08] bg-white p-5 md:p-6">
      <Typography variant="h3" as="h2" id="bag-summary">
        {t("bag.summary.title")}
      </Typography>

      <dl className="grid gap-3">
        <Row label={t("bag.summary.subtotal")}>{price(subtotal + savings)}</Row>
        {savings > 0 && (
          <Row label={t("bag.summary.savings")} tone="wine">
            <bdi>−{price(savings)}</bdi>
          </Row>
        )}
        <Row label={t("bag.summary.delivery")}>
          {freeDelivery ? t("bag.summary.deliveryFree") : t("bag.summary.deliveryLater")}
        </Row>
      </dl>

      <div className="grid gap-1.5 border-t border-ink/10 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <Typography variant="subtitle" as="p">
            {t("bag.summary.total")}
          </Typography>
          <Typography variant="priceDisplay" color="ink">
            {price(subtotal)}
          </Typography>
        </div>
        <Typography variant="caption" color="muted">
          {t("bag.summary.tax")}
        </Typography>
      </div>

      {/* Phones: Checkout is in the bar at the bottom of the screen. */}
      <div className="hidden gap-2 md:grid">
        <Button shape="field" fullWidth onClick={onCheckout} startIcon={<LockIcon />}>
          {t("bag.summary.checkout")}
        </Button>
        <Button href={shopHref} variant="text" tone="ink" fullWidth>
          {t("bag.summary.keepShopping")}
        </Button>
      </div>
      <Button href={shopHref} variant="link" tone="ink" className="justify-self-center md:hidden">
        {t("bag.summary.keepShopping")}
      </Button>
    </section>
  );
}

function Row({ label, tone = "ink", children }: { label: string; tone?: "ink" | "wine"; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <Typography variant="bodySm" color="muted" as="dt">
        {label}
      </Typography>
      <Typography variant="bodySm" color={tone} as="dd" className="font-medium tabular-nums">
        {children}
      </Typography>
    </div>
  );
}

/** Nothing in the bag: the brand monogram, one line, and the way back to the clothes. */
function EmptyBag({ shopHref }: { shopHref: string }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex max-w-[440px] flex-col items-center px-2 py-12 text-center md:py-20">
      <span className="grid size-24 place-items-center rounded-full bg-leather/70 text-wine md:size-28">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
          <path d="M5.5 8.5h13l-1 12h-11z" />
          <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
        </svg>
      </span>
      <Typography variant="h2" as="h2" italic className="mt-6">
        {t("bag.empty.title")}
      </Typography>
      <Typography variant="body" color="muted" className="mt-2.5 text-pretty">
        {t("bag.empty.text")}
      </Typography>
      <Button href={shopHref} size="lg" fullWidth="mobile" className="mt-7">
        {t("bag.empty.shop")}
      </Button>
    </div>
  );
}

function BagSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="animate-pulse md:grid md:grid-cols-[minmax(0,1fr)_340px] md:gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-[72px]">
      <div>
        {[0, 1].map((i) => (
          <div key={i} className={cn("grid grid-cols-[92px_minmax(0,1fr)] gap-4 border-t border-ink/10 py-5 sm:grid-cols-[112px_minmax(0,1fr)]")}>
            <div className="aspect-[3/4] rounded-brand bg-leather" />
            <div className="grid content-start gap-2.5">
              <div className="h-5 w-3/4 rounded bg-leather" />
              <div className="h-3 w-1/2 rounded bg-leather" />
              <div className="h-4 w-20 rounded bg-leather" />
              <div className="mt-2 h-11 w-[120px] rounded-field bg-leather" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8 h-64 rounded-field bg-leather md:mt-0" />
    </div>
  );
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function LockIcon() {
  return (
    <svg {...iconProps}>
      <rect x="5" y="10.5" width="14" height="10" rx="1.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg {...iconProps} width={16} height={16}>
      <path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 13h9l1-13" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg {...iconProps} width={20} height={20} className="rtl:-scale-x-100">
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
      <circle cx="6.5" cy="17.5" r="1.6" />
      <circle cx="17" cy="17.5" r="1.6" />
    </svg>
  );
}
