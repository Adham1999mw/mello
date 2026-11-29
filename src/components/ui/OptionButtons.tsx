import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

// Buttons for picking a product option: a color swatch and a size box.
// Both are toggle buttons (`aria-pressed`), 44px or taller, and stay tappable when sold out,
// so the shopper can still pick a sold-out size and ask to be told when it's back.
//
//   <ColorSwatch hex="#3E0614" label="Burgundy" selected onClick={...} />
//   <SizeOption selected soldOut={false} low onClick={...}>M</SizeOption>

type BaseProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed" | "children"> & {
  selected: boolean;
  /** Crossed out (swatch) or dashed and struck through (size). */
  soldOut?: boolean;
  /** Extra classes for layout only. */
  className?: string;
};

/** A round color swatch. `hex` comes from the colors table; `label` is read by screen readers. */
export function ColorSwatch({
  hex,
  label,
  selected,
  soldOut = false,
  className,
  type = "button",
  ...props
}: BaseProps & { hex: string; label: string }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      aria-label={label}
      title={label}
      className={cn(
        "relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
        // The ring around the picked swatch.
        selected && "before:absolute before:inset-0.5 before:rounded-full before:shadow-[0_0_0_1.5px] before:shadow-burgundy",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="relative size-8 overflow-hidden rounded-full shadow-[inset_0_0_0_1px] shadow-ink/20"
        style={{ backgroundColor: hex }}
      >
        {soldOut && (
          <span className="absolute -inset-y-1 start-1/2 w-[1.5px] -translate-x-1/2 rotate-45 bg-ivory shadow-[0_0_0_0.5px] shadow-ink/20 rtl:translate-x-1/2" />
        )}
      </span>
    </button>
  );
}

/** A size box in the size grid. `low` adds a small dot: only a few left. */
export function SizeOption({
  selected,
  soldOut = false,
  low = false,
  invalid = false,
  className,
  type = "button",
  children,
  ...props
}: BaseProps & {
  low?: boolean;
  /** Red border: "choose your size first". */
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "relative grid min-h-[52px] cursor-pointer place-items-center rounded-field border px-1 text-[15px] font-medium tracking-[0.04em] tabular-nums transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
        soldOut
          ? selected
            ? "border-[1.5px] border-burgundy bg-burgundy/5 text-burgundy"
            : "border-dashed border-ink/20 bg-transparent text-ink/40"
          : selected
            ? "border-burgundy bg-burgundy text-champagne"
            : cn("bg-white text-ink hover:border-burgundy", invalid ? "border-danger" : "border-ink/15"),
        className,
      )}
      {...props}
    >
      <span className={cn(soldOut && "line-through decoration-1")}>{children}</span>
      {low && !soldOut && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -end-1 size-2.5 rounded-full bg-wine shadow-[0_0_0_2px] shadow-ivory"
        />
      )}
    </button>
  );
}
