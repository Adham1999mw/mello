import { useId } from "react";
import { cn } from "./cn";

// Needle on/off toggle: the text at the start, the track at the end, the whole row (44px tall)
// is the tap target. Burgundy when on. The knob slides the other way in Arabic.
//
//   <Switch label={t("address.page.defaultToggle")} checked={isDefault} onChange={setDefault} />

export type SwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Busy (saving): can't be pressed, shown dimmed a little. */
  busy?: boolean;
  /** Layout only. */
  className?: string;
};

export default function Switch({ label, checked, onChange, disabled, busy, className }: SwitchProps) {
  const labelId = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
      className={cn(
        "group flex min-h-11 cursor-pointer items-center justify-between gap-3 text-start outline-none disabled:cursor-not-allowed",
        className,
      )}
    >
      <span id={labelId} className={cn("text-sm font-medium", checked ? "text-burgundy" : "text-ink")}>
        {label}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-[3px] transition-colors duration-200",
          "group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-burgundy",
          checked ? "bg-burgundy" : "bg-ink/20",
          (disabled || busy) && "opacity-60",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none",
            checked && "translate-x-[18px] rtl:-translate-x-[18px]",
          )}
        />
      </span>
    </button>
  );
}
