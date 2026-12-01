import type { ReactNode } from "react";
import { cn } from "./cn";

// Pick one of a few short options as round chips ("Home | Work | Other"). The picked one is
// filled burgundy. A radio group for screen readers; arrow keys move like native radios.
// 44px tall, wraps on narrow phones.
//
//   <ChipGroup label={t("address.fields.label")} value={label} onChange={setLabel}
//     options={[{ value: "home", label: t("address.labels.home"), icon: <HomeIcon /> }]} />

export type ChipOption<V extends string> = { value: V; label: string; icon?: ReactNode };

export default function ChipGroup<V extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  /** What the group is, for screen readers. */
  label: string;
  options: ChipOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Layout only. */
  className?: string;
}) {
  function move(from: number, delta: number, target: HTMLElement) {
    const next = options[(from + delta + options.length) % options.length];
    onChange(next.value);
    const buttons = target.parentElement?.querySelectorAll<HTMLButtonElement>("[role=radio]");
    buttons?.[(from + delta + options.length) % options.length]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option, i) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => {
              const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(i, e.key === "ArrowDown" || !rtl ? 1 : -1, e.currentTarget);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(i, e.key === "ArrowUp" || !rtl ? -1 : 1, e.currentTarget);
              }
            }}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[15px] transition-colors duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
              checked ? "border-burgundy bg-burgundy text-champagne" : "border-ink/[0.18] bg-white text-ink hover:border-ink/40",
            )}
          >
            {option.icon && <span aria-hidden="true" className="flex">{option.icon}</span>}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
