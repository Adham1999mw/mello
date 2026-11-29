import NotFoundView from "@/components/errors/NotFoundView";
import Seo from "@/components/seo/Seo";
import { useTranslation } from "@/i18n/useTranslation";

// Any address that doesn't exist. Next's i18n routing builds this page in each language, so
// /ar/xyz/ shows it in Arabic and /xyz/ in English. Product links that don't exist show the
// product version of the message (pages/product/[slug].tsx).
export default function NotFoundPage() {
  const { t, locale } = useTranslation();
  return (
    <>
      <Seo title={t("notFound.seoTitle")} noindex />
      <div className="py-16 md:py-24">
        <NotFoundView locale={locale} />
      </div>
    </>
  );
}
