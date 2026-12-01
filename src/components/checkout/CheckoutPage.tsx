import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import AddressFormSheet from "@/components/address/AddressFormSheet";
import AddressSummary from "@/components/address/AddressSummary";
import EmptyBag from "@/components/bag/EmptyBag";
import { SummaryAction } from "@/components/bag/OrderSummary";
import PromoCode from "@/components/bag/PromoCode";
import { CHECKOUT_SUCCESS_PATH } from "@/components/bag/links";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import { Button, FieldMessage, TextArea, Typography, cn, toast } from "@/components/ui";
import { dateLocale } from "@/i18n/intl";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { Address } from "@/lib/address/types";
import type { Cart } from "@/lib/cart/types";
import { formatDay } from "@/lib/checkout/order";
import { useAddresses } from "@/store/services/addresses";
import { useCart } from "@/store/services/cart";
import { orderErrorCode, usePlaceOrderMutation } from "@/store/services/orders";

/**
 * /checkout/ (and /ar/checkout/): one page, no steps. Design: "Needle Checkout Design", without
 * the step numbers and the Bag · Details · Done bar, and without the note under cash on delivery.
 * The site's own header stays.
 *
 *   Delivery address   her saved addresses as radio cards (the default is picked). Picking another
 *                      makes it her default, and the bag loads again from the server with its fee.
 *                      "Add a new address" opens the address sheet.
 *   Delivery           "Standard delivery to Gharbia", "Arrives Thu 3 – Sat 5 Dec", the fee
 *   Payment            Cash on delivery, the only way for now (already chosen)
 *   Notes              for the courier (optional)
 *   Order summary      the pieces, Subtotal, You save, Delivery, Total (all from GET /api/cart/)
 *
 * Phones: one column, the total and Place order pinned to the bottom. From md: the sections on
 * one side, the summary (with Place order) sticky on the other.
 * Nothing is decided here: the amounts and the delivery dates come from GET /api/cart/, and Place
 * order sends only the courier notes to POST /api/orders/; the database reads her address, bag
 * and prices, checks the stock and works out the order (see supabase/migrations/*_orders.sql).
 */
