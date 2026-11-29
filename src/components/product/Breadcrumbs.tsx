import Link from "next/link";
import { Typography, cn, typography } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";

/**
 * Home › Sets › Nour Tracksuit, above the product from md (phones have the back button and
 * the bottom tabs). The category is plain text until the shop page exists.
 */
export default function Breadcrumbs({ category, name, className }: { category: string | null; name: string; className?: string }) {
  const { t, locale } = useTranslation();
  return (
    <nav aria-label={t("product.page.breadcrumb")} className={cn("hidden md:block", className)}>
      <ol className="flex flex-wrap items-center gap-2.5 text-ink-muted">
        <li>
          <Link
            href={localePath(locale)}
            className={cn(typography("bodySm"), "rounded-brand hover:underline focus-visible:outline-2 focus-visible:outline-burgundy")}
          >
            {t("nav.home")}
          </Link>
        </li>
        {category && (
          <>
            <Chevron />
            <li>
              <Typography variant="bodySm" as="span">
                {category}
              </Typography>
            </li>
          </>
        )}
        <Chevron />
        <li>
          <Typography variant="bodySm" as="span" color="ink" aria-current="page">
            {name}
          </Typography>
        </li>
      </ol>
    </nav>
  );
}

function Chevron() {
  return (
    <li aria-hidden="true" className="flex">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="rtl:-scale-x-100">
        <path d="m9.5 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </li>
  );
}
