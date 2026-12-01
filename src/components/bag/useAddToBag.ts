import { useCallback } from "react";
import { useRouter } from "next/router";
import { toast } from "@/components/ui";
import { authHref } from "@/components/auth/useAuthPage";
import { formatNumber } from "@/components/product/formatPrice";
import { localePath, stripLocale } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { addGuestItem } from "@/lib/cart/guest";
import { localized } from "@/lib/catalog/products";
import type { ProductVariant } from "@/lib/catalog/types";
import { useCustomer } from "@/store/hooks";
import { cartErrorCode, useAddToCartMutation } from "@/store/services/cart";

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
 *   const added = await addToBag({ variant, qty });   // true when it is in the bag
 *
 * Saves it with POST /api/cart/items/ (by SKU); the header badge updates from the answer.
 *   added           "Added to your bag · White · Size M · Qty 2" + a "View bag" link
 *   capped          the stock left was less: "Only 2 left in this size. Your bag has 2."
 *   signed out      the piece is kept in this browser (src/lib/cart/guest.ts), "Saved. Sign in and
 *                   it's in your bag", then the sign-in page and back here; once she is signed in
 *                   <GuestBagSync /> adds it to her bag on the server
 *   sold out        "This size just sold out."
 */
export function useAddToBag() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [addToCart] = useAddToCartMutation();
  const { status } = useCustomer();

  return useCallback(
    async ({ variant, qty }: AddToBagInput): Promise<boolean> => {
      if (variant.stock <= 0 || qty < 1) return false;
      const amount = Math.min(qty, variant.stock);

      // Signed out: keep it here and sign in (back to this product, same color and size).
      const saveAndSignIn = () => {
        addGuestItem(variant.sku, amount);
        toast.info({ title: t("bag.guest.saved") });
        const query = router.asPath.split("#")[0].split("?")[1];
        router.push(authHref(locale, { next: stripLocale(router.asPath) + (query ? `?${query}` : "") }));
        return false;
      };
      if (status === "signedOut") return saveAndSignIn();

      try {
        const { item } = await addToCart({ sku: variant.sku, qty: amount }).unwrap();
        const n = (value: number) => formatNumber(value, locale);
        const viewBag = { label: t("bag.view"), href: localePath(locale, "/bag") };

        if (item.limited) {
          toast.info({
            title: t("product.buy.addedLimited", { count: n(item.quantity) }),
            action: viewBag,
          });
          return item.added > 0;
        }
        toast.success({
          title: t("product.buy.added"),
          message: t("product.buy.addedDetail", {
            color: localized(variant.color, "name", locale),
            size: localized(variant.size, "name", locale),
            qty: n(item.added),
          }),
          action: viewBag,
        });
        return true;
      } catch (error) {
        const code = cartErrorCode(error);
        // Her session ran out: same as signed out.
        if (code === "not_authenticated") return saveAndSignIn();
        toast.info({ title: t(code === "out_of_stock" ? "bag.error.outOfStock" : "bag.error.generic") });
        return false;
      }
    },
    [addToCart, router, t, locale, status],
  );
}
