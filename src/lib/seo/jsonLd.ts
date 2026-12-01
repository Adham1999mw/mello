import { BRAND } from "@/theme/brand";
import type { Locale } from "@/i18n/config";
import { localePath } from "@/i18n/static";
import type { ProductDetail, Review, ReviewStats, StoreSettings } from "@/lib/catalog/types";
import { shortName } from "@/lib/catalog/reviewName";
import { absoluteUrl } from "./site";

/** schema.org Organization (the brand) + WebSite, for the home page. */
export function homeJsonLd(locale: Locale, description: string) {
  const home = absoluteUrl(localePath(locale, "/"));
  return [
    {
      "@context": "https://schema.org",
      "@type": "ClothingStore",
      "@id": `${absoluteUrl("/")}#organization`,
      name: BRAND.name,
      description,
      url: home,
      logo: absoluteUrl("/icons/icon-512.png"),
      image: absoluteUrl("/og/needle-og.jpg"),
      address: { "@type": "PostalAddress", addressCountry: "EG" },
      currenciesAccepted: "EGP",
      paymentAccepted: "Cash",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: BRAND.name,
      url: home,
      inLanguage: locale,
      publisher: { "@id": `${absoluteUrl("/")}#organization` },
    },
  ];
}

// ---------------------------------------------------------------------------------------------
// Product page

type ProductLdInput = {
  locale: Locale;
  product: ProductDetail;
  stats: ReviewStats;
  /** The reviews shown on the page (the first few). */
  reviews: Review[];
  settings: StoreSettings | null;
  /** Plain-text description (no HTML). */
  description: string;
  /** Names for the breadcrumb. */
  homeName: string;
};

const full = (url: string) => (/^https?:\/\//.test(url) ? url : absoluteUrl(url));

/**
 * schema.org data for Google's product results: the product (a ProductGroup with one Product
 * per color + size, each with its price and stock), the rating and reviews, delivery times and
 * the exchange policy, and the breadcrumb. Built from the same data the page shows, so they match.
 * https://developers.google.com/search/docs/appearance/structured-data/product-variants
 */
export function productJsonLd({ locale, product, stats, reviews, settings, description, homeName }: ProductLdInput) {
  const name = locale === "en" ? product.name_en : product.name_ar;
  const pick = <T extends { name_ar: string; name_en: string }>(x: T) => (locale === "en" ? x.name_en : x.name_ar);
  const pagePath = localePath(locale, `/product/${product.slug}`);
  const pageUrl = absoluteUrl(pagePath);
  const groupId = `${pageUrl}#product`;
  const brand = { "@type": "Brand", name: BRAND.name };

  const shipping = settings && {
    "@type": "OfferShippingDetails",
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: Math.min(settings.cairo_days_min, settings.other_days_min),
        maxValue: Math.max(settings.cairo_days_max, settings.other_days_max),
        unitCode: "DAY",
      },
    },
  };
  const returns = settings && {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "EG",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: settings.exchange_days,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/FreeReturn",
  };

  const imagesFor = (colorSlug: string) => {
    const own = product.images.filter((i) => i.color_slug === colorSlug);
    return (own.length ? own : product.images).map((i) => full(i.url));
  };

  const variants = product.variants.map((v) => ({
    "@type": "Product",
    sku: v.sku,
    name: `${name} – ${pick(v.color)} / ${pick(v.size)}`,
    color: pick(v.color),
    size: pick(v.size),
    image: imagesFor(v.color.slug),
    offers: {
      "@type": "Offer",
      url: `${pageUrl}?color=${encodeURIComponent(v.color.slug)}`,
      price: v.price,
      priceCurrency: "EGP",
      availability: v.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${absoluteUrl("/")}#organization` },
      ...(shipping && { shippingDetails: shipping }),
      ...(returns && { hasMerchantReturnPolicy: returns }),
    },
  }));

  const group: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": groupId,
    productGroupID: product.slug,
    name,
    url: pageUrl,
    brand,
    image: product.images.map((i) => full(i.url)),
    variesBy: ["https://schema.org/color", "https://schema.org/size"],
    hasVariant: variants,
  };
  if (description) group.description = description;
  if (product.category) group.category = pick(product.category);
  const material = locale === "en" ? product.specs.fabric_en : product.specs.fabric_ar;
  if (material) group.material = material;

  // Google only shows stars when there are real reviews.
  if (stats.review_count > 0) {
    group.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(stats.avg_rating.toFixed(1)),
      reviewCount: stats.review_count,
      bestRating: 5,
      worstRating: 1,
    };
    group.review = reviews.map((r) => ({
      "@type": "Review",
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      author: { "@type": "Person", name: shortName(r.display_name) ?? (locale === "en" ? "Customer" : "عميلة") },
      reviewBody: r.body,
      datePublished: r.created_at.slice(0, 10),
    }));
  }

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: homeName, item: absoluteUrl(localePath(locale, "/")) },
      { "@type": "ListItem", position: 2, name, item: pageUrl },
    ],
  };

  return [group, breadcrumb];
}

// ---------------------------------------------------------------------------------------------
// Listing pages (/new/, /shop/)

/**
 * schema.org CollectionPage + breadcrumb for a product list page. The products themselves load
 * in the browser, so they are not listed here (Google finds them through the links and sitemap).
 */
export function listingJsonLd(input: { locale: Locale; path: string; name: string; description: string; homeName: string }) {
  const { locale, path, name, description, homeName } = input;
  const pageUrl = absoluteUrl(localePath(locale, path));
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `${pageUrl}#collection`,
      name,
      description,
      url: pageUrl,
      inLanguage: locale,
      isPartOf: { "@type": "WebSite", name: BRAND.name, url: absoluteUrl(localePath(locale, "/")) },
      publisher: { "@id": `${absoluteUrl("/")}#organization` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: homeName, item: absoluteUrl(localePath(locale, "/")) },
        { "@type": "ListItem", position: 2, name, item: pageUrl },
      ],
    },
  ];
}
