import { useState } from "react";
import { Button, TextArea, Typography, toast, Sheet } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { REVIEW_BODY_MAX, REVIEW_BODY_MIN, validateReview } from "@/lib/catalog/reviews";
import { useSubmitReviewMutation } from "@/store/services/reviews";
import { formatNumber } from "@/components/product/formatPrice";
import StarInput from "./StarInput";

const TITLE_ID = "write-review-title";

/**
 * Write a review. Signed-in customers only (the section sends guests to sign in first), once per
 * product: a sent review can't be edited or deleted. Mount it when it opens and unmount it in
 * `onExited` (after the closing slide), so the form starts empty each time.
 * After sending, a toast just says it was sent (it still waits for the admin, but she isn't told).
 */
export default function WriteReviewDialog({
  productId,
  slug,
  productName,
  open,
  onClose,
  onExited,
}: {
  productId: number;
  slug: string;
  productName: string;
  open: boolean;
  onClose: () => void;
  onExited: () => void;
}) {
  const { t, locale } = useTranslation();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState(false);
  const [submit, { isLoading: saving }] = useSubmitReviewMutation();

  const errors = validateReview({ rating, body });
  const length = body.trim().length;
  const bodyError =
    tried && errors.body
      ? t(errors.body === "tooShort" ? "reviews.form.tooShort" : "reviews.form.tooLong", {
          min: formatNumber(REVIEW_BODY_MIN, locale),
          max: formatNumber(REVIEW_BODY_MAX, locale),
        })
      : undefined;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setTried(true);
    setFailed(false);
    if (errors.rating || errors.body) return;
    try {
      await submit({ slug, productId, rating, body, }).unwrap();
      toast.success({ title: t("reviews.form.sent") });
      onClose();
    } catch {
      setFailed(true);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      onExited={onExited}
      title={t("reviews.form.title")}
      titleId={TITLE_ID}
      footer={
        <Button type="submit" form="write-review-form" shape="field" fullWidth disabled={saving}>
          {saving ? t("reviews.form.sending") : t("reviews.form.send")}
        </Button>
      }
    >
      <form id="write-review-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Typography variant="bodySm" color="muted">
          {t("reviews.form.intro", { name: productName })}
        </Typography>

        <StarInput value={rating} onChange={setRating} error={tried && errors.rating ? t("reviews.form.needRating") : undefined} />

        <TextArea
          label={t("reviews.form.body")}
          placeholder={t("reviews.form.placeholder")}
          rows={6}
          maxLength={REVIEW_BODY_MAX}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          error={bodyError}
          hint={t("reviews.form.hint")}
          counter={`${formatNumber(length, locale)} / ${formatNumber(REVIEW_BODY_MAX, locale)}`}
        />

        {failed && (
          <Typography variant="bodySm" role="alert" className="rounded-field bg-danger/[0.06] px-4 py-3 text-danger">
            {t("reviews.form.failed")}
          </Typography>
        )}
      </form>
    </Sheet>
  );
}
