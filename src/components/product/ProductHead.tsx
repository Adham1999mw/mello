import type { ReactNode } from "react";
import { DiscountBadge, Typography, cn, typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { ReviewStats } from "@/lib/catalog/types";
import { formatNumber, formatPrice } from "./formatPrice";
import Stars from "./Stars";

export type PriceInfo = {
  /** Lowest price of the picked color (EGP). */
  min: number;
  max: number;
  /** Old price before the sale, or null. */
  old: number | null;
  /** Whole percent off; 0 = no sale badge. */
  discount: number;
};

/**
 * Top of the buy box: category, name, rating, price, sale badge and the tax line.
 * Shared by the product page and (later) Quick view. `nameAs`: the page's <h1>, a <h2> in Quick view.
 */
/**
 * Smooth scroll to the reviews (a plain jump for people who asked for less motion). The section's
 * scroll-margin keeps its title out from under the sticky header. Focus moves there too, so
 * keyboard and screen reader users continue from the reviews.
 */
function scrollToReviews(event: React.MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById("reviews");
  if (!target) return; // let the browser follow the link
  event.preventDefault();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  target.focus({ preventScroll: true });
  history.replaceState(history.state, "", "#reviews");
}

export default function ProductHead({
  name,
  category,
  price,
  stats,
  nameAs = "h1",
  action,
}: {
  name: string;
  category: string | null;
  price: PriceInfo;
  stats: ReviewStats;
  nameAs?: "h1" | "h2";
  /** A small button beside the name (Share on the product page). */
  action?: ReactNode;
}) {
  const { t, locale } = useTranslation();
  const count = stats.review_count;
  const avg = formatNumber(stats.avg_rating, locale, 1);
  const countText =
    count === 1 && locale === "en" ? t("product.head.reviewsOne") : t("product.head.reviews", { count: formatNumber(count, locale) });

  return (
    <div className="flex flex-col gap-2 md:gap-2.5">
      {category && (
        <Typography variant="eyebrow" color="wine">
          {category}
        </Typography>
      )}
      {/* The name, and the action pinned to the end of its first line (it never squeezes the name). */}
      <div className="flex items-start justify-between gap-3">
        <Typography variant="h1" as={nameAs} color="burgundy" className="min-w-0 text-balance">
          {name}
        </Typography>
        {action && <div className="-mt-1 shrink-0 md:mt-0">{action}</div>}
      </div>

      {count > 0 ? (
        // Slides down to the reviews further down the page (section id="reviews").
        <a
          href="#reviews"
          onClick={scrollToReviews}
          aria-label={t("product.head.ratingLabel", { avg, count: formatNumber(count, locale) })}
          className={cn(
            typography("bodySm"),
            "group -my-1.5 inline-flex min-h-11 items-center gap-2 self-start text-ink-muted",
            "rounded-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
          )}
        >
          <Stars value={stats.avg_rating} />
          <span className="text-ink tabular-nums">{avg}</span>
          <span className="underline-offset-4 group-hover:underline">{countText}</span>
        </a>
      ) : (
        <Typography variant="bodySm" color="muted">
          {t("product.head.noReviews")}
        </Typography>
      )}

      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
        <Typography variant="priceDisplay" color="burgundy">
          {price.min === price.max
            ? formatPrice(price.min, locale)
            : t("product.page.fromPrice", { price: formatPrice(price.min, locale) })}
        </Typography>
        {price.old != null && price.old > price.min && (
          <Typography variant="price" as="s" color="muted">
            <span className="sr-only">{t("product.head.oldPrice")} </span>
            {formatPrice(price.old, locale)}
          </Typography>
        )}
        {price.discount >= 1 && <DiscountBadge percent={price.discount} className="self-center" />}
      </div>

      <Typography variant="caption" color="muted">
        {t("product.head.tax")}
      </Typography>
    </div>
  );
}
