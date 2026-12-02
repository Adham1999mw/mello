import { Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { OrderStatus } from "@/lib/orders/types";

// The order's status as a small pill with a dot: "● On its way".
// One color per status, the same on the list and the order page:
//   placed     neutral (waiting for our call)
//   confirmed  wine tint (we're packing it)
//   shipped    burgundy, the strongest: it's coming to her now
//   delivered  green
//   cancelled  red
const TONES: Record<OrderStatus, string> = {
  placed: "bg-ink/[0.06] text-ink",
  confirmed: "bg-wine/10 text-wine",
  shipped: "bg-burgundy text-champagne",
  delivered: "bg-success/10 text-success",
  cancelled: "bg-danger/10 text-danger",
};

export default function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const { t } = useTranslation();
  return (
    <Typography
      variant="note"
      as="span"
      className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 whitespace-nowrap", TONES[status], className)}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full bg-current", status === "shipped" && "motion-safe:animate-pulse")} />
      {t(`orders.status.${status}`)}
    </Typography>
  );
}
