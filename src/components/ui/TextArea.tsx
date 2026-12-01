import { useTranslation } from "@/i18n/useTranslation";
import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";
import FieldMessage from "./FieldMessage";
import { cn } from "./cn";

// Needle multi-line field: same look as TextField (label on top, rounded white box, one message
// line under it), for longer text such as a review. `counter` shows on the end of the message row
// ("120 / 2000").
//
//   <TextArea label={t("reviews.form.body")} rows={5} maxLength={2000} counter="120 / 2000"
//     error={error} value={body} onChange={(e) => setBody(e.target.value)} />
//
// Mobile first: 16px text so iOS doesn't zoom; it grows with the column's width.

export type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "prefix"> & {
  label: string;
  /** Shows "Optional" on the label row. */
  optional?: boolean;
  hint?: ReactNode;
  /** Error text. Also sets the error look and aria-invalid. */
  error?: ReactNode;
  /** Small text at the end of the message row, e.g. a character count. */
  counter?: ReactNode;
  ref?: Ref<HTMLTextAreaElement>;
  /** Layout only (margins, grid placement). */
  className?: string;
};

export default function TextArea({ label, optional, hint, error, counter, id, className, disabled, ref, ...props }: TextAreaProps) {
  const { t } = useTranslation();
  const autoId = useId();
  const inputId = id ?? autoId;
  const message = error ?? hint;
  const messageId = message ? `${inputId}-msg` : undefined;
  const invalid = Boolean(error);

  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2", className)}>
      <label htmlFor={inputId} className="flex justify-between gap-2 text-sm font-medium text-ink">
        <span>{label}</span>
        {optional && <span className="font-normal text-ink-muted">{t("auth.fields.optional")}</span>}
      </label>
      <textarea
        ref={ref}
        id={inputId}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={messageId}
        className={cn(
          "min-h-32 w-full min-w-0 resize-y rounded-field border px-4 py-3.5 text-base leading-relaxed text-ink outline-none",
          "transition-[border-color,box-shadow] duration-150 placeholder:text-ink-muted/60",
          disabled
            ? "cursor-not-allowed border-ink/10 bg-ink/[0.04] text-ink/45"
            : invalid
              ? "border-danger bg-danger/[0.03] focus:ring-4 focus:ring-danger/12"
              : "border-ink/[0.18] bg-white hover:border-ink/[0.36] focus:border-burgundy focus:ring-4 focus:ring-burgundy/10",
        )}
        {...props}
      />
      {(message || counter) && (
        <div className="flex items-start justify-between gap-3">
          {message ? (
            <FieldMessage id={messageId} tone={error ? "error" : "hint"}>
              {message}
            </FieldMessage>
          ) : (
            <span />
          )}
          {counter && <span className="shrink-0 pt-px text-xs text-ink-muted tabular-nums">{counter}</span>}
        </div>
      )}
    </div>
  );
}
