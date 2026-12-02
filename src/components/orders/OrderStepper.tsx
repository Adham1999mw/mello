import type { ReactNode } from "react";
import { Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { OrderStatus, OrderTimeline } from "@/lib/orders/types";
import { ORDER_STEPS, reachedBeforeCancel, shortDate, stepTime, type OrderStep } from "./status";

// The order's progress as a row of steps: Placed · Confirmed · On its way · Delivered.
//
//   done      burgundy disc with a check, and a burgundy line to the next step
//   current   burgundy disc with the step's icon and a soft halo (aria-current="step")
//   upcoming  white disc with a faint icon, a faint line
//   A cancelled order shows the steps it reached, then a red "Cancelled" step; the rest are dropped.
//
// Mobile first: one row at every width (four steps fit in 320px), the date under each label.
// Logical insets only, so the line runs right to left in Arabic.

type State = "done" | "current" | "upcoming" | "cancelled";
type Item = { key: OrderStep | "cancelled"; state: State; time: string | null };

function items(status: OrderStatus, timeline: OrderTimeline): Item[] {
  if (status === "cancelled") {
    const reached = reachedBeforeCancel(timeline);
    return [
      ...reached.map((step) => ({ key: step, state: "done" as const, time: stepTime(timeline, step) })),
      { key: "cancelled", state: "cancelled", time: timeline.cancelledAt },
    ];
  }
  const index = ORDER_STEPS.indexOf(status);
  return ORDER_STEPS.map((step, i) => ({
    key: step,
    state: i < index ? "done" : i === index ? "current" : "upcoming",
    time: i <= index ? stepTime(timeline, step) : null,
  }));
}

export default function OrderStepper({
  status,
  timeline,
  size = "md",
  className,
}: {
  status: OrderStatus;
  timeline: OrderTimeline;
  /** `sm`: the compact row on the orders list (no dates). */
  size?: "sm" | "md";
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const list = items(status, timeline);
  const small = size === "sm";

  return (
    <ol
      aria-label={t("orders.steps.label")}
      className={cn("grid", className)}
      style={{ gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}
    >
      {list.map((item, i) => {
        const next = list[i + 1];
        const lineDone = next && (next.state === "done" || next.state === "current");
        return (
          <li
            key={item.key}
            aria-current={item.state === "current" ? "step" : undefined}
            className="relative flex flex-col items-center gap-2 px-1.5 text-center"
          >
            {next && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute h-0.5 rounded-full",
                  small ? "top-[11px] start-[calc(50%+16px)] w-[calc(100%-32px)]" : "top-[17px] start-[calc(50%+24px)] w-[calc(100%-48px)]",
                  next.state === "cancelled" ? "bg-danger/30" : lineDone ? "bg-burgundy" : "bg-ink/10",
                )}
              />
            )}
            <Node step={item.key} state={item.state} small={small} />
            {!small && (
              <span className="grid gap-0.5">
                <Typography
                  variant="step"
                  as="span"
                  className={cn(
                    "text-balance",
                    item.state === "upcoming" ? "text-ink-muted" : "font-medium",
                    item.state === "cancelled" && "text-danger",
                  )}
                >
                  {t(`orders.steps.${item.key}`)}
                </Typography>
                <Typography variant="caption" as="span" color="muted" className="min-h-4">
                  {item.time ? shortDate(item.time, locale) : null}
                </Typography>
              </span>
            )}
            {small && <span className="sr-only">{t(`orders.steps.${item.key}`)}</span>}
            <span className="sr-only">
              {item.state === "done" ? t("orders.steps.done") : item.state === "current" ? t("orders.steps.current") : item.state === "upcoming" ? t("orders.steps.upcoming") : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Node({ step, state, small }: { step: OrderStep | "cancelled"; state: State; small: boolean }) {
  const icon = state === "done" || (state === "current" && step === "delivered") ? <CheckIcon /> : state === "cancelled" ? <CrossIcon /> : STEP_ICONS[step as OrderStep];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative z-10 grid shrink-0 place-items-center rounded-full transition-colors",
        small ? "size-6 [&_svg]:size-3.5" : "size-9 [&_svg]:size-[18px]",
        state === "done" && "bg-burgundy text-champagne",
        state === "current" && "bg-burgundy text-champagne shadow-[0_0_0_5px_rgb(62_6_20/0.12)]",
        state === "upcoming" && "border border-ink/15 bg-white text-ink/35",
        state === "cancelled" && "bg-danger text-white shadow-[0_0_0_5px_rgb(155_28_28/0.12)]",
      )}
    >
      {icon}
    </span>
  );
}

// ---------- icons (line icons, like the account menu) ----------

function Icon({ children, strokeWidth = 1.6, flip }: { children: ReactNode; strokeWidth?: number; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={flip ? "rtl:-scale-x-100" : undefined}
    >
      {children}
    </svg>
  );
}
const CheckIcon = () => (
  <Icon strokeWidth={2.2}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);
const CrossIcon = () => (
  <Icon strokeWidth={2.2}>
    <path d="M7 7l10 10M17 7 7 17" />
  </Icon>
);
const STEP_ICONS: Record<OrderStep, ReactNode> = {
  // A receipt: the order is in.
  placed: (
    <Icon>
      <path d="M6.5 3.5h11v17l-2.75-1.75L12 20.5l-2.75-1.75L6.5 20.5z" />
      <path d="M9.5 8h5M9.5 11.5h5" />
    </Icon>
  ),
  // A box: confirmed and being packed.
  confirmed: (
    <Icon>
      <path d="M4 8 12 4l8 4v8l-8 4-8-4z" />
      <path d="m4 8 8 4 8-4M12 12v8" />
    </Icon>
  ),
  // A van: with the courier. Flipped in Arabic so it drives the way the steps run.
  shipped: (
    <Icon flip>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
      <circle cx="6.5" cy="17" r="1.6" />
      <circle cx="16.5" cy="17" r="1.6" />
    </Icon>
  ),
  // A house: at her door.
  delivered: (
    <Icon>
      <path d="M4 11 12 4.5l8 6.5" />
      <path d="M6 9.5v10h12v-10M10 19.5v-5h4v5" />
    </Icon>
  ),
};
