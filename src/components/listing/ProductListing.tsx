import { useState } from "react";
import { useRouter } from "next/router";
import ProductCard from "@/components/product/ProductCard";
import { formatNumber } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import {
  Button,
  ChipGroup,
  ColorSwatch,
  Sheet,
  SizeOption,
  Typography,
  cn,
} from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { localized } from "@/lib/catalog/products";
import type { ProductFilters } from "@/lib/catalog/types";
import { listingJsonLd } from "@/lib/seo/jsonLd";
import {
  useGetFilterOptionsQuery,
  useListProductsQuery,
} from "@/store/services/products";

type Mode = "new" | "shop";
type Sort = "newest" | "price_asc" | "price_desc";
const SORTS: Sort[] = ["newest", "price_asc", "price_desc"];
const PAGE_SIZE = 24;

/**
 * The product grid pages, same cards as the homepage (ProductCard, 2 a row on phones, 3 / 4 wider).
 *   /new/   New in: the newest pieces first.
 *   /shop/  Shop all: every piece.
 * Both have the same filters: sort (Newest / Price low–high / Price high–low), color and size.
 * "Filters" opens a sheet (swatches and size boxes, the same as on the product page); the chosen
 * ones show as chips under the title, each one tap to remove. 24 at a time, then "Show more".
 * Filters and sort live in the URL (?colors=black,white&sizes=M&sort=price_asc), so a link
 * or the back button keeps them. Products come from Supabase (search_products), in the browser.
 */
