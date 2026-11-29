import { useCallback } from "react";
import { toast } from "@/components/ui";
import { formatNumber } from "@/components/product/formatPrice";
import { useTranslation } from "@/i18n/useTranslation";
import { localized } from "@/lib/catalog/products";
import type { ProductVariant } from "@/lib/catalog/types";

/**
 * What the bag needs to add one line. A `ProductVariant` (product page, `findVariant()`) fits
 * as is; other places (product cards, the bag page) can build the same shape.
 */
export type AddToBagInput = {
  variant: Pick<ProductVariant, "id" | "sku" | "price" | "stock"> & {
    color: Pick<ProductVariant["color"], "name_ar" | "name_en">;
    size: Pick<ProductVariant["size"], "name_ar" | "name_en">;
  };
  qty: number;
};

/**
 * Add a variant to the bag from anywhere (product page, Quick view, home, bag page):
 *
 *   const addToBag = useAddToBag();
 *   addToBag({ variant, qty });   // → true if added
 *
 * UI only for now: it checks stock and shows the "Added to your bag" toast. Saving the bag
 * (and the "Added to your bag" sheet) will be added here later, so callers don't change.
 */
export function useAddToBag() {
  const { t, locale } = useTranslation();

  return useCallback(
    ({ variant, qty }: AddToBagInput): boolean => {
      if (variant.stock <= 0 || qty < 1) return false;
      const amount = Math.min(qty, variant.stock);

      // TODO(bag): save the line { variantId: variant.id, qty: amount } in the bag.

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
    [t, locale],
  );
}
