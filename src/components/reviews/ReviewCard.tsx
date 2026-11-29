import { CheckIcon, Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { Review } from "@/lib/catalog/types";
import Stars from "@/components/product/Stars";
import { formatNumber } from "@/components/product/formatPrice";
import { initial, shortName, useReviewDate } from "./format";

/**
 * One review: stars and how long ago, her words, then her name and "Verified buyer".
 * `card`: a white card (the three on the product page). `row`: a plain row with a line under
 * it (the list of all reviews).
 */
export default function ReviewCard({ review, look = "card" }: { review: Review; look?: "card" | "row" }) {
  const { t, locale } = useTranslation();
  const name = shortName(review.display_name) ?? t("reviews.anonymous");
  const when = useReviewDate(review.created_at, locale);

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-2.5 md:gap-3",
        look === "card" ? "rounded-field border border-ink/[0.08] bg-white p-4 md:p-6" : "border-b border-ink/[0.08] py-6",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2">
          <Stars value={review.rating} size={15} />
          <span className="sr-only">{t("reviews.starsLabel", { n: formatNumber(review.rating, locale) })}</span>
        </span>
        <Typography variant="caption" color="muted" as="span">
          <time dateTime={review.created_at}>{when}</time>
        </Typography>
      </div>

      {/* dir="auto": an Arabic review on the English page (and the other way) reads the right way. */}
      <Typography variant="body" color="ink" dir="auto" className="text-start leading-[1.65] break-words whitespace-pre-line">
        {review.body}
      </Typography>

      <div className="mt-auto flex items-center gap-2.5 pt-1">
        <span
          aria-hidden="true"
          className="grid size-[34px] shrink-0 place-items-center rounded-full bg-champagne font-display text-base font-medium text-burgundy"
        >
          {initial(name)}
        </span>
        <span className="flex min-w-0 flex-col">
          <Typography variant="bodySm" color="ink" as="span" dir="auto" className="truncate text-start font-medium">
            {name}
          </Typography>
          {review.is_verified && (
            <Typography variant="caption" as="span" className="inline-flex items-center gap-1 text-success">
              <CheckIcon size={13} />
              {t("reviews.verified")}
            </Typography>
          )}
        </span>
      </div>
    </article>
  );
}
