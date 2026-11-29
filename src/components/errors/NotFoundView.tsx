import { Button, Typography, cn } from "@/components/ui";
import { getDirection, type Locale } from "@/i18n/config";
import { localePath } from "@/i18n/static";
import { translate } from "@/i18n/useTranslation";

/**
 * The branded "not found" message: a dashed stitch line with the monogram, the title, a line of
 * help and two ways back. `kind="product"` for a product link that doesn't exist (or was hidden).
 * Takes `locale` (from the page) so it can be shown in a given language.
 */
export default function NotFoundView({
  locale,
  kind = "page",
  headingLevel = "h1",
}: {
  locale: Locale;
  kind?: "page" | "product";
  /** The second language block on the 404 page uses h2. */
  headingLevel?: "h1" | "h2";
}) {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const title = kind === "product" ? t("notFound.productTitle") : t("notFound.title");

  return (
    // Its own font: the Arabic block on the English 404 page would otherwise get the English body font.
    <section
      lang={locale}
      dir={getDirection(locale)}
      className={cn("mx-auto flex max-w-xl flex-col items-center gap-5 px-5 text-center", locale === "ar" ? "font-ar-sans" : "font-sans")}
    >
      {/* Stitch line with the monogram, as on the care label. */}
      <div aria-hidden="true" className="flex w-full max-w-60 items-center gap-3 text-wine">
        <span className="flex-1 border-t-[1.5px] border-dashed border-wine/30" />
        <span
          className="block size-8 bg-current"
          style={{
            WebkitMask: "url(/brand/needle-monogram-cream.webp) center / contain no-repeat",
            mask: "url(/brand/needle-monogram-cream.webp) center / contain no-repeat",
          }}
        />
        <span className="flex-1 border-t-[1.5px] border-dashed border-wine/30" />
      </div>

      <Typography variant="eyebrow" color="wine">
        {t("notFound.eyebrow")}
      </Typography>
      {/* Our own message text (no user input), with an <em> for the italic words. */}
      <Typography
        variant="display"
        as={headingLevel}
        color="burgundy"
        className="[&_em]:text-wine"
        dangerouslySetInnerHTML={{ __html: title }}
      />
      <Typography variant="body" color="muted" className="max-w-[46ch]">
        {kind === "product" ? t("notFound.productBody") : t("notFound.body")}
      </Typography>

      <div className="mt-2 flex w-full flex-col gap-2.5 md:w-auto md:flex-row">
        <Button href={localePath(locale)} shape="field" fullWidth="mobile">
          {t("notFound.home")}
        </Button>
        <Button href={`${localePath(locale)}#new-arrivals`} variant="outline" shape="field" fullWidth="mobile">
          {t("notFound.newIn")}
        </Button>
      </div>
    </section>
  );
}
