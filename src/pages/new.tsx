// /new/ (English) and /ar/new/ (Arabic): New in, the newest pieces with color and size filters.
// Static page; the products load in the browser.
import ProductListing from "@/components/listing/ProductListing";

export { getStaticProps } from "@/i18n/static";

export default function NewInPage() {
  return <ProductListing mode="new" />;
}
