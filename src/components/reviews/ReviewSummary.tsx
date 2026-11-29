import { Typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { ReviewStats } from "@/lib/catalog/types";
import Stars from "@/components/product/Stars";
import { formatNumber } from "@/components/product/formatPrice";

/**
 * The score: "4.7", five stars and "48 reviews". `showBars` adds how many reviews gave each
 * star (5 to 1), for the list of all reviews.
 */
export default function ReviewSummary({ stats, showBars = false }: { stats: ReviewStats; showBars?: boolean }) {
  const { t, locale } = useTranslation();
  const count = stats.review_count;
  const avg = formatNumber(stats.avg_rating, locale, 1);
  const countText =
    count === 1 && locale === "en" ? t("product.head.reviewsOne") : t("product.head.reviews", { count: formatNumber(count, locale) });

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2.5">
        <span className="sr-only">{t("reviews.scoreLabel", { avg, count: formatNumber(count, locale) })}</span>
        <Typography variant="priceDisplay" color="burgundy" as="span" aria-hidden="true">
          {avg}
        </Typography>
        <Stars value={stats.avg_rating} size={15} />
        <Typography variant="caption" color="muted" as="span" className="tabular-nums" aria-hidden="true">
          {countText}
        </Typography>
      </p>

      {showBars && (
        <ul className="flex flex-col gap-[7px]" aria-label={t("reviews.breakdown")}>
          {stats.counts.map((n, i) => {
            const stars = 5 - i;
            const share = count ? (n / count) * 100 : 0;
            return (
              <li key={stars} className="grid grid-cols-[34px_minmax(0,1fr)_32px] items-center gap-2.5">
                <Typography variant="caption" color="muted" as="span" className="inline-flex items-center gap-1 tabular-nums" aria-hidden="true">
                  {formatNumber(stars, locale)}
                  <svg viewBox="0 0 24 24" width="11" height="11" className="text-wine">
                    <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.5 6.6-.8z" fill="currentColor" />
                  </svg>
                </Typography>
                <span className="h-1 overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden="true">
                  <span className="block h-full rounded-full bg-wine" style={{ width: `${share}%` }} />
                </span>
                <Typography variant="caption" color="muted" as="span" className="text-end tabular-nums" aria-hidden="true">
                  {formatNumber(n, locale)}
                </Typography>
                <span className="sr-only">{t("reviews.barLabel", { stars: formatNumber(stars, locale), count: formatNumber(n, locale) })}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
