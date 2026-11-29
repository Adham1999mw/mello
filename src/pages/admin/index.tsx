import AdminShell from "@/components/admin/AdminShell";
import ProductList from "@/components/admin/ProductList";

export { getStaticProps } from "@/i18n/static";

// /admin/ and /ar/admin/: product list. Login is asked here if needed.
export default function AdminProductsPage() {
  return (
    <AdminShell>
      <ProductList />
    </AdminShell>
  );
}
