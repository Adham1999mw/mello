import { useId, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import AccountLayout from "@/components/account/AccountLayout";
import { SHOP_NEW_PATH } from "@/components/bag/links";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import { Button, Typography, cn } from "@/components/ui";
import { dateLocale } from "@/i18n/intl";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { formatPhone, phoneDigits } from "@/lib/auth/form";
import type { Order } from "@/lib/orders/types";
import { useOrder } from "@/store/services/orders";
import { whatsappUrl } from "@/theme/brand";
import CancelOrder from "./CancelOrder";
import { ChevronIcon, PhoneIcon, VanIcon } from "./OrderCard";
import OrderStatusBadge from "./OrderStatusBadge";
import OrderStepper from "./OrderStepper";
import { arrivesRange, isActive, shortDate } from "./status";

/**
 * /account/orders/N-10482/: one order, inside the account frame. Read top to bottom on a phone:
 *
 *   1. Status card   "Order N-10482 · ● On its way", what's happening in one sentence,
 *                    the step row (Placed · Confirmed · On its way · Delivered) with dates,
 *                    and the expected delivery days. Leather while it's on its way, white after.
 *                    No answer to our call: a WhatsApp button to confirm, right here.
 *                    Before we confirm it: "Cancel order" (asks first, see CancelOrder).
 *   2. Your pieces   photo, name, color · size, quantity and price, each linking to the product
 *   3. Delivery address and Payment (cash on delivery: what to have ready)
 *   4. Order summary  subtotal, savings, promo, delivery, total (as the database saved them)
 *   5. Help          WhatsApp with the order number already typed
 *
 * From md up the same column sits in the account panel; address and payment go side by side.
 * Everything comes from GET /api/orders/:number/ (RLS: only her own orders).
 */
export default function OrderDetailPage({ number }: { number: string }) {
  const { t } = useTranslation();
  const { order, isLoading, notFound } = useOrder(number);

  return (
    <>
      <Seo title={t("orders.seo.detail", { number })} noindex />
      <AccountLayout page="orders" back={{ href: "/account/orders", label: t("orders.back") }}>
        {order ? <Detail order={order} /> : isLoading || !notFound ? <Loading /> : <Missing />}
      </AccountLayout>
    </>
  );
}

function Detail({ order }: { order: Order }) {
  const { t, locale } = useTranslation();
  const price = (amount: number) => formatPrice(amount, locale);
  const active = isActive(order.status);

  return (
    <div className="grid gap-6 md:gap-8">
      <BackLink />
      <StatusCard order={order} />

      <Section title={t("orders.detail.items")} aside={order.pieces === 1 ? t("orders.card.piecesOne") : t("orders.card.pieces", { count: formatNumber(order.pieces, locale) })}>
        <ul className="divide-y divide-ink/[0.07] rounded-field border border-ink/[0.08] bg-white px-4 md:px-5">
          {order.lines.map((line) => (
            <li key={line.sku}>
              <Line line={line} />
            </li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-6 md:grid-cols-2 md:gap-4">
        <Section title={t("orders.detail.deliverTo")}>
          <Card>
            <Typography variant="subtitle" as="p">
              {order.recipientName}
            </Typography>
            <Typography variant="bodySm" color="muted">
              <bdi dir="ltr">+20 {formatPhone(phoneDigits(order.phone))}</bdi>
            </Typography>
            <Typography variant="bodySm" className="mt-1 text-pretty">
              {addressLine(order, locale, t)}
            </Typography>
            {order.landmark && (
              <Typography variant="bodySm" color="muted">
                {order.landmark}
              </Typography>
            )}
            {order.notes && (
              <div className="mt-2 grid gap-0.5 border-t border-ink/[0.07] pt-3">
                <Typography variant="caption" color="muted">
                  {t("orders.detail.notes")}
                </Typography>
                <Typography variant="bodySm" className="break-words">
                  {order.notes}
                </Typography>
              </div>
            )}
          </Card>
        </Section>

        <Section title={t("orders.detail.payment")}>
          <Card className="flex-row items-center gap-3.5">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-ivory text-wine">
              <CashIcon />
            </span>
            <span className="grid">
              <Typography variant="subtitle" as="span">
                {t("orders.detail.cash")}
              </Typography>
              <Typography variant="bodySm" as="span" color="muted">
                {order.status === "delivered"
                  ? t("orders.detail.paid")
                  : order.status === "cancelled"
                    ? t("orders.detail.nothingToPay")
                    : t("orders.detail.payOnDelivery", { total: price(order.total) })}
              </Typography>
            </span>
          </Card>
        </Section>
      </div>

      <section aria-labelledby="order-summary" className="grid gap-4 rounded-field border border-ink/[0.08] bg-white p-5 md:p-6">
        <Typography variant="subtitle" as="h2" id="order-summary">
          {t("orders.detail.summary")}
        </Typography>
        <dl className="grid gap-2.5">
          <Row label={t("bag.summary.subtotal")} value={price(order.subtotal)} />
          {order.savings > 0 && <Row label={t("bag.summary.savings")} value={`−${price(order.savings)}`} wine />}
          {order.discount > 0 && order.promoCode && (
            <Row label={t("bag.promo.row", { code: order.promoCode })} value={`−${price(order.discount)}`} wine />
          )}
          <Row
            label={t("bag.summary.delivery")}
            value={order.freeShipping ? t("bag.summary.deliveryFree") : price(order.shipping)}
            wine={order.freeShipping}
          />
        </dl>
        <div className="flex items-baseline justify-between gap-4 border-t border-ink/[0.08] pt-4">
          <Typography variant="subtitle" as="span">
            {t("bag.summary.total")}
          </Typography>
          <Typography variant="priceDisplay" as="span" color="ink" className={cn(order.status === "cancelled" && "text-ink-muted line-through")}>
            {price(order.total)}
          </Typography>
        </div>
      </section>

      <section className="grid gap-3 rounded-field bg-ink/[0.04] p-5 md:flex md:items-center md:justify-between md:gap-6 md:p-6">
        <div className="grid gap-1">
          <Typography variant="subtitle" as="h2">
            {t("orders.detail.help")}
          </Typography>
          <Typography variant="bodySm" color="muted">
            {t("orders.detail.helpBody")}
          </Typography>
        </div>
        <Button
          href={whatsappUrl(t("orders.detail.helpMessage", { number: order.number }))}
          target="_blank"
          rel="noopener noreferrer"
          variant="outline"
          shape="field"
          size="sm"
          fullWidth="mobile"
          startIcon={<ChatIcon />}
          className="shrink-0"
        >
          {t("orders.detail.helpCta")}
        </Button>
      </section>

      {!active && (
        <Button href={localePath(locale, SHOP_NEW_PATH)} shape="field" fullWidth="mobile" className="md:justify-self-start">
          {t("orders.detail.shopAgain")}
        </Button>
      )}
    </div>
  );
}

/** "‹ All orders" above the card, from md up (phones have the back button of the account frame). */
function BackLink() {
  const { t, locale } = useTranslation();
  return (
    <Link
      href={localePath(locale, "/account/orders")}
      className="hidden min-h-11 items-center gap-1.5 justify-self-start text-ink-muted hover:text-ink md:-my-3 md:inline-flex"
    >
      <span className="rotate-180">
        <ChevronIcon />
      </span>
      <Typography variant="label" as="span">
        {t("orders.back")}
      </Typography>
    </Link>
  );
}

/** The top card: where the order is, in words and as steps. */
function StatusCard({ order }: { order: Order }) {
  const { t, locale } = useTranslation();
  const active = isActive(order.status);
  const noAnswer = order.status === "placed" && (order.call.status === "no_answer" || order.call.status === "wrong_number");
  const phone = `+20 ${formatPhone(phoneDigits(order.phone))}`;
  const placedOn = new Intl.DateTimeFormat(dateLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(order.placedAt));

  const [numberBefore, numberAfter] = t("orders.detail.order").split("{number}");

  let message: ReactNode;
  if (order.status === "placed") {
    // The phone reads left to right inside the sentence, also in Arabic.
    const [before, after] = t(noAnswer ? "orders.message.placedNoAnswer" : "orders.message.placed").split("{phone}");
    message = (
      <>
        {before}
        <bdi dir="ltr" className="whitespace-nowrap">
          {phone}
        </bdi>
        {after}
      </>
    );
  } else if (order.status === "shipped") {
    message = t("orders.message.shipped", { total: formatPrice(order.total, locale) });
  } else if (order.status === "delivered") {
    message = t("orders.message.delivered", { date: shortDate(order.timeline.deliveredAt ?? order.placedAt, locale) });
  } else if (order.status === "cancelled") {
    const date = shortDate(order.timeline.cancelledAt ?? order.placedAt, locale);
    message = t(order.cancelledBy === "customer" ? "orders.message.cancelledByYou" : "orders.message.cancelled", { date });
  } else {
    message = t("orders.message.confirmed");
  }

  return (
    <section
      aria-labelledby="order-status"
      className={cn(
        "grid gap-5 rounded-field p-5 md:gap-6 md:p-7",
        active ? "bg-leather" : "border border-ink/[0.08] bg-white",
      )}
    >
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Typography variant="eyebrow" color="wine">
            {numberBefore}
            <bdi dir="ltr">{order.number}</bdi>
            {numberAfter}
          </Typography>
          <OrderStatusBadge status={order.status} className={cn(order.status === "placed" && "bg-white")} />
        </div>
        <Typography variant="h1" as="h1" id="order-status" className="text-balance">
          {t(`orders.headline.${order.status}`)}
        </Typography>
        <Typography variant="bodySm" color={noAnswer ? "wine" : "muted"} className="text-pretty">
          {message}
        </Typography>
        {noAnswer && (
          <Button
            href={whatsappUrl(t("orders.detail.helpMessage", { number: order.number }))}
            target="_blank"
            rel="noopener noreferrer"
            shape="field"
            size="sm"
            fullWidth="mobile"
            startIcon={<ChatIcon />}
            className="md:justify-self-start"
          >
            {t("orders.detail.helpCta")}
          </Button>
        )}
      </div>

      <div className={cn("rounded-[12px] px-1 pt-4 pb-3 md:px-2", active ? "bg-white/70" : "bg-ivory")}>
        <OrderStepper status={order.status} timeline={order.timeline} />
      </div>

      <div className="grid gap-2 border-t border-ink/10 pt-4">
        {active && order.arrives && (
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/70 text-wine">
              <VanIcon />
            </span>
            <span className="grid min-w-0">
              <Typography variant="caption" as="span" color="muted">
                {t("orders.detail.arrives")}
              </Typography>
              <Typography variant="subtitle" as="span">
                {arrivesRange(order.arrives, locale)}
              </Typography>
            </span>
          </div>
        )}
        {order.status === "placed" && !noAnswer && !order.arrives && (
          <Typography variant="bodySm" as="span" color="muted" className="flex items-center gap-2">
            <PhoneIcon />
            {t("orders.card.awaitingCall")}
          </Typography>
        )}
        <Typography variant="caption" color="muted">
          {t("orders.detail.placedOn", { date: placedOn })}
        </Typography>
        {order.canCancel && (
          <div className="mt-2 grid gap-2 md:flex md:items-center md:justify-between md:gap-4">
            <Typography variant="caption" color="muted" className="text-pretty">
              {t("orders.cancel.hint")}
            </Typography>
            <CancelOrder order={order} className="shrink-0" />
          </div>
        )}
      </div>
    </section>
  );
}

function Line({ line }: { line: Order["lines"][number] }) {
  const { t, locale } = useTranslation();
  const href = localePath(locale, `/product/${line.productSlug}`);
  const onSale = line.unitCompareAtPrice != null && line.unitCompareAtPrice > line.unitPrice;
  return (
    <article className="grid grid-cols-[64px_minmax(0,1fr)] gap-3.5 py-4 md:grid-cols-[72px_minmax(0,1fr)] md:gap-4">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[3/4] overflow-hidden rounded-[8px] bg-leather">
        {line.imageUrl && <Image src={line.imageUrl} alt="" fill sizes="72px" className="object-cover" />}
      </Link>
      <div className="flex min-w-0 flex-col gap-1">
        <Typography variant="h4" as="h3" className="font-normal">
          <Link href={href} className="hover:opacity-70">
            {line.name[locale]}
          </Link>
        </Typography>
        <Typography variant="bodySm" color="muted">
          {t("orders.detail.line", { color: line.color[locale], size: line.size[locale] })}
        </Typography>
        <div className="mt-auto flex items-baseline justify-between gap-3 pt-1">
          <Typography variant="bodySm" as="span" color="muted">
            {t("orders.detail.qty", { qty: formatNumber(line.quantity, locale) })}
          </Typography>
          <span className="flex items-baseline gap-2">
            {onSale && (
              <Typography variant="priceSm" as="span" color="muted" className="line-through">
                {formatPrice(line.unitCompareAtPrice! * line.quantity, locale)}
              </Typography>
            )}
            <Typography variant="price" as="span" color="ink" className="font-medium">
              {formatPrice(line.lineTotal, locale)}
            </Typography>
          </span>
        </div>
      </div>
    </article>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid content-start gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <Typography variant="eyebrow" color="muted" as="h2" id={id}>
          {title}
        </Typography>
        {aside && (
          <Typography variant="caption" color="muted">
            {aside}
          </Typography>
        )}
      </div>
      {children}
    </section>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex h-full flex-col gap-0.5 rounded-field border border-ink/[0.08] bg-white p-4 md:p-5", className)}>{children}</div>;
}

function Row({ label, value, wine }: { label: string; value: string; wine?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <Typography variant="bodySm" as="dt" color="muted">
        {label}
      </Typography>
      <Typography variant="bodySm" as="dd" color={wine ? "wine" : "ink"} className="tabular-nums">
        {value}
      </Typography>
    </div>
  );
}

type T = ReturnType<typeof useTranslation>["t"];

/** "Building 14, floor 3, apt 12, El-Geish St., Tanta, Gharbia": the address as it was saved on the order. */
function addressLine(order: Order, locale: "ar" | "en", t: T): string {
  const parts = [
    order.building && t("address.line.building", { value: order.building }),
    order.floor && t("address.line.floor", { value: order.floor }),
    order.apartment && t("address.line.apartment", { value: order.apartment }),
    order.street,
    order.area.name[locale],
    order.governorate.name[locale],
  ].filter(Boolean);
  return parts.join(locale === "ar" ? "، " : ", ");
}

function Loading() {
  return (
    <div aria-busy="true" className="grid gap-6">
      <div className="h-80 animate-pulse rounded-field bg-leather/60" />
      <div className="h-48 animate-pulse rounded-field bg-ink/[0.05]" />
    </div>
  );
}

function Missing() {
  const { t, locale } = useTranslation();
  return (
    <div className="grid justify-items-center gap-3 rounded-field border border-ink/[0.08] bg-white px-6 py-12 text-center">
      <Typography variant="h2" as="h1">
        {t("orders.notFound.title")}
      </Typography>
      <Typography variant="bodySm" color="muted" className="max-w-[36ch] text-pretty">
        {t("orders.notFound.body")}
      </Typography>
      <Button href={localePath(locale, "/account/orders")} shape="field" fullWidth="mobile" className="mt-2">
        {t("orders.viewAll")}
      </Button>
    </div>
  );
}

// ---------- icons ----------

const CashIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="6.5" width="18" height="11" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M6.5 9.5v5M17.5 9.5v5" strokeLinecap="round" />
  </svg>
);
const ChatIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 6.5h15v10h-9l-4 3v-3h-2z" />
  </svg>
);
