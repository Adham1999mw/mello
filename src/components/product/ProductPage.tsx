import { useRouter } from "next/router";
import Seo from "@/components/seo/Seo";
import { useAddToBag } from "@/components/bag/useAddToBag";
import { useTranslation } from "@/i18n/useTranslation";
import { localized } from "@/lib/catalog/products";
import type { ProductDetail, ReviewPage, ReviewStats, StoreSettings } from "@/lib/catalog/types";
import { richTextToPlain } from "@/lib/richText";
import { productJsonLd } from "@/lib/seo/jsonLd";
import { metaDescription } from "@/lib/seo/site";
import { formatPrice } from "./formatPrice";
import { DiscountBadge } from "@/components/ui";
import ReviewsSection from "@/components/reviews/ReviewsSection";
import Breadcrumbs from "./Breadcrumbs";
import ProductDetails from "./ProductDetails";
import ProductGallery from "./ProductGallery";
import ProductHead from "./ProductHead";
import ProductOptions from "./ProductOptions";
import PurchaseRow from "./PurchaseRow";
import ServiceStrip from "./ServiceStrip";
import ShareButton from "./ShareButton";
import { useProductPicker } from "./useProductPicker";

/**
 * Product page (/product/layla-maxi-dress/ or /ar/product/layla-maxi-dress/, optional ?color=black). The product comes
 * from the server (getServerSideProps in pages/product/[slug].tsx).
 *
 * Built step by step. Now: photos, the buy box head, color and size, quantity + Add to bag
 * (saved to her bag, see useAddToBag), the service strip, the details rows, reviews.
 */
export default function ProductPage({
  product,
  stats,
  reviews,
  settings,
  wantedColor,
  wantedSize = null,
}: {
  product: ProductDetail;
  stats: ReviewStats;
  reviews: ReviewPage;
  settings: StoreSettings | null;
  wantedColor: string | null;
  /** ?size= from a bag link: opens on that size. */
  wantedSize?: string | null;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  // The link opens on the picked color (shared links, back button). Shallow: no new server request.
  const { color, size, qty, setQty, variant, stock, price, images, pickColor, pickSize } = useProductPicker(
    product,
    wantedColor,
    (slug) => {
      const path = router.asPath.split(/[?#]/)[0]; // keeps the trailing slash
      router.replace(`${path}?color=${encodeURIComponent(slug)}`, undefined, { shallow: true, scroll: false });
    },
    wantedSize,
  );

  const name = localized(product, "name", locale);
  const category = product.category ? localized(product.category, "name", locale) : null;
  // Meta description: the editor's HTML as plain text (full text for the structured data, cut
  // to ~160 characters for the tags). Without one, a short line from the name, category and price.
  const description = richTextToPlain(localized(product, "description", locale)).slice(0, 300);
  const seoPrice = variant?.price ?? price.min;
  const seoInStock = variant ? variant.stock > 0 : product.in_stock;
  const seoDescription = metaDescription(
    description ||
      t("seo.productFallback", {
        name,
        category: category ? t("seo.productCategory", { category }) : "",
        price: formatPrice(price.min, locale),
      }),
  );
  // Share photos: the picked color's, up to 4 (the first is the preview most apps show).
  const shareImages = images.slice(0, 4).map((img, i) => ({
    url: img.url,
    alt: localized(img, "alt", locale) || (i === 0 ? name : `${name} (${i + 1})`),
  }));

  const addToBag = useAddToBag();
  function handleAdd() {
    if (variant) return addToBag({ variant, qty });
  }

  return (
    <>
      <Seo
        title={name}
        description={seoDescription}
        type="product"
        image={shareImages[0]}
        moreImages={shareImages.slice(1)}
        product={{
          price: seoPrice,
          compareAtPrice: variant?.compare_at_price ?? price.old,
          inStock: seoInStock,
          itemId: product.slug,
          category,
          priceLabel: formatPrice(seoPrice, locale),
          availabilityLabel: t(seoInStock ? "seo.inStock" : "seo.soldOut"),
          priceHeading: t("seo.price"),
          availabilityHeading: t("seo.availability"),
        }}
        path={`/product/${product.slug}`}
        jsonLd={productJsonLd({ locale, product, stats, reviews: reviews.items, settings, description, homeName: t("nav.home") })}
      />

      <Breadcrumbs category={category} name={name} className="mx-auto max-w-[1184px] px-8 pt-[22px] pb-[18px] xl:px-0" />

      <div className="md:mx-auto md:grid md:max-w-[1184px] md:grid-cols-[minmax(0,1fr)_400px] md:items-start md:gap-[72px] md:px-8 md:pb-24 xl:px-0">
        {/* `key`: another color's photos start from the first one. */}
        <ProductGallery key={color ?? "all"} images={images} name={name} priority>
          {price.discount >= 1 && <DiscountBadge percent={price.discount} className="absolute start-4 top-4 z-10" />}
        </ProductGallery>

        <div className="flex flex-col gap-4 px-4 pt-3 pb-5 md:sticky md:top-28 md:gap-[26px] md:px-0 md:pt-1.5 md:pb-7">
          <ProductHead
            name={name}
            category={category}
            price={price}
            stats={stats}
            action={<ShareButton slug={product.slug} name={name} color={color} />}
          />
          <hr className="border-ink/10" />
          <ProductOptions product={product} color={color} size={size} onColor={pickColor} onSize={pickSize} />
          {/* From md: in the buy box. On phones it sits in the bar at the bottom (below). */}
          <PurchaseRow qty={qty} max={stock} onQty={setQty} onAdd={handleAdd} className="hidden md:flex" />
          {settings && <ServiceStrip settings={settings} />}
          <ProductDetails product={product} settings={settings} />
        </div>
      </div>

      <ReviewsSection productId={product.id} slug={product.slug} productName={name} stats={stats} first={reviews} />

      {/* Phones: Add to bag stays at the bottom of the screen, in thumb reach (the tab bar is
          hidden on this page, see BottomNav). The spacer keeps the footer from going under it. */}
      <div aria-hidden="true" className="h-32 md:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-burgundy/10 bg-ivory/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_26px_rgb(62_6_20/0.10)] backdrop-blur-md md:hidden">
        <PurchaseRow qty={qty} max={stock} onQty={setQty} onAdd={handleAdd} />
      </div>
    </>
  );
}
