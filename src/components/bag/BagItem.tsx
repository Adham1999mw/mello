import Image from "next/image";
import Link from "next/link";
import { Button, QuantityStepper, Typography, cn } from "@/components/ui";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import type { CartLine } from "@/lib/cart/types";
import { LOW_STOCK, productPath } from "@/lib/catalog/products";
import { TrashIcon } from "./BagIcons";

/**
 * One piece in the bag. Photo at 3:4 like the product cards, then the name, a color dot with the
 * color and size, the price line, and − 1 + with Remove under it. No box around it: the bag
 * puts a hairline between pieces.
 *
 *   price line   the line total; the old price struck through when on sale;
 *                "EGP 850 each" only when there is more than one
 *   stock        "Only 2 left in this size" in wine (same words as the product page)
 *   unavailable  photo dimmed, "No longer available", only Remove
 */
export default function BagItem({
  line,
  onQty,
  onRemove,
  busy = false,
  className,
}: {
  line: CartLine;
  onQty: (qty: number) => void;
  onRemove: () => void;
  /** A change is on its way (the bag is loading again): − / + and Remove wait. */
  busy?: boolean;
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const name = line.name[locale];
  // Opens the product page on the color and size in the bag.
  const href = localePath(locale, productPath(line.productSlug, line.color.slug, line.size.code));
  const counted = line.available ? Math.min(line.quantity, line.maxQuantity) : line.quantity;
  const onSale = line.unitCompareAtPrice != null && line.unitCompareAtPrice > line.unitPrice;
  const low = line.available && !line.overStock && line.stock <= LOW_STOCK;
  const n = (value: number) => formatNumber(value, locale);

  return (
    <article className={cn("grid grid-cols-[92px_minmax(0,1fr)] gap-4 md:grid-cols-[112px_minmax(0,1fr)] md:gap-6 lg:grid-cols-[128px_minmax(0,1fr)]", className)}>
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[3/4] overflow-hidden bg-leather">
        {line.image && (
          <Image
            src={line.image.url}
            alt=""
            fill
            sizes="(min-width: 1024px) 128px, (min-width: 768px) 112px, 92px"
            className={cn("object-cover", !line.available && "opacity-60 grayscale-[50%]")}
          />
        )}
      </Link>

      <div className="flex min-w-0 flex-col gap-2 md:gap-2.5">
        <Typography variant="h4" as="h2" className="font-normal">
          <Link href={href} className="hover:opacity-70">
            {name}
          </Link>
        </Typography>

        <Typography variant="bodySm" color="muted" as="p" className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-3.5 shrink-0 rounded-full border border-ink/15"
              style={{ backgroundColor: line.color.hex }}
            />
            {line.color[locale]}
          </span>
          <span aria-hidden="true" className="h-3.5 border-s border-ink/20" />
          <span>{t("bag.item.size", { size: line.size.code })}</span>
        </Typography>

        {line.available ? (
          <div className="flex flex-col gap-1">
            <p className="flex flex-wrap items-baseline gap-x-2.5">
              <Typography variant="price" as="span" color="ink" className="font-medium">
                {formatPrice(line.lineTotal, locale)}
              </Typography>
              {onSale && (
                <Typography variant="priceSm" as="s" color="muted">
                  <span className="sr-only">{t("bag.item.oldPrice")} </span>
                  {formatPrice(line.unitCompareAtPrice! * counted, locale)}
                </Typography>
              )}
            </p>
            {counted > 1 && (
              <Typography variant="caption" color="muted">
                {t("bag.item.each", { price: formatPrice(line.unitPrice, locale) })}
              </Typography>
            )}
          </div>
        ) : (
          <Typography variant="bodySm" color="wine" className="font-medium">
            {t("bag.item.unavailable")}
          </Typography>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 md:mt-auto">
          {line.available && (
            <QuantityStepper
              size="row"
              value={line.quantity}
              // An over-stock line can still go down, one at a time, to what is left.
              max={Math.max(line.maxQuantity, line.quantity)}
              onChange={(qty) => onQty(line.overStock && qty > line.maxQuantity ? line.maxQuantity : qty)}
              disabled={busy}
              format={n}
              labels={{ group: t("bag.item.qty", { name }), decrease: t("product.buy.dec"), increase: t("product.buy.inc") }}
            />
          )}
          <Button
            variant="text"
            size="sm"
            onClick={onRemove}
            disabled={busy}
            aria-label={t("bag.item.removeLabel", { name })}
            startIcon={<TrashIcon />}
            className="-ms-2"
          >
            {t("bag.item.remove")}
          </Button>
        </div>

        {(low || line.overStock) && (
          <Typography variant="caption" color="wine" aria-live="polite" className="font-medium">
            {line.overStock
              ? t("bag.item.overStock", { count: n(line.maxQuantity) })
              : t("bag.item.left", { count: n(line.stock) })}
          </Typography>
        )}
      </div>
    </article>
  );
}
