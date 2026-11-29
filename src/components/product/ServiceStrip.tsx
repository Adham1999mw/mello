import { Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { StoreSettings } from "@/lib/catalog/types";
import { formatNumber } from "./formatPrice";

/**
 * The store's promises, said once, as a quiet strip under Add to bag: cash on delivery,
 * delivery days, free exchange. Everything comes from store_settings (admin → Delivery), so a
 * promise the store turns off (no cash on delivery, 0 exchange days) just isn't shown.
 * Phone first: up to 3 equal columns with a line between them.
 */
export default function ServiceStrip({ settings }: { settings: StoreSettings }) {
  const { t, locale } = useTranslation();
  const n = (value: number) => formatNumber(value, locale);
  const min = Math.min(settings.cairo_days_min, settings.other_days_min);
  const max = Math.max(settings.cairo_days_max, settings.other_days_max);

  const items = [
    settings.cod_enabled && {
      key: "cod",
      icon: <CashIcon />,
      title: t("product.service.cod"),
      sub: t("product.service.codSub"),
    },
    max > 0 && {
      key: "delivery",
      icon: <TruckIcon />,
      title:
        min === max
          ? t("product.service.deliverySame", { days: n(max) })
          : t("product.service.delivery", { min: n(min), max: n(max) }),
      sub: t("product.service.deliverySub"),
    },
    settings.exchange_days > 0 && {
      key: "exchange",
      icon: <ExchangeIcon />,
      title: t("product.service.exchange"),
      sub: t("product.service.exchangeSub", { days: n(settings.exchange_days) }),
    },
  ].filter(Boolean) as { key: string; icon: React.ReactNode; title: string; sub: string }[];

  if (items.length === 0) return null;

  return (
    <ul
      aria-label={t("product.service.label")}
      className={cn(
        "grid rounded-field border border-ink/10",
        items.length === 3 ? "grid-cols-3" : items.length === 2 ? "grid-cols-2" : "grid-cols-1",
      )}
    >
      {items.map((item, i) => (
        <li
          key={item.key}
          className={cn("flex flex-col items-center gap-1 px-1.5 py-2.5 text-center md:gap-1.5 md:py-3.5", i > 0 && "border-s border-ink/10")}
        >
          <span className="text-wine">{item.icon}</span>
          <Typography variant="caption" color="ink" className="leading-snug">
            {item.title}
            <Typography variant="caption" color="muted" className="block">
              {item.sub}
            </Typography>
          </Typography>
        </li>
      ))}
    </ul>
  );
}

const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function CashIcon() {
  return (
    <svg {...iconProps}>
      <rect x="2.5" y="6.5" width="19" height="11" rx="1.5" />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9.5v5M18 9.5v5" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
      <circle cx="6.5" cy="17.5" r="1.6" />
      <circle cx="17" cy="17.5" r="1.6" />
    </svg>
  );
}

function ExchangeIcon() {
  return (
    <svg {...iconProps} className="rtl:-scale-x-100">
      <path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5" />
    </svg>
  );
}
