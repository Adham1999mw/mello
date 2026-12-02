import { useId, type ReactNode } from "react";
import AccountLayout from "@/components/account/AccountLayout";
import { SHOP_NEW_PATH } from "@/components/bag/links";
import { formatNumber } from "@/components/product/formatPrice";
import Seo from "@/components/seo/Seo";
import { Button, Typography } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { useMyOrders } from "@/store/services/orders";
import OrderCard from "./OrderCard";
import { isActive } from "./status";

/**
 * /account/orders/ ("My orders"), inside the account frame.
 *   In progress   orders still on their way, each with its step row and when it arrives
 *   Past orders   delivered and cancelled, quieter
 * Empty: an invitation to shop. Loading: card-shaped placeholders. The list comes from
 * GET /api/orders/ (newest first); each card opens /account/orders/N-10482/.
 */
export default function OrdersPage() {
  const { t } = useTranslation();
  return (
    <>
      <Seo title={t("orders.seo.list")} noindex />
      <AccountLayout page="orders">
        <Orders />
      </AccountLayout>
    </>
  );
}

function Orders() {
  const { t, locale } = useTranslation();
  const { orders, isError, refetch } = useMyOrders();
  const active = orders?.filter((o) => isActive(o.status)) ?? [];
  const past = orders?.filter((o) => !isActive(o.status)) ?? [];

  return (
    <div className="grid gap-6 md:gap-8">
      <header className="grid gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <Typography variant="h1" as="h1">
            {t("orders.title")}
          </Typography>
          {orders && orders.length > 0 && (
            <Typography variant="bodySm" color="muted" className="shrink-0">
              {orders.length === 1 ? t("orders.countOne") : t("orders.count", { count: formatNumber(orders.length, locale) })}
            </Typography>
          )}
        </div>
        <Typography variant="bodySm" color="muted">
          {t("orders.intro")}
        </Typography>
      </header>

      {isError && !orders ? (
        <div className="grid justify-items-start gap-3 rounded-field border border-danger/20 bg-danger/[0.04] p-5">
          <Typography color="danger">{t("orders.loadError")}</Typography>
          <Button variant="outline" shape="field" size="sm" onClick={() => refetch()}>
            {t("orders.retry")}
          </Button>
        </div>
      ) : !orders ? (
        <div aria-busy="true" className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-field bg-ink/[0.05]" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Empty />
      ) : (
        <>
          {active.length > 0 && (
            <Group title={t("orders.active")} count={active.length}>
              {active.map((order) => (
                <OrderCard key={order.number} order={order} />
              ))}
            </Group>
          )}
          {past.length > 0 && (
            <Group title={t("orders.past")} count={past.length}>
              {past.map((order) => (
                <OrderCard key={order.number} order={order} />
              ))}
            </Group>
          )}
        </>
      )}
    </div>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  const id = useId();
  const { locale } = useTranslation();
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <Typography variant="eyebrow" color="muted" as="h2" id={id} className="flex items-center gap-2">
        {title}
        <span className="rounded-full bg-ink/[0.06] px-2 py-1 tracking-normal tabular-nums">{formatNumber(count, locale)}</span>
      </Typography>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

/** No orders yet: a quiet leather panel with the brand's bag and a way to the shop. */
function Empty() {
  const { t, locale } = useTranslation();
  return (
    <div className="grid justify-items-center gap-4 rounded-field bg-leather/60 px-6 py-12 text-center">
      <span aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-white text-wine shadow-[0_0_0_8px_rgb(255_255_255/0.4)]">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
          <path d="M5.5 8.5h13l-1 12h-11z" />
          <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" strokeLinecap="round" />
        </svg>
      </span>
      <Typography variant="h2" as="h2">
        {t("orders.empty.title")}
      </Typography>
      <Typography variant="bodySm" color="muted" className="max-w-[34ch] text-pretty">
        {t("orders.empty.body")}
      </Typography>
      <Button href={localePath(locale, SHOP_NEW_PATH)} shape="field" fullWidth="mobile" className="mt-2">
        {t("orders.empty.cta")}
      </Button>
    </div>
  );
}
