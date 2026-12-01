// /shop/ (English) and /ar/shop/ (Arabic): every piece, with color and size filters and sorting.
// Static page; the products load in the browser.
import ProductListing from "@/components/listing/ProductListing";

export { getStaticProps } from "@/i18n/static";

export default function ShopPage() {
  return <ProductListing mode="shop" />;
}
