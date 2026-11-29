import { ColorSwatch, SizeOption, Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { colorInStock, localized, sizesForColor } from "@/lib/catalog/products";
import type { ProductDetail } from "@/lib/catalog/types";
import { formatNumber } from "./formatPrice";

/**
 * Color and size pickers with their messages ("Only 2 left", "This size is sold out") and the
 * model's fit line. Controlled: the parent keeps `color` and `size`. Shared by the product page
 * and (later) Quick view. Phone first: swatches wrap, sizes are a 5-column grid of 52px boxes.
 */
export default function ProductOptions({
  product,
  color,
  size,
  onColor,
  onSize,
  sizeError = false,
}: {
  product: ProductDetail;
  color: string | null;
  size: string | null;
  onColor: (slug: string) => void;
  onSize: (code: string) => void;
  /** Shows "Choose your size first" (set by Add to bag with no size). */
  sizeError?: boolean;
}) {
  const { t, locale } = useTranslation();
  const picked = product.colors.find((c) => c.slug === color) ?? null;
  const sizes = sizesForColor(product, color);
  const current = sizes.find((s) => s.size.code === size) ?? null;
  const colorSoldOut = color ? !colorInStock(product, color) : false;

  // One message under the sizes, the most useful first.
  let message: { tone: "warn" | "muted" | "error"; text: string } | null = null;
  if (sizeError && !size) message = { tone: "error", text: t("product.options.needSize") };
  else if (colorSoldOut) message = { tone: "muted", text: t("product.options.soldColor") };
  else if (current?.soldOut) message = { tone: "muted", text: t("product.options.soldSize") };
  // Also shown next to Add to bag (PurchaseRow), so it's seen in the phone's bottom bar too.
  else if (current?.low) message = { tone: "warn", text: t("product.options.left", { count: formatNumber(current.stock, locale) }) };

  const model =
    product.specs.model_height_cm && product.specs.model_size_code
      ? product.sizes.find((s) => s.code === product.specs.model_size_code)
      : null;

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {product.colors.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="mb-1 p-0">
            <Typography variant="bodySm" color="muted" as="span">
              {t("product.options.color")}:{" "}
              <Typography variant="bodySm" as="b" color="ink" className="font-medium">
                {picked ? localized(picked, "name", locale) : ""}
              </Typography>
            </Typography>
          </legend>
          <div className="-ms-1.5 flex flex-wrap gap-1.5">
            {product.colors.map((c) => {
              const soldOut = !colorInStock(product, c.slug);
              const name = localized(c, "name", locale);
              return (
                <ColorSwatch
                  key={c.slug}
                  hex={c.hex}
                  label={soldOut ? t("product.options.soldOutLabel", { name }) : name}
                  selected={c.slug === color}
                  soldOut={soldOut}
                  onClick={() => onColor(c.slug)}
                />
              );
            })}
          </div>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset className="min-w-0">
          <legend className="mb-2 p-0">
            <Typography variant="bodySm" color="muted" as="span">
              {t("product.options.size")}
              {current && (
                <>
                  :{" "}
                  <Typography variant="bodySm" as="b" color="ink" className="font-medium">
                    {localized(current.size, "name", locale)}
                  </Typography>
                </>
              )}
            </Typography>
          </legend>
          <div className="grid grid-cols-5 gap-2 pt-1">
            {sizes.map(({ size: s, soldOut, low, stock }) => {
              const name = localized(s, "name", locale);
              const label = soldOut
                ? t("product.options.soldOutLabel", { name })
                : low
                  ? t("product.options.lowLabel", { name, count: formatNumber(stock, locale) })
                  : name;
              return (
                <SizeOption
                  key={s.code}
                  selected={s.code === size}
                  soldOut={soldOut}
                  low={low}
                  invalid={sizeError && !size}
                  aria-label={label}
                  onClick={() => onSize(s.code)}
                  className={cn(name.length > 4 && "col-span-2")}
                >
                  {name}
                </SizeOption>
              );
            })}
          </div>

          <Typography
            variant="bodySm"
            aria-live="polite"
            color={message?.tone === "error" ? "danger" : message?.tone === "warn" ? "wine" : "muted"}
            // Takes no room when there's no message (it stays in the page so screen readers
            // still hear a message when one appears).
            className="mt-3 flex min-h-5 items-start gap-2 empty:mt-0 empty:min-h-0"
          >
            {message && (
              <>
                <InfoIcon />
                {message.text}
              </>
            )}
          </Typography>
        </fieldset>
      )}

      {model && (
        <Typography variant="bodySm" color="ink" className="flex items-center gap-2.5 rounded-field bg-leather/45 px-3 py-2.5">
          <RulerIcon />
          <span>
            {t("product.options.model", {
              height: formatNumber(product.specs.model_height_cm!, locale),
              size: localized(model, "name", locale),
            })}
          </span>
        </Typography>
      )}
    </div>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="mt-0.5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
    </svg>
  );
}

function RulerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0 text-wine">
      <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
      <path d="M6.5 8v3M10 8v4M13.5 8v3M17 8v4" strokeLinecap="round" />
    </svg>
  );
}
