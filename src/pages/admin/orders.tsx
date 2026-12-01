import AdminShell from "@/components/admin/AdminShell";
import OrdersDashboard from "@/components/admin/OrdersDashboard";

export { getStaticProps } from "@/i18n/static";

// /admin/orders/ and /ar/admin/orders/: every order, by status; open one to move it on.
export default function AdminOrdersPage() {
  return (
    <AdminShell>
      <OrdersDashboard />
    </AdminShell>
  );
}
