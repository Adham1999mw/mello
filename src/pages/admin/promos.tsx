import AdminShell from "@/components/admin/AdminShell";
import PromosDashboard from "@/components/admin/PromosDashboard";

export { getStaticProps } from "@/i18n/static";

// /admin/promos/ and /ar/admin/promos/: promo codes, their limits and how often they were used.
export default function AdminPromosPage() {
  return (
    <AdminShell>
      <PromosDashboard />
    </AdminShell>
  );
}
