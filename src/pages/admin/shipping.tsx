import AdminShell from "@/components/admin/AdminShell";
import ShippingSettings from "@/components/admin/ShippingSettings";

export { getStaticProps } from "@/i18n/static";

// /ar/admin/shipping/: governorates, areas and their delivery fees.
export default function AdminShippingPage() {
  return (
    <AdminShell>
      <ShippingSettings />
    </AdminShell>
  );
}
