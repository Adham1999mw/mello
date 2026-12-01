import Head from "next/head";
import { useTranslation } from "@/i18n/useTranslation";
import { defaultLocale, locales } from "@/i18n/config";
import { localePath } from "@/i18n/static";
import { DEFAULT_OG_IMAGE, OG_LOCALES, absoluteUrl } from "@/lib/seo/site";

type SeoImage = { url: string; width?: number; height?: number; alt?: string };

export type SeoProduct = {
  /** EGP, the price shown on the page. */
  price: number;
  /** The old price when on sale. */
  compareAtPrice?: number | null;
  inStock: boolean;
  /** Product id for catalog matching (slug). */
  itemId: string;
  category?: string | null;
  /** Price as text for the Slack / X preview line ("EGP 1,250"). */
  priceLabel: string;
  /** "In stock" / "Sold out" in the page's language. */
  availabilityLabel: string;
  priceHeading: string;
  availabilityHeading: string;
};

type SeoProps = {
  /** Page name, shown as "{title} | Needle". Leave out on the home page. */
  title?: string;
  /** About 150 characters. Defaults to the brand description. */
  description?: string;
  /** Share image: a site path ("/og/x.jpg") or a full URL (product photo). */
  image?: SeoImage;
  /** More share images after the first (product gallery). Apps that show several use them. */
  moreImages?: SeoImage[];
  /** Product price and stock, written as Open Graph product tags (Facebook, WhatsApp, Pinterest). */
  product?: SeoProduct;
  /** "product" for product pages; "website" otherwise. */
  type?: "website" | "product" | "article";
  /** Keep the page out of search results (admin, cart, checkout...). */
  noindex?: boolean;
  /** Structured data (schema.org JSON-LD) objects for this page. */
  jsonLd?: object[];
  /**
   * The page's path without the language ("/product/layla"). Adds the canonical link (so
   * "?color=" copies count as the same page) and the Arabic / English versions for Google.
   */
  path?: string;
};

/**
 * Title, description, Open Graph and Twitter tags for a page.
 * Put one in every page. Site-wide tags (icons, manifest, theme color) are in _app.tsx.
 */
export default function Seo({
  title,
  description,
  image,
  moreImages = [],
  product,
  type = "website",
  noindex,
  jsonLd,
  path,
}: SeoProps) {
  const { t, locale } = useTranslation();

  const siteName = t("seo.siteName");
  const fullTitle = title ? t("seo.titleTemplate", { title }) : t("seo.homeTitle");
  const desc = description ?? t("seo.description");

  const img = image ?? { url: DEFAULT_OG_IMAGE.path, ...DEFAULT_OG_IMAGE, alt: t("seo.imageAlt") };
  const toUrl = (url: string) => (/^https?:\/\//.test(url) ? url : absoluteUrl(url));
  const imgUrl = toUrl(img.url);
  const imgAlt = img.alt ?? fullTitle;
  const brand = t("seo.siteName");

  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} key="description" />
      <meta
        name="robots"
        content={noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large"}
        key="robots"
      />

      {path && !noindex && (
        <>
          <link rel="canonical" href={absoluteUrl(localePath(locale, path))} key="canonical" />
          <meta property="og:url" content={absoluteUrl(localePath(locale, path))} key="og:url" />
          {locales.map((l) => (
            <link rel="alternate" hrefLang={l} href={absoluteUrl(localePath(l, path))} key={`hreflang-${l}`} />
          ))}
          <link rel="alternate" hrefLang="x-default" href={absoluteUrl(localePath(defaultLocale, path))} key="hreflang-default" />
        </>
      )}

      <meta property="og:site_name" content={siteName} key="og:site_name" />
      <meta property="og:type" content={type} key="og:type" />
      <meta property="og:title" content={fullTitle} key="og:title" />
      <meta property="og:description" content={desc} key="og:description" />
      <meta property="og:locale" content={OG_LOCALES[locale]} key="og:locale" />
      {locales
        .filter((l) => l !== locale)
        .map((l) => (
          <meta property="og:locale:alternate" content={OG_LOCALES[l]} key={`og:locale:${l}`} />
        ))}
      <meta property="og:image" content={imgUrl} key="og:image" />
      <meta property="og:image:secure_url" content={imgUrl} key="og:image:secure_url" />
      {img.width && <meta property="og:image:width" content={String(img.width)} key="og:image:width" />}
      {img.height && <meta property="og:image:height" content={String(img.height)} key="og:image:height" />}
      <meta property="og:image:alt" content={imgAlt} key="og:image:alt" />
      {/* Open Graph repeats og:image for each extra photo; its own tags follow it. */}
      {/* (next/head only reads plain tags, so they are listed here, not in a component.) */}
      {moreImages.flatMap((m, i) => [
        <meta property="og:image" content={toUrl(m.url)} key={`og:image:${i + 1}`} />,
        m.width ? <meta property="og:image:width" content={String(m.width)} key={`og:image:width:${i + 1}`} /> : null,
        m.height ? <meta property="og:image:height" content={String(m.height)} key={`og:image:height:${i + 1}`} /> : null,
        <meta property="og:image:alt" content={m.alt ?? fullTitle} key={`og:image:alt:${i + 1}`} />,
      ])}

      {product && (
        <>
          <meta property="product:brand" content={brand} key="product:brand" />
          <meta property="product:price:amount" content={String(product.price)} key="product:price:amount" />
          <meta property="product:price:currency" content="EGP" key="product:price:currency" />
          {/* On sale: the old price too. (An array, not a nested fragment: next/head skips those.) */}
          {product.compareAtPrice != null &&
            product.compareAtPrice > product.price && [
              <meta property="product:original_price:amount" content={String(product.compareAtPrice)} key="product:original_price:amount" />,
              <meta property="product:original_price:currency" content="EGP" key="product:original_price:currency" />,
              <meta property="product:sale_price:amount" content={String(product.price)} key="product:sale_price:amount" />,
              <meta property="product:sale_price:currency" content="EGP" key="product:sale_price:currency" />,
            ]}
          <meta property="product:availability" content={product.inStock ? "in stock" : "out of stock"} key="product:availability" />
          <meta property="product:condition" content="new" key="product:condition" />
          <meta property="product:retailer_item_id" content={product.itemId} key="product:retailer_item_id" />
          {product.category && <meta property="product:category" content={product.category} key="product:category" />}
          {/* Slack and X show these two lines under a link preview. */}
          <meta name="twitter:label1" content={product.priceHeading} key="twitter:label1" />
          <meta name="twitter:data1" content={product.priceLabel} key="twitter:data1" />
          <meta name="twitter:label2" content={product.availabilityHeading} key="twitter:label2" />
          <meta name="twitter:data2" content={product.availabilityLabel} key="twitter:data2" />
        </>
      )}

      <meta name="twitter:card" content="summary_large_image" key="twitter:card" />
      <meta name="twitter:title" content={fullTitle} key="twitter:title" />
      <meta name="twitter:description" content={desc} key="twitter:description" />
      <meta name="twitter:image" content={imgUrl} key="twitter:image" />
      <meta name="twitter:image:alt" content={imgAlt} key="twitter:image:alt" />

      {jsonLd?.map((data, i) => (
        <script
          type="application/ld+json"
          key={`jsonld-${i}`}
          // `<` escaped so text in the data can't close the script tag
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}
    </Head>
  );
}

