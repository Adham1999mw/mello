import { useCallback } from "react";
import { toast } from "@/components/ui";
import { formatNumber } from "@/components/product/formatPrice";
import { useTranslation } from "@/i18n/useTranslation";
import { localized } from "@/lib/catalog/products";
import type { CatalogColor, CatalogSize, ProductImage, ProductVariant } from "@/lib/catalog/types";
import { bagActions } from "@/store/bagSlice";
import { useAppDispatch, useAppStore } from "@/store/hooks";

/**
 * What the bag needs to add one line. A `ProductDetail` and a `ProductVariant` (product page,
 * `findVariant()`) fit as they are; other places (product cards) can build the same shape.
 */
export type AddToBagInput = {
  product: { slug: string; name_ar: string; name_en: string };
  variant: Pick<ProductVariant, "id" | "sku" | "price" | "compare_at_price" | "stock"> & {
    color: CatalogColor;
    size: Pick<CatalogSize, "code" | "name_ar" | "name_en">;
  };
  /** The photo to show in the bag: the first photo of the picked color. */
  image: Pick<ProductImage, "url" | "alt_ar" | "alt_en"> | null | undefined;
  qty: number;
};

/**
 * Add a variant to the bag from anywhere (product page, Quick view, home):
 *
 *   const addToBag = useAddToBag();
 *   addToBag({ product, variant, image: images[0], qty });   // → true if added
 *
 * Checks stock, saves the line in the bag (bagSlice, kept in the browser by BagSync) and shows
 * the "Added to your bag" toast. If the bag already holds all the stock of that size, nothing is
 * added and a toast says so.
 */
export function useAddToBag() {
  const { t, locale } = useTranslation();
  const dispatch = useAppDispatch();
  const store = useAppStore();

  return useCallback(
    ({ product, variant, image, qty }: AddToBagInput): boolean => {
      if (variant.stock <= 0 || qty < 1) return false;

      const inBag = store.getState().bag.lines.find((l) => l.variantId === variant.id)?.qty ?? 0;
      const amount = Math.min(qty, variant.stock - inBag);
      if (amount < 1) {
        toast.info({
          title: t("bag.toast.allInBag"),
          message: t("bag.toast.allInBagDetail", { count: formatNumber(variant.stock, locale) }),
        });
        return false;
      }

      dispatch(
        bagActions.added({
          variantId: variant.id,
          sku: variant.sku,
          qty: amount,
          slug: product.slug,
          name_ar: product.name_ar,
          name_en: product.name_en,
          color: variant.color,
          size: { code: variant.size.code, name_ar: variant.size.name_ar, name_en: variant.size.name_en },
          price: variant.price,
          compare_at_price: variant.compare_at_price,
          stock: variant.stock,
          image: image ? { url: image.url, alt_ar: image.alt_ar, alt_en: image.alt_en } : null,
        }),
      );

      toast.success({
        title: t("product.buy.added"),
        message: t("product.buy.addedDetail", {
          color: localized(variant.color, "name", locale),
          size: localized(variant.size, "name", locale),
          qty: formatNumber(amount, locale),
        }),
      });
      return true;
    },
    [t, locale, dispatch, store],
  );
}
