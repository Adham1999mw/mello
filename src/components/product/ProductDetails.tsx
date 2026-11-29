import { Accordion, Typography, type AccordionItem } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { localized } from "@/lib/catalog/products";
import type { ProductDetail, StoreSettings } from "@/lib/catalog/types";
import { isEmptyRichText } from "@/lib/richText";
import RichText from "./RichText";
import { formatNumber } from "./formatPrice";

/**
 * The product's details, in rows that open one at a time: Description, Fabric & care,
 * Delivery & returns. A row with nothing to say isn't shown. Description opens first.
 * Description, care, the delivery text and the delivery note are HTML from the admin's text
 * editor, already cleaned on the server (sanitizeRichText).
 */
export default function ProductDetails({ product, settings }: { product: ProductDetail; settings: StoreSettings | null }) {
  const { t, locale } = useTranslation();
  const specs = product.specs;
  const html = (value: string) => (isEmptyRichText(value) ? "" : value);
  const description = html(localized(product, "description", locale));
  const fabric = localized(specs, "fabric", locale);
  const origin = localized(specs, "origin", locale);
  const care = html(localized(specs, "care", locale));
  const delivery = settings ? html(localized(settings, "delivery", locale)) : "";
  const deliveryNote = html(localized(specs, "delivery_note", locale));

  const facts = [
    fabric && { label: t("product.details.fabricLabel"), value: fabric },
    specs.fabric_weight_gsm && {
      label: t("product.details.weight"),
      value: t("product.details.weightValue", { value: formatNumber(specs.fabric_weight_gsm, locale) }),
    },
    origin && { label: t("product.details.origin"), value: origin },
  ].filter(Boolean) as { label: string; value: string }[];

  const items: AccordionItem[] = [];

  if (description) {
    items.push({ id: "description", title: t("product.details.description"), content: <RichText html={description} /> });
  }

  if (facts.length || care) {
    items.push({
      id: "fabric",
      title: t("product.details.fabric"),
      content: (
        <div className="flex flex-col gap-3 md:gap-4">
          {facts.length > 0 && (
            <dl className="flex flex-col">
              {facts.map((f) => (
                <div key={f.label} className="flex justify-between gap-4 border-b border-ink/10 py-2 last:border-b-0">
                  <Typography variant="bodySm" as="dt" color="muted">
                    {f.label}
                  </Typography>
                  <Typography variant="bodySm" as="dd" color="ink" className="text-end font-medium">
                    {f.value}
                  </Typography>
                </div>
              ))}
            </dl>
          )}
          {care && <RichText html={care} />}
        </div>
      ),
    });
  }

  if (delivery || deliveryNote) {
    items.push({
      id: "delivery",
      title: t("product.details.delivery"),
      content: (
        <div className="flex flex-col gap-3">
          {delivery && <RichText html={delivery} />}
          {deliveryNote && <RichText html={deliveryNote} className="rounded-field bg-leather/45 px-3 py-2.5 text-ink" />}
        </div>
      ),
    });
  }

  if (items.length === 0) return null;
  return <Accordion items={items} defaultOpen={items[0].id} />;
}
