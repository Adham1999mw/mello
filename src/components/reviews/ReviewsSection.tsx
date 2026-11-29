import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Button, CheckIcon, Typography } from "@/components/ui";
import { authHref } from "@/components/auth/useAuthPage";
import { stripLocale } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { ReviewPage, ReviewStats } from "@/lib/catalog/types";
import { useCustomer } from "@/store/hooks";
import { useGetMyReviewQuery } from "@/store/services/reviews";
import AllReviewsDialog from "./AllReviewsDialog";
import ReviewCard from "./ReviewCard";
import ReviewSummary from "./ReviewSummary";
import WriteReviewDialog from "./WriteReviewDialog";

/** In the link back from sign-in: open the review form as soon as the page loads. */
const WRITE_PARAM = "write-review";

/**
 * Reviews on the product page (id="reviews", the rating under the name links here):
 * the score, "Write a review", the three newest reviews and "See all reviews".
 * The first three come from the server with the page; the rest load when she opens the list.
 *
 * Writing needs an account: a guest goes to sign in and comes back here with the form open.
 */
export default function ReviewsSection({
  productId,
  slug,
  productName,
  stats,
  first,
}: {
  productId: number;
  slug: string;
  productName: string;
  stats: ReviewStats;
  first: ReviewPage;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { status } = useCustomer();
  const signedIn = status === "signedIn";
  const { data: mine, isFetching: mineLoading } = useGetMyReviewQuery(slug, { skip: !signedIn });
  // Which window is mounted, and whether it is open (it stays mounted while it slides closed).
  const [dialog, setDialog] = useState<"write" | "all" | null>(null);
  const [open, setOpen] = useState(false);
  const show = (which: "write" | "all") => {
    setDialog(which);
    // Mount closed, then open on the next frame: MUI's Drawer doesn't slide in when it mounts open.
    requestAnimationFrame(() => setOpen(true));
  };
  const close = () => setOpen(false);
  const unmount = () => setDialog(null);
  const hasReviews = stats.review_count > 0;

  // Back from sign-in with ?write-review=1: open the form once she is known to be signed in,
  // then take the flag out of the address (so a refresh doesn't open it again).
  const wantsToWrite = router.query[WRITE_PARAM] === "1";
  useEffect(() => {
    // Wait for her own review too, so the form opens on it (edit) instead of a blank one.
    if (!wantsToWrite || status === "loading" || (signedIn && mineLoading)) return;
    const params = new URLSearchParams(window.location.search);
    params.delete(WRITE_PARAM);
    const path = window.location.pathname;
    router.replace(params.size ? `${path}?${params}` : path, undefined, { shallow: true, scroll: false }).then(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("reviews")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      // A guest (signed out on the way) just sees the section and can press the button.
      if (signedIn && !mine) show("write");
    });
  }, [wantsToWrite, status, signedIn, mineLoading, mine, router]);

  function write() {
    if (signedIn) {
      if (!mine) show("write");
      return;
    }
    // Come back to this product (and color) with the form open.
    const params = new URLSearchParams(window.location.search);
    params.set(WRITE_PARAM, "1");
    router.push(authHref(locale, { next: `${stripLocale(window.location.pathname)}?${params}` }));
  }

  return (
    <section
      id="reviews"
      // Focusable from the rating link at the top (no outline: it's a whole section).
      tabIndex={-1}
      aria-labelledby="reviews-title"
      className="flex scroll-mt-24 flex-col outline-none gap-4 border-t border-ink/[0.08] px-4 pt-8 pb-10 md:mx-auto md:max-w-[1184px] md:gap-7 md:px-8 md:py-[88px] xl:px-0"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <Typography variant="h1" as="h2" id="reviews-title" color="burgundy">
            {t("reviews.title")}
          </Typography>
          {hasReviews ? (
            <ReviewSummary stats={stats} />
          ) : (
            <Typography variant="bodySm" color="muted">
              {t("reviews.empty")}
            </Typography>
          )}
        </div>
        {/* One review per customer, and it can't be edited: once sent, the button becomes a note. */}
        {mine ? (
          <Typography variant="bodySm" color="muted" className="inline-flex items-center gap-1.5 text-success">
            <CheckIcon />
            {t("reviews.done")}
          </Typography>
        ) : (
          <Button variant="outline" shape="field" fullWidth="mobile" onClick={write} disabled={signedIn && mineLoading}>
            {t("reviews.write")}
          </Button>
        )}
      </div>

      {first.items.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3 md:gap-5">
          {first.items.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}

      {first.total > first.items.length && (
        <Button variant="link" onClick={() => show("all")} className="self-center">
          {t("reviews.seeAll")}
        </Button>
      )}

      {dialog === "write" && (
        <WriteReviewDialog productId={productId} slug={slug} productName={productName} open={open} onClose={close} onExited={unmount} />
      )}
      {dialog === "all" && <AllReviewsDialog slug={slug} stats={stats} open={open} onClose={close} onExited={unmount} />}
    </section>
  );
}
