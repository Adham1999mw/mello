import { Button, DiscountBadge, Sheet, Typography } from "@/components/ui";
import { useAddToBag } from "@/components/bag/useAddToBag";
import ProductGallery from "@/components/product/ProductGallery";
import ProductHead from "@/components/product/ProductHead";
import ProductOptions from "@/components/product/ProductOptions";
import PurchaseRow from "@/components/product/PurchaseRow";
import { useProductPicker } from "@/components/product/useProductPicker";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { localized, productPath } from "@/lib/catalog/products";
import type { ProductDetail, ReviewStats } from "@/lib/catalog/types";
import { useGetProductQuery } from "@/store/services/products";
import { useGetReviewStatsQuery } from "@/store/services/reviews";

const TITLE_ID = "quick-view-title";
const NO_STATS: ReviewStats = { review_count: 0, avg_rating: 0, counts: [0, 0, 0, 0, 0], verified_count: 0 };

/**
 * Quick view: the product's photos, name, price, color, size, quantity and Add to bag, without
 * leaving the page. Phones: a tall bottom sheet with Add to bag pinned at the bottom.
 * From md: a wide window, photos on one side, the rest on the other.
 * Built from the same blocks as the product page. Open it with useQuickView().open(slug).
 */
export default function QuickView({
  slug,
  color,
  open,
  onClose,
  onExited,
}: {
  slug: string;
  /** Opens on this color (e.g. the one picked on the card). */
  color: string | null;
  open: boolean;
  onClose: () => void;
  onExited: () => void;
}) {
  const { t } = useTranslation();
  const { data: product, isLoading, isError } = useGetProductQuery(slug);
  const { data: stats } = useGetReviewStatsQuery(slug);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      onExited={onExited}
      title={t("quickView.title")}
      titleId={TITLE_ID}
      titleStyle="eyebrow"
      size="lg"
      bodyClassName="min-h-0 flex-1 overflow-y-auto overscroll-contain md:overflow-hidden"
    >
      {isLoading ? (
        <QuickViewSkeleton />
      ) : !product || isError ? (
        <Typography variant="body" color="muted" className="px-5 py-10 text-center md:px-8">
          {t("quickView.missing")}
        </Typography>
      ) : (
        <QuickViewBody product={product} stats={stats ?? NO_STATS} wantedColor={color} onDone={onClose} />
      )}
    </Sheet>
  );
}

function QuickViewBody({
  product,
  stats,
  wantedColor,
  onDone,
}: {
  product: ProductDetail;
  stats: ReviewStats;
  wantedColor: string | null;
  onDone: () => void;
}) {
  const { t, locale } = useTranslation();
  const { color, size, qty, setQty, variant, stock, price, images, pickColor, pickSize } = useProductPicker(product, wantedColor);
  const name = localized(product, "name", locale);
  const category = product.category ? localized(product.category, "name", locale) : null;
  const addToBag = useAddToBag();
  // Added: close so she's back where she was (the toast says it's in the bag).
  function handleAdd() {
    if (variant) return addToBag({ variant, qty }).then((added) => added && onDone());
  }
  const fullHref = localePath(locale, productPath(product.slug, color ?? undefined));

  return (
    <div className="flex flex-col md:grid md:h-full md:grid-cols-[340px_minmax(0,1fr)]">
      {/* Photos: full width on phones; their own scrolling column from md. */}
      <div className="md:min-h-0 md:overflow-y-auto md:ps-8 md:pe-2 md:pb-6">
        <ProductGallery key={color ?? "all"} images={images} name={name} layout="compact">
          {price.discount >= 1 && <DiscountBadge percent={price.discount} className="absolute start-4 top-4 z-10" />}
        </ProductGallery>
      </div>

      <div className="flex flex-col gap-4 px-5 pt-4 pb-6 md:min-h-0 md:gap-5 md:overflow-y-auto md:px-8 md:pt-1 md:pb-7">
        <ProductHead name={name} category={category} price={price} stats={stats} nameAs="h2" />
        <hr className="border-ink/10" />
        <ProductOptions product={product} color={color} size={size} onColor={pickColor} onSize={pickSize} />
        {/* From md: here. Phones: pinned at the bottom of the sheet (below). */}
        <PurchaseRow qty={qty} max={stock} onQty={setQty} onAdd={handleAdd} className="hidden md:flex" />
        <Button href={fullHref} variant="link" className="self-center">
          {t("quickView.full")}
        </Button>
      </div>

      {/* Phones: Add to bag in thumb reach, at the bottom of the sheet. */}
      <div className="sticky bottom-0 z-10 border-t border-ink/10 bg-ivory px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
        <PurchaseRow qty={qty} max={stock} onQty={setQty} onAdd={handleAdd} />
      </div>
    </div>
  );
}

function QuickViewSkeleton() {
  return (
    <div aria-busy="true" className="flex animate-pulse flex-col gap-4 md:grid md:h-full md:grid-cols-[340px_minmax(0,1fr)] md:gap-0">
      <div className="aspect-[4/5] bg-leather md:ms-8 md:aspect-[2/3] md:rounded-brand" />
      <div className="flex flex-col gap-3 px-5 md:px-8">
        <div className="h-3 w-20 rounded bg-leather" />
        <div className="h-8 w-3/4 rounded bg-leather" />
        <div className="h-7 w-28 rounded bg-leather" />
        <div className="mt-4 h-12 w-full rounded-field bg-leather" />
        <div className="h-12 w-full rounded-field bg-leather" />
      </div>
    </div>
  );
}
