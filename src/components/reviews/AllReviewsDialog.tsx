import { useState } from "react";
import { Button, Typography, Sheet } from "@/components/ui";
import { useTranslation, type MessageKey } from "@/i18n/useTranslation";
import type { ReviewSort, ReviewStats } from "@/lib/catalog/types";
import { useListReviewsQuery } from "@/store/services/reviews";
import { formatNumber } from "@/components/product/formatPrice";
import ReviewCard from "./ReviewCard";
import ReviewSummary from "./ReviewSummary";

const PAGE_SIZE = 10;
const TITLE_ID = "all-reviews-title";
const SORTS: { value: ReviewSort; label: MessageKey }[] = [
  { value: "newest", label: "reviews.sort.newest" },
  { value: "highest", label: "reviews.sort.highest" },
  { value: "lowest", label: "reviews.sort.lowest" },
];

/**
 * Every approved review: the score and how many gave each star, a sort menu, then 10 reviews
 * at a time with "Show more". Mount it when it opens and unmount it in `onExited`.
 */
export default function AllReviewsDialog({
  slug,
  stats,
  open,
  onClose,
  onExited,
}: {
  slug: string;
  stats: ReviewStats;
  open: boolean;
  onClose: () => void;
  onExited: () => void;
}) {
  const { t, locale } = useTranslation();
  const [sort, setSort] = useState<ReviewSort>("newest");
  const [pages, setPages] = useState(1);
  // The last page decides whether there is more and how many are shown.
  const last = useListReviewsQuery({ slug, sort, page: pages, pageSize: PAGE_SIZE });
  const total = last.data?.total ?? stats.review_count;
  const shown = Math.min(total, pages * PAGE_SIZE);

  function changeSort(value: ReviewSort) {
    setSort(value);
    setPages(1);
  }

  return (
    <Sheet open={open} onClose={onClose} onExited={onExited} title={t("reviews.allTitle")} titleId={TITLE_ID}>
      <div className="flex flex-col gap-6">
        <ReviewSummary stats={stats} showBars />

        <div className="flex items-center justify-between gap-3 border-b border-ink/[0.12] pb-3">
          <Typography variant="bodySm" color="muted" as="span" className="tabular-nums" aria-live="polite">
            {t("reviews.showing", { shown: formatNumber(shown, locale), total: formatNumber(total, locale) })}
          </Typography>
          <label className="relative inline-flex items-center">
            <span className="sr-only">{t("reviews.sort.label")}</span>
            <select
              value={sort}
              onChange={(e) => changeSort(e.target.value as ReviewSort)}
              className="min-h-11 cursor-pointer appearance-none rounded-full border border-ink/[0.16] bg-white ps-4 pe-9 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy md:text-sm"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {t(s.label)}
                </option>
              ))}
            </select>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="pointer-events-none absolute end-3.5 text-ink-muted">
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </label>
        </div>

        <div className="-mt-6 flex flex-col">
          {Array.from({ length: pages }, (_, i) => (
            <ReviewPageRows key={`${sort}-${i}`} slug={slug} sort={sort} page={i + 1} />
          ))}
        </div>

        {last.isError && (
          <Typography variant="bodySm" role="alert" className="text-danger">
            {t("reviews.loadFailed")}
          </Typography>
        )}

        {shown < total && (
          <Button variant="outline" shape="field" fullWidth="mobile" onClick={() => setPages((p) => p + 1)} disabled={last.isFetching} className="self-center">
            {last.isFetching ? t("reviews.loading") : t("reviews.showMore")}
          </Button>
        )}
      </div>
    </Sheet>
  );
}

/** One page of the list. Pages already loaded stay cached, so "Show more" only fetches the new one. */
function ReviewPageRows({ slug, sort, page }: { slug: string; sort: ReviewSort; page: number }) {
  const { t } = useTranslation();
  const { data, isLoading } = useListReviewsQuery({ slug, sort, page, pageSize: PAGE_SIZE });
  if (isLoading) {
    return (
      <Typography variant="bodySm" color="muted" className="py-6">
        {t("reviews.loading")}
      </Typography>
    );
  }
  return (
    <>
      {data?.items.map((review) => (
        <ReviewCard key={review.id} review={review} look="row" />
      ))}
    </>
  );
}
