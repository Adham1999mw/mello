import { useRouter } from "next/router";
import { SHOP_NEW_PATH } from "@/components/bag/links";
import { formatPrice } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import { Button, Typography, cn } from "@/components/ui";
import { dateLocale } from "@/i18n/intl";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { formatPhone, phoneDigits } from "@/lib/auth/form";
import { formatDay } from "@/lib/checkout/order";
import type { Order } from "@/lib/orders/types";
import { useOrder } from "@/store/services/orders";

/**
 * /checkout/success/: "Order placed". Design: "Needle Checkout Design" → Order placed.
 *   The check seal, "Order N-10482", "Thank you, Mariam",
 *   "We'll call you on +20 … to confirm it", the amount to have ready, a short timeline
 *   (placed · confirmation call · out for delivery) and Continue shopping / Track your order.
 * The order comes from the server (GET /api/orders/:number/, ?order=N-10482): number, name,
 * phone, total and dates are all as the database saved them.
 */
export default function OrderPlacedPage() {
  const { t } = useTranslation();
  const { query, isReady } = useRouter();
  const number = typeof query.order === "string" ? query.order : null;
  const { order, isLoading, notFound } = useOrder(isReady ? number : null);
  return (
    <>
      <Seo title={t("checkout.done.seo")} noindex />
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-6 px-4 pt-10 pb-16 text-center md:pt-16 md:pb-24">
        {order ? (
          <Placed order={order} />
        ) : !isReady || isLoading || !notFound ? (
          <div aria-hidden="true" className="h-96 w-full animate-pulse rounded-field bg-ink/[0.04]" />
        ) : (
          <NoOrder />
        )}
      </div>
    </>
  );
}

function Placed({ order }: { order: Order }) {
  const { t, locale } = useTranslation();
  const firstName = order.recipientName.trim().split(/\s+/)[0];
  // The phone reads left to right inside the sentence, also in Arabic.
  const [before, after] = t("checkout.done.body").split("{phone}");
  const time = new Intl.DateTimeFormat(dateLocale(locale), { hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(order.placedAt));

  return (
    <>
      <span aria-hidden="true" className="grid size-28 place-items-center rounded-full bg-leather p-2">
        <span className="grid size-full place-items-center rounded-full bg-burgundy text-champagne">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>

      {order.number && (
        <Typography variant="eyebrow" color="wine">
          {t("checkout.done.order", { number: order.number })}
        </Typography>
      )}
      <Typography variant="h1" italic className="text-balance">
        {firstName ? t("checkout.done.thanks", { name: firstName }) : t("checkout.done.thanksNoName")}
      </Typography>
      <Typography variant="body" color="muted" className="text-pretty">
        {before}
        <bdi dir="ltr" className="whitespace-nowrap">
          +20 {formatPhone(phoneDigits(order.phone))}
        </bdi>
        {after}
      </Typography>

      <section className="flex w-full flex-col gap-5 rounded-field border border-ink/10 bg-white p-5 text-start md:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <Typography variant="subtitle" as="h2">
            {t("checkout.done.haveReady")}
          </Typography>
          <Typography variant="priceDisplay" as="span" color="ink" className="shrink-0">
            {formatPrice(order.total, locale)}
          </Typography>
        </div>
        <ol className="flex flex-col">
          <Step done title={t("checkout.done.placed")} sub={t("checkout.done.today", { time })} />
          <Step title={t("checkout.done.call")} sub={t("checkout.done.callWhen")} />
          <Step
            last
            title={t("checkout.done.out")}
            sub={
              order.arrives
                ? `${formatDay(order.arrives.from, dateLocale(locale))} – ${formatDay(order.arrives.to, dateLocale(locale))}`
                : undefined
            }
          />
        </ol>
      </section>

      <div className="flex w-full flex-col gap-3">
        <Button href={localePath(locale, SHOP_NEW_PATH)} shape="field" fullWidth>
          {t("checkout.done.continue")}
        </Button>
        <Button href={localePath(locale, `/account/orders/${order.number}`)} variant="outline" shape="field" fullWidth>
          {t("checkout.done.track")}
        </Button>
      </div>
    </>
  );
}

/** One step of the timeline: a dot (green check when done), the line to the next one, two lines of text. */
function Step({ title, sub, done = false, last = false }: { title: string; sub?: string; done?: boolean; last?: boolean }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4">
      <span className="flex flex-col items-center">
        <span
          aria-hidden="true"
          className={cn("grid size-7 shrink-0 place-items-center rounded-full", done ? "bg-success text-white" : "bg-ink/10")}
        >
          {done && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
        {!last && <span aria-hidden="true" className="w-0.5 flex-1 bg-ink/10" />}
      </span>
      <span className={cn("flex flex-col gap-0.5", !last && "pb-5")}>
        <Typography variant="subtitle" as="span">
          {title}
        </Typography>
        {sub && (
          <Typography variant="bodySm" color="muted">
            {sub}
          </Typography>
        )}
      </span>
    </li>
  );
}

function NoOrder() {
  const { t, locale } = useTranslation();
  return (
    <>
      <Typography variant="body" color="muted">
        {t("checkout.done.none")}
      </Typography>
      <Button href={localePath(locale, SHOP_NEW_PATH)} shape="field" fullWidth="mobile">
        {t("checkout.done.continue")}
      </Button>
    </>
  );
}
