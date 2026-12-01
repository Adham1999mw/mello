import type { GetServerSideProps } from "next";
import NotFoundView from "@/components/errors/NotFoundView";
import ProductPage from "@/components/product/ProductPage";
import Seo from "@/components/seo/Seo";
import { translate } from "@/i18n/useTranslation";
import { toLocale, type Locale } from "@/i18n/config";
import { getProductBySlug } from "@/lib/catalog/products";
import { getReviewStats, listReviews } from "@/lib/catalog/reviews";
import { getStoreSettings } from "@/lib/catalog/settings";
import type { ProductDetail, ReviewPage, ReviewStats, StoreSettings } from "@/lib/catalog/types";
import { sanitizeRichText } from "@/lib/richText/sanitize";
import { createAnonClient } from "@/lib/supabase/anon";

// /product/layla-maxi-dress/ (English) and /ar/product/layla-maxi-dress/ (optional ?color=black&size=M).
//
// The product is loaded on the server for every request, so the HTML already has the name,
// photos and price (good for Google and link previews), and a new product works right away.
// A slug that doesn't exist (or a hidden product) gets a real 404 status with the "not found"
// message in the page's language (not the general 404 page, which can't know the language).
//
// Cost: Vercel's CDN keeps the page for 60 seconds (s-maxage), then serves the old copy while
// it refreshes in the background (stale-while-revalidate). So a busy product page calls
// Supabase about once a minute, not on every visit. Price and stock can be up to a minute old;
// the bag checks stock again before checkout.
type Params = { slug: string };
type FoundProps = {
  locale: Locale;
  notFound?: false;
  product: ProductDetail;
  stats: ReviewStats;
  /** The three newest approved reviews (the rest load in the browser). */
  reviews: ReviewPage;
  /** Delivery & returns (null if it couldn't load: the page still works without it). */
  settings: StoreSettings | null;
  color: string | null;
  /** ?size= (links from the bag). Used only with `color`. */
  size: string | null;
};
type MissingProps = { locale: Locale; notFound: true };
type Props = FoundProps | MissingProps;

export const getServerSideProps: GetServerSideProps<Props, Params> = async ({ params, query, res, locale: routeLocale }) => {
  const { slug } = params!;
  const locale = toLocale(routeLocale);

  // All requests at once. Stats only count approved reviews.
  // Only the product itself is required. Reviews and delivery info are extras: if one fails
  // (e.g. a Supabase migration not run on the live database yet), the page still opens without
  // it, and the reason is written to the server log (Vercel → Logs) instead of a 500.
  const supabase = createAnonClient();
  const emptyReviews: ReviewPage = { items: [], total: 0, page: 1, pageSize: 3, pageCount: 1 };
  const emptyStats: ReviewStats = { review_count: 0, avg_rating: 0, counts: [0, 0, 0, 0, 0], verified_count: 0 };
  const warn = (what: string) => (error: unknown) => {
    console.error(`[product/${slug}] ${what} failed, showing the page without it:`, error);
  };
  const [product, stats, reviews, settings] = await Promise.all([
    getProductBySlug(slug, supabase).catch((error: unknown) => {
      console.error(`[product/${slug}] loading the product failed:`, error);
      throw error;
    }),
    getReviewStats(slug, supabase).catch((e) => (warn("review stats")(e), emptyStats)),
    listReviews({ slug, sort: "newest", page: 1 }, supabase).catch((e) => (warn("reviews")(e), emptyReviews)),
    getStoreSettings(supabase).catch((e) => (warn("store settings")(e), null)),
  ]);
  if (!product) {
    res.statusCode = 404;
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
    return { props: { locale, notFound: true } };
  }

  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
  const color = typeof query.color === "string" ? query.color : null;
  const size = color && typeof query.size === "string" ? query.size : null;
  return {
    props: {
      locale,
      product: withSafeHtml(product),
      stats,
      reviews,
      settings: settings && {
        ...settings,
        delivery_ar: sanitizeRichText(settings.delivery_ar) ?? "",
        delivery_en: sanitizeRichText(settings.delivery_en) ?? "",
      },
      color,
      size,
    },
  };
};

/**
 * The text-editor fields are HTML shown with dangerouslySetInnerHTML (ProductDetails), so they
 * are cleaned here, on the server, before they reach the page. Nothing else in the product is HTML.
 */
function withSafeHtml(product: ProductDetail): ProductDetail {
  return {
    ...product,
    description_ar: sanitizeRichText(product.description_ar),
    description_en: sanitizeRichText(product.description_en),
    specs: {
      ...product.specs,
      care_ar: sanitizeRichText(product.specs.care_ar),
      care_en: sanitizeRichText(product.specs.care_en),
      delivery_note_ar: sanitizeRichText(product.specs.delivery_note_ar),
      delivery_note_en: sanitizeRichText(product.specs.delivery_note_en),
    },
  };
}

export default function ProductRoute(props: Props) {
  if (props.notFound) {
    return (
      <>
        <Seo title={translate(props.locale, "notFound.seoTitle")} noindex />
        <div className="py-16 md:py-24">
          <NotFoundView locale={props.locale} kind="product" />
        </div>
      </>
    );
  }
  const { product, stats, reviews, settings, color, size } = props;
  // `key`: opening another product (or color / size link) starts the page fresh.
  return (
    <ProductPage
      key={`${product.slug}-${color ?? ""}-${size ?? ""}`}
      product={product}
      stats={stats}
      reviews={reviews}
      settings={settings}
      wantedColor={color}
      wantedSize={size}
    />
  );
}
