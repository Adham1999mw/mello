import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { CheckIcon } from "./FieldMessage";
import { cn } from "./cn";

// A checkbox with its label: a 24px rounded box (burgundy with a check when on) and the text
// beside it. The whole row is the tap target (at least 44px tall). A real <input type="checkbox">
// underneath, so keyboards, screen readers and react-hook-form's register() just work.
//
//   <Checkbox label={t("address.fields.default")} {...register("makeDefault")} />

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & {
  label: ReactNode;
  ref?: Ref<HTMLInputElement>;
  /** Layout only. */
  className?: string;
};

export default function Checkbox({ label, id, className, ref, ...inputProps }: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label htmlFor={inputId} className={cn("flex min-h-11 cursor-pointer items-center gap-3 text-base text-ink", className)}>
      <span className="relative grid size-6 shrink-0 place-items-center">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            "peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[7px] border border-ink/30 bg-white transition-colors",
            "checked:border-burgundy checked:bg-burgundy",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
          )}
          {...inputProps}
        />
        <span className="pointer-events-none relative text-champagne opacity-0 peer-checked:opacity-100">
          <CheckIcon size={15} />
        </span>
      </span>
      <span>{label}</span>
    </label>
  );
}
