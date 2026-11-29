import { useId, useState } from "react";
import { FieldMessage, Typography, cn } from "@/components/ui";
import { useTranslation, type MessageKey } from "@/i18n/useTranslation";

const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.5 6.6-.8z";
const WORDS: MessageKey[] = ["reviews.form.rate1", "reviews.form.rate2", "reviews.form.rate3", "reviews.form.rate4", "reviews.form.rate5"];

/**
 * Pick 1 to 5 stars. Built on radio buttons, so arrow keys and screen readers work as usual;
 * each star is a 44px tap target. The word for the rating ("Loved it") shows next to them.
 */
export default function StarInput({
  value,
  onChange,
  error,
}: {
  value: number;
  onChange: (value: number) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const name = useId();
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${name}-msg` : undefined}>
      <Typography variant="bodySm" as="legend" color="ink" className="mb-2 font-medium">
        {t("reviews.form.rating")}
      </Typography>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="-ms-2.5 flex" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              onMouseEnter={() => setHover(n)}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-burgundy"
            >
              <input
                type="radio"
                name={name}
                value={n}
                checked={value === n}
                onChange={() => onChange(n)}
                className="sr-only"
                aria-label={t(WORDS[n - 1])}
              />
              <svg
                viewBox="0 0 24 24"
                width="30"
                height="30"
                aria-hidden="true"
                className={cn("transition-colors duration-150", n <= shown ? "text-wine" : error ? "text-danger/40" : "text-ink/20")}
              >
                <path d={STAR} fill="currentColor" />
              </svg>
            </label>
          ))}
        </div>
        <Typography variant="bodySm" color={shown ? "ink" : "muted"} as="span" aria-hidden="true">
          {shown ? t(WORDS[shown - 1]) : t("reviews.form.tapStars")}
        </Typography>
      </div>
      {error && (
        <FieldMessage id={`${name}-msg`} tone="error">
          {error}
        </FieldMessage>
      )}
    </fieldset>
  );
}