export default function CheckoutPage() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { cart, signedOut, isLoading, isFetching } = useCart();
  const { addresses, makeDefault } = useAddresses();
  const [notes, setNotes] = useState("");
  const [sendOrder] = usePlaceOrderMutation();
  // true from Place order until the next page opens (the bag empties on the way: no flash of it).
  const [placing, setPlacing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [switching, setSwitching] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const address = cart?.delivery.address ?? null;
  const arrival = cart?.delivery.arrives ?? null;
  const lines = cart?.lines.filter((line) => line.available) ?? [];
  const overStock = !!cart?.lines.some((line) => line.overStock);
  const busy = isFetching || switching !== null;
  const canPlace =
    !!cart && cart.summary.pieces > 0 && !overStock && !!address && cart.summary.shipping != null && !busy && !placing;

  async function pickAddress(id: number) {
    if (id === address?.id || switching !== null) return;
    setSwitching(id);
    try {
      await makeDefault(id);
    } catch {
      toast.info({ title: t("address.errors.save") });
    } finally {
      setSwitching(null);
    }
  }

  async function placeOrder() {
    if (!cart || !address || !canPlace) return;
    setPlacing(true);
    try {
      const order = await sendOrder({ notes }).unwrap();
      setLeaving(true);
      await router.replace(`${localePath(locale, CHECKOUT_SUCCESS_PATH)}/?order=${encodeURIComponent(order.number)}`);
    } catch (error) {
      // The bag loads again (prices, stock or her address may have changed); this says why.
      const code = orderErrorCode(error);
      toast.info({
        title: t(
          code === "over_stock"
            ? "checkout.errors.overStock"
            : code === "invalid_area"
              ? "address.errors.areaGone"
              : code === "no_address"
                ? "checkout.errors.noAddress"
                : code === "empty_bag"
                  ? "checkout.errors.emptyBag"
                  : code === "promo_invalid"
                    ? "checkout.errors.promoInvalid"
                    : "checkout.error",
        ),
      });
      setPlacing(false);
    }
  }

  return (
    <>
      <Seo title={t("checkout.seo")} noindex />

      <div className="mx-auto w-full max-w-[1184px] px-4 pt-6 pb-12 md:px-8 md:pt-12 md:pb-24 xl:px-0">
        <div className="flex flex-col gap-2 pb-6 md:gap-3 md:pb-10">
          <Typography variant="eyebrow" color="wine">
            {t("checkout.eyebrow")}
          </Typography>
          <Typography variant="h1" italic>
            {t("checkout.title")}
          </Typography>
        </div>

        {isLoading || leaving ? (
          <div aria-hidden="true" className="grid animate-pulse gap-4 md:max-w-[calc(100%-420px)]">
            <div className="h-24 rounded-field bg-ink/[0.05]" />
            <div className="h-56 rounded-field bg-ink/[0.05]" />
            <div className="h-40 rounded-field bg-ink/[0.05]" />
          </div>
        ) : signedOut ? (
          <EmptyBag kind="signedOut" />
        ) : !cart || lines.length === 0 ? (
          <EmptyBag />
        ) : (
          <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
            <div className="flex flex-col gap-4 md:gap-6">
              <MiniSummary cart={cart} />

              <Panel title={t("checkout.address.title")} id="checkout-address">
                <ul role="radiogroup" aria-labelledby="checkout-address" className="grid gap-3">
                  {addresses.map((a) => (
                    <li key={a.id}>
                      <AddressOption
                        address={a}
                        checked={a.id === (switching ?? address?.id)}
                        busy={switching === a.id}
                        onPick={() => pickAddress(a.id)}
                      />
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setFormOpen(true)}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-field border border-dashed border-ink/30 px-4 text-start text-burgundy transition-colors hover:border-burgundy hover:bg-burgundy/[0.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                >
                  <PlusIcon />
                  <Typography variant="subtitle" as="span" color="burgundy">
                    {t("checkout.address.add")}
                  </Typography>
                </button>
                {address && address.shipping_fee == null && <FieldMessage tone="error">{t("address.errors.areaGone")}</FieldMessage>}
              </Panel>

              <Panel title={t("checkout.delivery.title")}>
                {address ? (
                  <div className="flex items-center gap-4">
                    <IconCircle>
                      <TruckIcon />
                    </IconCircle>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <Typography variant="subtitle" as="p">
                        {t("checkout.delivery.to", { place: address.governorate.name?.[locale] ?? "" })}
                      </Typography>
                      {arrival && (
                        <Typography variant="bodySm" color="muted">
                          {t("checkout.delivery.arrives", {
                            from: formatDay(arrival.from, dateLocale(locale)),
                            to: formatDay(arrival.to, dateLocale(locale)),
                          })}
                        </Typography>
                      )}
                    </div>
                    <Typography variant="subtitle" as="span" color={cart.summary.freeShipping ? "wine" : "ink"} className={cn("shrink-0 tabular-nums", busy && "opacity-50")}>
                      {cart.summary.freeShipping
                        ? t("bag.summary.deliveryFree")
                        : cart.summary.shipping != null
                          ? formatPrice(cart.summary.shipping, locale)
                          : "–"}
                    </Typography>
                  </div>
                ) : (
                  <Typography variant="bodySm" color="muted">
                    {t("checkout.delivery.chooseAddress")}
                  </Typography>
                )}
              </Panel>

              <Panel title={t("checkout.payment.title")}>
                <div role="radiogroup" aria-label={t("checkout.payment.title")}>
                  <div role="radio" aria-checked="true" className="flex items-center gap-4 rounded-field border border-burgundy p-4 ring-1 ring-burgundy">
                    <Radio checked />
                    <IconCircle>
                      <CashIcon />
                    </IconCircle>
                    <Typography variant="subtitle" as="span">
                      {t("checkout.payment.cash")}
                    </Typography>
                  </div>
                </div>
                <TextArea
                  label={t("checkout.notes.label")}
                  placeholder={t("checkout.notes.placeholder")}
                  optional
                  rows={3}
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Panel>

              <PromoCode promo={cart.promo} disabled={busy} />

              {/* Phones: the summary at the end; Place order is in the bar pinned to the bottom. */}
              <CheckoutSummary id="checkout-summary" onAddAddress={() => setFormOpen(true)} cart={cart} lines={lines} busy={busy} overStock={overStock} className="flex md:hidden" />
            </div>

            {/* From md: the summary on the side, sticky, with Place order under the total. */}
            <CheckoutSummary
              id="checkout-summary-side"
              onAddAddress={() => setFormOpen(true)}
              cart={cart}
              lines={lines}
              busy={busy}
              overStock={overStock}
              action={
                <div className="flex flex-col gap-3">
                  <PlaceOrderButton disabled={!canPlace} placing={placing} onClick={placeOrder} />
                  <Agree />
                </div>
              }
              className="hidden md:sticky md:top-28 md:flex"
            />
          </div>
        )}
      </div>

      {cart && lines.length > 0 && !signedOut && !leaving && (
        <>
          <div aria-hidden="true" className="h-36 md:hidden" />
          <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t border-burgundy/10 bg-ivory/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
              <div className={cn("flex flex-col gap-1.5 transition-opacity", busy && "opacity-50")}>
                <Typography variant="note" color="muted">
                  {t("checkout.bar.total")}
                </Typography>
                <Typography variant="price" as="span" color="ink" className="font-medium">
                  {formatPrice(cart.summary.total, locale)}
                </Typography>
              </div>
              <PlaceOrderButton disabled={!canPlace} placing={placing} onClick={placeOrder} />
            </div>
            <Agree />
          </div>
        </>
      )}

      <AddressFormSheet open={formOpen} onClose={() => setFormOpen(false)} address={null} />
    </>
  );
}

/** A white card with a display-face title. */
function Panel({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-field border border-ink/10 bg-white p-5 md:gap-5 md:p-7">
      <Typography variant="h2" as="h2" id={id}>
        {title}
      </Typography>
      {children}
    </section>
  );
}

/** Phones: "3 pieces · Show summary" with the first photos and the total; jumps to the summary. */
function MiniSummary({ cart }: { cart: Cart }) {
  const { t, locale } = useTranslation();
  const photos = cart.lines.filter((line) => line.available && line.image).slice(0, 3);
  return (
    <div className="flex items-center gap-4 rounded-field border border-ink/10 bg-white p-4 md:hidden">
      <div className="flex shrink-0 gap-0.5" aria-hidden="true">
        {photos.map((line) => (
          <Image key={line.sku} src={line.image!.url} alt="" width={26} height={36} sizes="26px" className="h-9 w-[26px] object-cover" />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Typography variant="bodySm" as="span">
          {cart.count === 1
            ? t("bag.piecesOne", { count: formatNumber(1, locale) })
            : t("bag.pieces", { count: formatNumber(cart.count, locale) })}
        </Typography>
        <a href="#checkout-summary" className="self-start text-sm text-ink underline underline-offset-4">
          {t("checkout.showSummary")}
        </a>
      </div>
      <Typography variant="price" as="span" className="shrink-0">
        {formatPrice(cart.summary.total, locale)}
      </Typography>
    </div>
  );
}

/** One saved address as a radio card. */
function AddressOption({ address, checked, busy, onPick }: { address: Address; checked: boolean; busy: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-busy={busy || undefined}
      onClick={onPick}
      className={cn(
        "flex w-full cursor-pointer items-start gap-3 rounded-field border p-4 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
        checked ? "border-burgundy ring-1 ring-burgundy" : "border-ink/[0.12] hover:border-ink/30",
      )}
    >
      <span className="pt-2.5">
        <Radio checked={checked} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <AddressSummary address={address} />
        {busy && (
          <Typography variant="caption" color="muted" className="ps-[60px]">
            {t("checkout.address.changing")}
          </Typography>
        )}
      </span>
    </button>
  );
}

/** The order summary card: the pieces, the amounts from the server, and `action` (Place order). */
function CheckoutSummary({
  cart,
  lines,
  busy,
  overStock,
  action,
  id,
  onAddAddress,
  className,
}: {
  id: string;
  /** "Add an address" in the delivery row opens the address form. */
  onAddAddress: () => void;
  cart: Cart;
  lines: Cart["lines"];
  busy: boolean;
  overStock: boolean;
  action?: ReactNode;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const price = (amount: number) => formatPrice(amount, locale);
  const { summary } = cart;

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      aria-busy={busy || undefined}
      className={cn("scroll-mt-28 flex-col gap-5 rounded-field border border-ink/10 bg-white p-5 md:p-7", className)}
    >
      <div className="flex items-center justify-between gap-3">
        <Typography variant="h2" as="h2" id={`${id}-title`}>
          {t("bag.summary.title")}
        </Typography>
        <Button variant="link" href={localePath(locale, "/bag")} className="-my-3">
          {t("checkout.summary.editBag")}
        </Button>
      </div>

      <ul className="flex flex-col gap-4">
        {lines.map((line) => (
          <li key={line.sku} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-4">
            <div className="relative">
              {line.image ? (
                <Image src={line.image.url} alt={line.image.alt[locale] ?? line.name[locale]} width={56} height={75} sizes="56px" className="h-[75px] w-14 object-cover" />
              ) : (
                <div className="h-[75px] w-14 bg-leather" />
              )}
              <span className="absolute -end-2 -top-2 grid size-6 place-items-center rounded-full bg-burgundy text-xs text-champagne">
                {formatNumber(line.quantity, locale)}
              </span>
            </div>
            <div className="flex min-w-0 flex-col">
              <Typography variant="body" as="span" className="font-display text-lg leading-snug">
                {line.name[locale]}
              </Typography>
              <Typography variant="caption" color="muted">
                {line.color[locale]} · {line.size[locale]}
              </Typography>
            </div>
            <Typography variant="bodySm" as="span" className="font-medium tabular-nums">
              {price(line.lineTotal)}
            </Typography>
          </li>
        ))}
      </ul>

      {overStock && <FieldMessage tone="error">{t("checkout.summary.overStock")}</FieldMessage>}

      <dl className={cn("flex flex-col gap-3 border-t border-ink/10 pt-5 transition-opacity", busy && "opacity-50")}>
        <Row label={t("bag.summary.subtotal")} value={price(summary.subtotal)} />
        {summary.savings > 0 && <Row label={t("bag.summary.savings")} value={`−${price(summary.savings)}`} wine />}
        <Row
          label={t("bag.summary.delivery")}
          value={
            summary.freeShipping
              ? t("bag.summary.deliveryFree")
              : summary.shipping != null
                ? price(summary.shipping)
                : cart.delivery.address
                  ? t("bag.summary.deliveryUnavailable")
                  : t("bag.summary.deliveryNeedsAddress")
          }
          wine={summary.freeShipping}
          onClick={!cart.delivery.address && !summary.freeShipping ? onAddAddress : undefined}
        />
        {summary.discount > 0 && cart.promo && (
          <Row label={t("bag.promo.row", { code: cart.promo.code })} value={`−${price(summary.discount)}`} wine />
        )}
      </dl>


      <div className={cn("flex flex-col gap-2 border-t border-ink/10 pt-5 transition-opacity", busy && "opacity-50")}>
        <div className="flex items-baseline justify-between gap-4">
          <Typography variant="subtitle" as="span">
            {t("bag.summary.total")}
          </Typography>
          <Typography variant="priceDisplay" as="span" color="ink">
            {price(summary.total)}
          </Typography>
        </div>
        <Typography variant="caption" color="muted">
          {t("checkout.summary.paysCash")}
        </Typography>
      </div>

      {action}
    </section>
  );
}

function Row({ label, value, wine = false, onClick }: { label: string; value: string; wine?: boolean; onClick?: () => void }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <Typography variant="bodySm" color="muted" as="dt">
        {label}
      </Typography>
      <dd>
        {onClick ? (
          <SummaryAction onClick={onClick}>{value}</SummaryAction>
        ) : (
          <Typography variant="bodySm" color={wine ? "wine" : "ink"} as="span" className="font-medium tabular-nums">
            {value}
          </Typography>
        )}
      </dd>
    </div>
  );
}

function PlaceOrderButton({ disabled, placing, onClick }: { disabled: boolean; placing: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button shape="field" fullWidth disabled={disabled} loading={placing} onClick={onClick} startIcon={<LockIcon />}>
      {placing ? t("checkout.placing") : t("checkout.place")}
    </Button>
  );
}

/** "By placing your order you agree to our privacy policy." */
function Agree() {
  const { t, locale } = useTranslation();
  const [before, after] = t("checkout.agree").split("{privacy}");
  return (
    <Typography variant="caption" color="muted" className="text-center">
      {before}
      <Link href={localePath(locale, "/privacy")} className="text-ink underline underline-offset-2">
        {t("checkout.privacy")}
      </Link>
      {after}
    </Typography>
  );
}

function Radio({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-colors",
        checked ? "border-burgundy" : "border-ink/25",
      )}
    >
      {checked && <span className="size-2.5 rounded-full bg-burgundy" />}
    </span>
  );
}

function IconCircle({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-leather text-burgundy">
      {children}
    </span>
  );
}

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true } as const;

function TruckIcon() {
  return (
    <svg {...icon}>
      <path d="M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7z" strokeLinejoin="round" />
      <circle cx="7" cy="17.5" r="1.7" />
      <circle cx="17" cy="17.5" r="1.7" />
    </svg>
  );
}

function CashIcon() {
  return (
    <svg {...icon}>
      <rect x="3" y="6.5" width="18" height="11" rx="1.5" />
      <circle cx="12" cy="12" r="2.4" />
      <path d="M6.5 9.5v5M17.5 9.5v5" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg {...icon} width={18} height={18}>
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg {...icon} width={16} height={16}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}