export default function ProductListing({ mode }: { mode: Mode }) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { data: options } = useGetFilterOptionsQuery();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pages, setPages] = useState(1);

  const list = (key: string) =>
    typeof router.query[key] === "string" && router.query[key]
      ? (router.query[key] as string).split(",").filter(Boolean)
      : [];
  const colors = list("colors");
  const sizes = list("sizes");
  const sortParam = router.query.sort as Sort | undefined;
  const sort: Sort =
    sortParam && SORTS.includes(sortParam) ? sortParam : "newest";
  const chosen = colors.length + sizes.length;

  /** Writes the filters to the URL (no new page load, no scroll jump). */
  function update(next: { colors?: string[]; sizes?: string[]; sort?: Sort }) {
    const query: Record<string, string> = {};
    const c = next.colors ?? colors;
    const s = next.sizes ?? sizes;
    const o = next.sort ?? sort;
    if (c.length) query.colors = c.join(",");
    if (s.length) query.sizes = s.join(",");
    if (o !== "newest") query.sort = o;
    setPages(1);
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  }
  const toggle = (values: string[], value: string) =>
    values.includes(value)
      ? values.filter((v) => v !== value)
      : [...values, value];

  const filters: ProductFilters = {
    colors,
    sizes,
    sort,
    pageSize: PAGE_SIZE,
    locale,
  };
  const first = useListProductsQuery(
    { ...filters, page: 1 },
    { skip: !router.isReady },
  );
  const total = first.data?.total ?? 0;
  const pageCount = first.data?.pageCount ?? 1;
  // One key per filter set: changing a filter starts the grid again from page 1.
  const gridKey = `${colors.join(",")}|${sizes.join(",")}|${sort}`;

  const colorName = (slug: string) => {
    const c = options?.colors.find((x) => x.slug === slug);
    return c ? localized(c, "name", locale) : slug;
  };
  const sizeName = (code: string) => {
    const s = options?.sizes.find((x) => x.code === code);
    return s ? localized(s, "name", locale) : code;
  };

  const seoPath = mode === "new" ? "/new" : "/shop";

  return (
    <>
      {/* Filtered copies (?colors=...) share the canonical link of the plain page. */}
      <Seo
        title={t(`listing.${mode}.seo`)}
        description={t(`listing.${mode}.seoDescription`)}
        path={seoPath}
        jsonLd={listingJsonLd({
          locale,
          path: seoPath,
          name: t(`listing.${mode}.title`),
          description: t(`listing.${mode}.seoDescription`),
          homeName: t("nav.home"),
        })}
      />

      <div className="mx-auto w-full max-w-[1184px] px-4 pt-6 pb-16 md:px-8 md:pt-12 md:pb-24 xl:px-0">
        <div className="flex items-end justify-between gap-4 border-b border-ink/10 pb-5 md:pb-8">
          <div className="flex flex-col gap-2 md:gap-3">
            <Typography variant="eyebrow" color="wine">
              {t(`listing.${mode}.eyebrow`)}
            </Typography>
            <Typography variant="h1" italic>
              {t(`listing.${mode}.title`)}
            </Typography>
            <Typography variant="bodySm" color="muted">
              {t(`listing.${mode}.intro`)}
            </Typography>
          </div>
          {first.data && (
            <Typography
              variant="bodySm"
              color="muted"
              className="shrink-0 pb-1"
            >
              {total === 1
                ? t("listing.countOne")
                : t("listing.count", { count: formatNumber(total, locale) })}
            </Typography>
          )}
        </div>

        {/* Filters button, the chosen filters as chips, and Clear all. */}
        <div className="flex flex-wrap items-center gap-2 py-4 md:py-6">
          <Button
            variant="outline"
            size="sm"
            shape="field"
            onClick={() => setSheetOpen(true)}
            startIcon={<FilterIcon />}
          >
            {chosen > 0
              ? t("listing.filtersCount", {
                  count: formatNumber(chosen, locale),
                })
              : t("listing.filters")}
          </Button>
          {sort !== "newest" && (
            <Typography variant="caption" color="muted" className="px-1">
              {t(`listing.sorts.${sort}`)}
            </Typography>
          )}
          {colors.map((slug) => (
            <Chip
              key={`c-${slug}`}
              label={colorName(slug)}
              onRemove={() =>
                update({ colors: colors.filter((c) => c !== slug) })
              }
            />
          ))}
          {sizes.map((code) => (
            <Chip
              key={`s-${code}`}
              label={sizeName(code)}
              onRemove={() =>
                update({ sizes: sizes.filter((s) => s !== code) })
              }
            />
          ))}
          {chosen > 0 && (
            <Button
              variant="text"
              size="sm"
              onClick={() => update({ colors: [], sizes: [] })}
            >
              {t("listing.clear")}
            </Button>
          )}
        </div>

        {(!router.isReady || first.isLoading) && <GridSkeleton />}

        {first.isError && (
          <div className="grid justify-items-center gap-4 py-16 text-center">
            <Typography color="muted">{t("listing.error")}</Typography>
            <Button
              variant="outline"
              tone="ink"
              size="sm"
              onClick={() => first.refetch()}
            >
              {t("listing.retry")}
            </Button>
          </div>
        )}

        {first.data && total === 0 && (
          <div className="grid justify-items-center gap-2 py-16 text-center">
            <Typography variant="h3" as="p" italic>
              {chosen > 0 ? t("listing.empty") : t("listing.emptyNone")}
            </Typography>
            {chosen > 0 && (
              <>
                <Typography variant="bodySm" color="muted">
                  {t("listing.emptyBody")}
                </Typography>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => update({ colors: [], sizes: [] })}
                >
                  {t("listing.clear")}
                </Button>
              </>
            )}
          </div>
        )}

        {first.data && total > 0 && (
          <>
            <ul
              key={gridKey}
              className={cn(
                "grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4",
                first.isFetching && "opacity-60 transition-opacity",
              )}
            >
              {first.data.items.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} />
                </li>
              ))}
              {Array.from({ length: pages - 1 }, (_, i) => (
                <MorePage key={i + 2} filters={filters} page={i + 2} />
              ))}
            </ul>
            {pages < pageCount && (
              <div className="flex justify-center pt-10 md:pt-14">
                <Button
                  variant="outline"
                  fullWidth="mobile"
                  onClick={() => setPages(pages + 1)}
                >
                  {t("listing.more")}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t("listing.filters")}
        titleId="listing-filters-title"
        footer={
          // "Clear all" takes what it needs; the main button fills the rest (never wider than the sheet).
          <div
            className={cn(
              "grid items-center gap-2",
              chosen > 0 ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1",
            )}
          >
            {chosen > 0 && (
              <Button
                variant="text"
                size="sm"
                onClick={() => update({ colors: [], sizes: [] })}
                className="-ms-2"
              >
                {t("listing.clear")}
              </Button>
            )}
            <Button
              shape="field"
              fullWidth
              onClick={() => setSheetOpen(false)}
              className="min-w-0"
            >
              {first.data
                ? `${t("listing.done")} (${formatNumber(total, locale)})`
                : t("listing.done")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-7">
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-ink">{t("listing.sort")}</p>
            <ChipGroup<Sort>
              label={t("listing.sort")}
              value={sort}
              onChange={(value) => update({ sort: value })}
              options={SORTS.map((s) => ({
                value: s,
                label: t(`listing.sorts.${s}`),
              }))}
            />
          </div>

          {options && options.colors.length > 0 && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-sm font-medium text-ink">
                {t("listing.color")}
              </legend>
              <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-6">
                {options.colors.map((c) => {
                  const name = localized(c, "name", locale);
                  return (
                    <div
                      key={c.slug}
                      className="flex flex-col items-center gap-1"
                    >
                      <ColorSwatch
                        hex={c.hex}
                        label={name}
                        selected={colors.includes(c.slug)}
                        onClick={() =>
                          update({ colors: toggle(colors, c.slug) })
                        }
                      />
                      <Typography
                        variant="caption"
                        color={colors.includes(c.slug) ? "burgundy" : "muted"}
                        className="text-center"
                      >
                        {name}
                      </Typography>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          {options && options.sizes.length > 0 && (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-sm font-medium text-ink">
                {t("listing.size")}
              </legend>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {options.sizes.map((s) => (
                  <SizeOption
                    key={s.code}
                    selected={sizes.includes(s.code)}
                    onClick={() => update({ sizes: toggle(sizes, s.code) })}
                    aria-label={localized(s, "name", locale)}
                  >
                    {/* Codes like "M" or "XL"; a word code ("free") shows its name ("Free size"). */}
                    {/^[A-Z0-9]+$/.test(s.code)
                      ? s.code
                      : localized(s, "name", locale)}
                  </SizeOption>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      </Sheet>
    </>
  );
}

/** Page 2, 3, … of the grid after "Show more" (its own request, same filters). */
function MorePage({
  filters,
  page,
}: {
  filters: ProductFilters;
  page: number;
}) {
  const { data } = useListProductsQuery({ ...filters, page });
  if (!data) {
    return (
      <>
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} aria-hidden="true">
            <CardSkeleton />
          </li>
        ))}
      </>
    );
  }
  return (
    <>
      {data.items.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </>
  );
}

/** A chosen filter: its name and a ×; tapping it removes the filter. */
function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={t("listing.removeFilter", { name: label })}
      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-burgundy/30 bg-burgundy/[0.05] px-3.5 text-sm text-burgundy transition-colors hover:bg-burgundy/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
    >
      {label}
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
      </svg>
    </button>
  );
}

function GridSkeleton() {
  return (
    <ul
      aria-hidden="true"
      className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i}>
          <CardSkeleton />
        </li>
      ))}
    </ul>
  );
}

function CardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[4/5] rounded-brand bg-leather" />
      <div className="mt-3 h-4 w-3/4 rounded-brand bg-leather" />
      <div className="mt-2 h-4 w-1/3 rounded-brand bg-leather" />
    </div>
  );
}

function FilterIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </svg>
  );
}
