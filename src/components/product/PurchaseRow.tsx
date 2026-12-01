import { useState } from "react";
import { Button, QuantityStepper, Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { LOW_STOCK } from "@/lib/catalog/products";
import { formatNumber } from "./formatPrice";

/**
 * Quantity + "Add to bag". The quantity stops at the picked size's stock; a sold-out size
 * shows a "Sold out" button that can't be pressed. Under it, one line: "Only 2 left in stock"
 * when stock is low (LOW_STOCK), else "You can order up to 9" once the quantity hits the stock.
 * Shared by the page and (later) Quick view.
 */
export default function PurchaseRow({
  qty,
  max,
  onQty,
  onAdd,
  className,
}: {
  qty: number;
  /** Stock of the picked size. 0 = sold out. */
  max: number;
  onQty: (qty: number) => void;
  /** Return the save's promise: the button shows "Adding…" until it settles. */
  onAdd: () => Promise<unknown> | void;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const [adding, setAdding] = useState(false);
  const soldOut = max <= 0;

  async function add() {
    if (adding) return;
    setAdding(true);
    try {
      await onAdd();
    } finally {
      setAdding(false);
    }
  }
  const low = !soldOut && max <= LOW_STOCK;
  const atMax = !soldOut && max > 1 && qty >= max;
  const hint = low
    ? { text: t("product.buy.left", { count: formatNumber(max, locale) }), color: "wine" as const }
    : atMax
      ? { text: t("product.buy.max", { count: formatNumber(max, locale) }), color: "muted" as const }
      : null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5">
        <QuantityStepper
          value={soldOut ? 1 : qty}
          max={Math.max(1, max)}
          onChange={onQty}
          disabled={soldOut || adding}
          format={(n) => formatNumber(n, locale)}
          labels={{ group: t("product.buy.qty"), decrease: t("product.buy.dec"), increase: t("product.buy.inc") }}
        />
        <Button shape="field" fullWidth disabled={soldOut} loading={adding} onClick={add} startIcon={soldOut ? undefined : <BagIcon />}>
          {soldOut ? t("product.buy.soldOut") : adding ? t("product.buy.adding") : t("product.buy.add")}
        </Button>
      </div>
      {hint && (
        <Typography variant="caption" color={hint.color} aria-live="polite" className="font-medium">
          {hint.text}
        </Typography>
      )}
    </div>
  );
}

function BagIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M5.5 8.5h13l-1 12h-11z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    </svg>
  );
}
