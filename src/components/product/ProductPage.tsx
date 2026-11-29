import { useState } from "react";
import Seo from "@/components/seo/Seo";
import { useTranslation } from "@/i18n/useTranslation";
import { defaultColor, galleryImages, localized } from "@/lib/catalog/products";
import type { ProductDetail, ReviewStats } from "@/lib/catalog/types";
import ProductGallery from "./ProductGallery";
import ProductHead, { type PriceInfo } from "./ProductHead";

/**
 * Product page (/ar/product/layla-maxi-dress/, optional ?color=black). The product comes
 * from the server (getServerSideProps in pages/[locale]/product/[slug].tsx).
 *
 * Built step by step. Now: photos (ProductGallery) and the buy box head (ProductHead).
 * Next: color and size, add to bag, details tabs, reviews.
 */
export default function ProductPage({
  product,
  stats,
  wantedColor,
}: {
  product: ProductDetail;
  stats: ReviewStats;
  wantedColor: string | null;
}) {
  const { locale } = useTranslation();
  // The color picker (next step) will change this.
  const [color] = useState(() => defaultColor(product, wantedColor));

  const name = localized(product, "name", locale);
  const images = galleryImages(product, color);
  const price = priceFor(product, color);
  const category = product.category ? localized(product.category, "name", locale) : null;
  const description = localized(product, "description", locale);

  return (
    <>
      <Seo
        title={name}
        description={description || undefined}
        type="product"
        image={images[0] ? { url: images[0].url, alt: name } : undefined}
      />

      <div className="md:mx-auto md:grid md:max-w-[1184px] md:grid-cols-[minmax(0,1fr)_400px] md:items-start md:gap-[72px] md:px-8 md:pt-6 md:pb-24 xl:px-0">
        <ProductGallery images={images} name={name} priority />

        <div className="px-4 pt-3.5 pb-7 md:sticky md:top-28 md:px-0 md:pt-1.5">
          <ProductHead name={name} category={category} price={price} stats={stats} />
        </div>
      </div>
    </>
  );
}

/**
 * Price of the picked color: lowest and highest size price, the old price and the sale percent.
 * No sale badge when that color is sold out (same rule as the product cards).
 */
export function priceFor(product: ProductDetail, color: string | null): PriceInfo {
  const variants = product.variants.filter((v) => v.color.slug === color);
  const prices = (variants.length ? variants : product.variants).map((v) => v.price);
  const min = prices.length ? Math.min(...prices) : product.min_price;
  const max = prices.length ? Math.max(...prices) : product.max_price;
  const old = Math.max(0, ...variants.map((v) => v.compare_at_price ?? 0)) || null;
  const inStock = variants.some((v) => v.stock > 0);
  const discount = inStock && old && old > min ? Math.round(((old - min) / old) * 100) : 0;
  return { min, max, old, discount };
}
