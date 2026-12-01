import { useEffect } from "react";
import { toast } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { restoreGuestItems, takeGuestBag, type GuestItem } from "@/lib/cart/guest";
import { useCustomer } from "./hooks";
import { cartErrorCode, useAddToCartMutation } from "./services/cart";

// Once she is signed in, the pieces she added while signed out (src/lib/cart/guest.ts) go into
// her bag on the server, one POST /api/cart/items/ each (stock is checked there), and are cleared
// from this browser. Then one toast: "The pieces you picked are in your bag" + View bag.
// A piece that sold out meanwhile is dropped (the toast says so); one that failed for another
// reason (offline, session expired) is kept for next time. Mounted once, in StoreProvider.

// One run at a time (React runs effects twice in development; two sign-in events can race).
let running = false;

export default function GuestBagSync() {
  const { t, locale } = useTranslation();
  const { status, user } = useCustomer();
  const [addToCart] = useAddToCartMutation();

  useEffect(() => {
    if (status !== "signedIn" || !user || running) return;
    const items = takeGuestBag();
    if (!items.length) return;
    running = true;

    (async () => {
      const keep: GuestItem[] = [];
      let added = false;
      let soldOut = false;
      for (const item of items) {
        try {
          await addToCart({ sku: item.sku, qty: item.qty }).unwrap();
          added = true;
        } catch (error) {
          const code = cartErrorCode(error);
          if (code === "out_of_stock" || code === "variant_not_found" || code === "invalid_sku" || code === "invalid_quantity") soldOut = true;
          else keep.push(item);
        }
      }
      if (keep.length) restoreGuestItems(keep);
      const viewBag = { label: t("bag.view"), href: localePath(locale, "/bag") };
      if (added) toast.success({ title: t("bag.guest.added"), message: soldOut ? t("bag.guest.someSoldOut") : undefined, action: viewBag });
      else if (soldOut) toast.info({ title: t("bag.guest.soldOut") });
      running = false;
    })();
  }, [status, user, addToCart, t, locale]);

  return null;
}
