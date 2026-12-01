import { useState } from "react";
import { defaultColor, defaultSize, findVariant, galleryImages } from "@/lib/catalog/products";
import type { ProductDetail } from "@/lib/catalog/types";
import type { PriceInfo } from "./ProductHead";

/**
 * What the shopper picked on a product (color, size, quantity) and what follows from it: the
 * variant, its stock, the price and the photos. Shared by the product page and Quick view.
 *
 * Opens on the first variant in stock (`wantedColor` first if it has one); she can change both.
 * `wantedSize` (a link from the bag) opens on that size when the color comes in it, even sold out,
 * so she sees the piece she added.
 * A new color keeps the size if that color has it in stock, else its first size in stock.
 * A new size or color starts again from 1 piece. `onColor` runs after a color change (the page
 * puts it in the address).
 */
export function useProductPicker(
  product: ProductDetail,
  wantedColor: string | null,
  onColor?: (slug: string) => void,
  wantedSize: string | null = null,
) {
  const [color, setColor] = useState(() => defaultColor(product, wantedColor));
  const [size, setSize] = useState(() =>
    color && wantedSize && findVariant(product, color, wantedSize) ? wantedSize : defaultSize(product, color),
  );
  const [qty, setQty] = useState(1);
  const variant = color && size ? findVariant(product, color, size) : undefined;

  function pickSize(code: string) {
    setSize(code);
    setQty(1);
  }

  function pickColor(slug: string) {
    if (slug === color) return;
    setColor(slug);
    setSize(defaultSize(product, slug, size));
    setQty(1);
    onColor?.(slug);
  }

  return {
    color,
    size,
    qty,
    setQty,
    variant,
    stock: variant?.stock ?? 0,
    price: priceFor(product, color, size),
    images: galleryImages(product, color),
    pickColor,
    pickSize,
  };
}

/**
 * Price to show: the picked size's price when there is one, else the picked color's range.
 * The sale badge only shows when what's picked can be bought (same rule as the product cards).
 */
export function priceFor(product: ProductDetail, color: string | null, size: string | null = null): PriceInfo {
  const variant = color && size ? findVariant(product, color, size) : undefined;
  if (variant) {
    const old = variant.compare_at_price;
    const discount = variant.stock > 0 && old && old > variant.price ? Math.round(((old - variant.price) / old) * 100) : 0;
    return { min: variant.price, max: variant.price, old, discount };
  }
  const variants = product.variants.filter((v) => v.color.slug === color);
  const prices = (variants.length ? variants : product.variants).map((v) => v.price);
  const min = prices.length ? Math.min(...prices) : product.min_price;
  const max = prices.length ? Math.max(...prices) : product.max_price;
  const old = Math.max(0, ...variants.map((v) => v.compare_at_price ?? 0)) || null;
  const inStock = variants.some((v) => v.stock > 0);
  const discount = inStock && old && old > min ? Math.round(((old - min) / old) * 100) : 0;
  return { min, max, old, discount };
}
