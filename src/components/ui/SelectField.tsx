import { useId, type ReactNode, type Ref, type SelectHTMLAttributes } from "react";
import { useTranslation } from "@/i18n/useTranslation";
import FieldMessage from "./FieldMessage";
import { cn } from "./cn";

// A dropdown that looks like TextField: label on top, the 54px rounded box with a chevron at the
// end, one message line under it. It is a native <select>, so phones open their own picker
// (easy with a thumb, fine with long lists like the 27 governorates).
//
//   <SelectField label={t("address.fields.governorate")} placeholder={t("address.fields.choose")}
//     options={[{ value: "cairo", label: "Cairo" }]} error={...} {...field} />

export type SelectOption = { value: string; label: string };

export type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  label: string;
  options: SelectOption[];
  /** Shown (and not choosable) while nothing is picked. */
  placeholder?: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  ref?: Ref<HTMLSelectElement>;
  /** Layout only. */
  className?: string;
};

export default function SelectField({
  label,
  options,
  placeholder,
  optional,
  hint,
  error,
  id,
  className,
  value,
  ref,
  ...selectProps
}: SelectFieldProps) {
  const { t } = useTranslation();
  const autoId = useId();
  const selectId = id ?? autoId;
  const message = error ?? hint;
  const messageId = message ? `${selectId}-msg` : undefined;
  const empty = value === "" || value == null;

  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2", className)}>
      <label htmlFor={selectId} className="flex justify-between gap-2 text-sm font-medium text-ink">
        <span>{label}</span>
        {optional && <span className="font-normal text-ink-muted">{t("auth.fields.optional")}</span>}
      </label>
      <div
        className={cn(
          "relative flex min-h-[54px] min-w-0 items-stretch rounded-field border transition-[border-color,box-shadow,background-color] duration-150",
          error
            ? "border-danger bg-danger/[0.03] focus-within:ring-4 focus-within:ring-danger/12"
            : "border-ink/[0.18] bg-white hover:border-ink/[0.36] focus-within:border-burgundy focus-within:ring-4 focus-within:ring-burgundy/10",
        )}
      >
        <select
          ref={ref}
          id={selectId}
          value={value ?? ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={cn(
            "w-full min-w-0 flex-1 cursor-pointer appearance-none rounded-[inherit] bg-transparent ps-4 pe-11 text-base outline-none",
            empty ? "text-ink-muted/60" : "text-ink",
          )}
          {...selectProps}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value} className="text-ink">
              {option.label}
            </option>
          ))}
        </select>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
          className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-ink-muted"
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {message && (
        <FieldMessage id={messageId} tone={error ? "error" : "hint"}>
          {message}
        </FieldMessage>
      )}
    </div>
  );
}
