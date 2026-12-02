import type { GetServerSideProps } from "next";
import OrderDetailPage from "@/components/orders/OrderDetailPage";
import { toLocale, type Locale } from "@/i18n/config";

// /account/orders/N-10482/ and /ar/account/orders/N-10482/: one of her orders.
//
// The server only checks the number's shape and passes it on: the order itself is hers alone, so
// it loads in the browser (GET /api/orders/:number/, RLS). The HTML is the same for everyone, so
// the CDN can keep it.
type Props = { locale: Locale; number: string };

export const getServerSideProps: GetServerSideProps<Props, { number: string }> = async ({ params, locale, res }) => {
  const number = String(params?.number ?? "").toUpperCase();
  if (!/^N-\d{1,12}$/.test(number)) return { notFound: true };
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return { props: { locale: toLocale(locale), number } };
};

export default function OrderPage({ number }: Props) {
  return <OrderDetailPage number={number} />;
}
