import AdminShell from "@/components/admin/AdminShell";
import CartsDashboard from "@/components/admin/CartsDashboard";

export { getStaticProps } from "@/i18n/static";

// /admin/carts/ and /ar/admin/carts/: who has pieces in their bag right now, and which.
export default function AdminCartsPage() {
  return (
    <AdminShell>
      <CartsDashboard />
    </AdminShell>
  );
}
