import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { Typography, cn } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { OrderListItem } from "@/lib/orders/types";
import OrderStatusBadge from "./OrderStatusBadge";
import OrderStepper from "./OrderStepper";
import { arrivesRange, isActive, shortDate } from "./status";

// One order on "My orders" (and "Latest order" on the account overview). The whole card is one link
// to the order page. Mobile first, one column:
//
//   N-10482                       ● On its way
//   Placed 2 Dec · 3 pieces
//   [photo][photo][+1]               EGP 4,250
//   ○───●───●───○          (in progress only)
//   🚚 Arrives Thu 3 – Sat 5 Dec
//
// Past orders are quieter: no step row, and the last line says when it was delivered or cancelled.
export default function OrderCard({ order, className }: { order: OrderListItem; className?: string }) {
  const { t, locale } = useTranslation();
  const active = isActive(order.status);
  // "+2" only when there may be more pieces than the photos show (the list sends at most 3).
  const extra = order.previews.length >= 3 ? order.pieces - order.previews.length : 0;

  const note: { icon: ReactNode; text: string } | null =
    order.status === "delivered" && order.timeline.deliveredAt
      ? { icon: <HomeIcon />, text: t("orders.card.delivered", { date: shortDate(order.timeline.deliveredAt, locale) }) }
      : order.status === "cancelled" && order.timeline.cancelledAt
        ? { icon: null, text: t("orders.card.cancelled", { date: shortDate(order.timeline.cancelledAt, locale) }) }
        : order.status === "placed"
          ? { icon: <PhoneIcon />, text: t("orders.card.awaitingCall") }
          : active && order.arrives
            ? { icon: <VanIcon />, text: t("orders.card.arrives", { range: arrivesRange(order.arrives, locale) }) }
            : null;

  return (
    <Link
      href={localePath(locale, `/account/orders/${order.number}`)}
      aria-label={t("orders.card.open", { number: order.number, status: t(`orders.status.${order.status}`) })}
      className={cn(
        "group grid gap-4 rounded-field border border-ink/[0.08] bg-white p-4 transition-[border-color,box-shadow] md:p-5",
        "hover:border-ink/20 hover:shadow-[0_18px_40px_-30px_rgb(42_4_13/0.5)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <Typography variant="subtitle" as="span" className="tabular-nums">
            <bdi dir="ltr">{order.number}</bdi>
          </Typography>
          <Typography variant="bodySm" as="span" color="muted">
            {t("orders.card.placed", { date: shortDate(order.timeline.placedAt, locale) })}
            {" · "}
            {order.pieces === 1 ? t("orders.card.piecesOne") : t("orders.card.pieces", { count: formatNumber(order.pieces, locale) })}
          </Typography>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="flex items-end justify-between gap-3">
        <span aria-hidden="true" className="flex -space-x-3 rtl:space-x-reverse">
          {order.previews.map((piece, i) => (
            <span
              key={i}
              className={cn(
                "relative block aspect-[3/4] w-12 overflow-hidden rounded-[8px] bg-leather ring-2 ring-white md:w-14",
                !active && order.status === "cancelled" && "opacity-60 grayscale-[40%]",
              )}
            >
              {piece.imageUrl && <Image src={piece.imageUrl} alt="" fill sizes="56px" className="object-cover" />}
            </span>
          ))}
          {extra > 0 && (
            <Typography
              variant="caption"
              as="span"
              dir="ltr"
              className="relative grid aspect-[3/4] w-12 place-items-center rounded-[8px] bg-ivory font-medium text-ink-muted ring-2 ring-white md:w-14"
            >
              {t("orders.card.more", { count: formatNumber(extra, locale) })}
            </Typography>
          )}
        </span>
        <span className="flex items-center gap-1.5">
          <Typography variant="price" as="span" color="ink" className={cn("font-medium", order.status === "cancelled" && "text-ink-muted line-through")}>
            {formatPrice(order.total, locale)}
          </Typography>
          <span className="text-ink/35 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
            <ChevronIcon />
          </span>
        </span>
      </div>

      {active && <OrderStepper status={order.status} timeline={order.timeline} size="sm" className="border-t border-ink/[0.07] pt-4" />}

      {note && (
        <Typography
          variant="bodySm"
          as="span"
          className={cn(
            "flex items-center gap-2",
            active ? "text-wine" : "text-ink-muted",
            !active && "border-t border-ink/[0.07] pt-3",
          )}
        >
          {note.icon}
          {note.text}
        </Typography>
      )}
    </Link>
  );
}

// ---------- icons ----------

function Icon({ children, flip }: { children: ReactNode; flip?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", flip && "rtl:-scale-x-100")}
    >
      {children}
    </svg>
  );
}
export const VanIcon = () => (
  <Icon flip>
    <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
    <circle cx="6.5" cy="17" r="1.6" />
    <circle cx="16.5" cy="17" r="1.6" />
  </Icon>
);
export const HomeIcon = () => (
  <Icon>
    <path d="M4 11 12 4.5l8 6.5" />
    <path d="M6 9.5v10h12v-10M10 19.5v-5h4v5" />
  </Icon>
);
export const PhoneIcon = () => (
  <Icon>
    <path d="M6.5 4h3l1.5 4-2 1.25a9 9 0 0 0 5.75 5.75L16 13l4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z" />
  </Icon>
);
export const ChevronIcon = () => (
  <Icon flip>
    <path d="m9.5 6 6 6-6 6" />
  </Icon>
);
