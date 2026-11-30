import { cn } from "./cn";
import IconButton from "./IconButton";

// − 1 + : a quantity picker as tall as a form field (LAYOUT.fieldHeight), white with a thin border.
// The − and + buttons are 44×44 and turn off at `min` / `max`. Labels are passed in translated.
// `size="sm"`: 44px tall, for a quantity inside a list row (the bag), where 54px is too heavy.
//
//   <QuantityStepper value={qty} max={stock} onChange={setQty}
//     labels={{ group: t("product.buy.qty"), decrease: t("product.buy.dec"), increase: t("product.buy.inc") }} />

type Props = {
  value: number;
  /** Default 1. */
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** `md` (default): as tall as a form field (54px). `sm`: 44px, for list rows (the bag). */
  size?: "md" | "sm";
  labels: { group: string; decrease: string; increase: string };
  /** Shows the number in the shopper's digits (e.g. Arabic ٣). */
  format?: (value: number) => string;
  /** Extra classes for layout only. */
  className?: string;
};

export default function QuantityStepper({ value, min = 1, max, onChange, disabled = false, size = "md", labels, format = String, className }: Props) {
  return (
    <div
      role="group"
      aria-label={labels.group}
      className={cn(
        "inline-grid grid-cols-[44px_minmax(32px,auto)_44px] items-center border border-ink/20 bg-white",
        "rounded-field", size === "sm" ? "h-11" : "h-[54px]",
        disabled && "opacity-50",
        className,
      )}
    >
      <IconButton
        label={labels.decrease}
        tone="burgundy"
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="h-full w-11 rounded-field"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M5 12h14" strokeLinecap="round" />
        </svg>
      </IconButton>
      <output aria-live="polite" className="text-center text-base font-medium tabular-nums">
        {format(value)}
      </output>
      <IconButton
        label={labels.increase}
        tone="burgundy"
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="h-full w-11 rounded-field"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
      </IconButton>
    </div>
  );
}
