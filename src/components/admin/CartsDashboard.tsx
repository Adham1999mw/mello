import { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { Button, Typography, cn } from "@/components/ui";
import { dateLocale } from "@/i18n/intl";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { listAdminCarts, type AdminCart } from "@/lib/admin/api";
import { formatPhone, phoneDigits } from "@/lib/auth/form";
import { productImageUrl, productPath } from "@/lib/catalog/products";
import { useAdminError } from "./useAdminError";

const PAGE_SIZE = 20;

/**
 * /admin/carts/: every customer with pieces in their bag right now, the most recently changed
 * first. Each card: name, email, phone, default address area, last change, pieces and the bag
 * total; open it for the pieces (photo, name, color, size, quantity, price, stock) and to call,
 * WhatsApp or email her. Search by name, email or phone.
 * Read only, and every number is the database's (admin_carts): nothing is added up here.
 */
export default function CartsDashboard() {
  const { t, locale } = useTranslation();
  const toMessage = useAdminError();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: AdminCart[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  const load = useCallback(async () => {
    try {
      setData(await listAdminCarts({ search: query, page, pageSize: PAGE_SIZE }));
      setError(null);
    } catch (e) {
      setError(toMessage(e));
    }
  }, [query, page, toMessage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Typography variant="h1" color="burgundy">
            {t("admin.carts.title")}
          </Typography>
          <Typography variant="bodySm" color="muted">
            {t("admin.carts.help")}
          </Typography>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          {t("admin.orders.refresh")}
        </Button>
      </div>

      <TextField
        type="search"
        label={t("admin.carts.search")}
        placeholder={t("admin.carts.searchPlaceholder")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        fullWidth
      />

      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && (
        <div className="flex justify-center py-10">
          <CircularProgress />
        </div>
      )}
      {data && data.items.length === 0 && (
        <Typography color="muted" className="py-10 text-center">
          {t("admin.carts.empty")}
        </Typography>
      )}

      {data && data.items.length > 0 && (
        <>
          <Typography variant="bodySm" color="muted">
            {t("admin.carts.total", { count: formatNumber(data.total, locale) })}
          </Typography>
          <ul className="flex flex-col gap-2">
            {data.items.map((cart) => (
              <li key={cart.userId}>
                <CartCard cart={cart} />
              </li>
            ))}
          </ul>
        </>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-between gap-2 pt-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t("admin.list.prev")}
          </Button>
          <Typography variant="bodySm" color="muted" as="span">
            {t("admin.list.pageOf", { page, pages })}
          </Typography>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t("admin.list.next")}
          </Button>
        </div>
      )}
    </div>
  );
}

function CartCard({ cart }: { cart: AdminCart }) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const date = (iso: string) =>
    new Date(iso).toLocaleString(dateLocale(locale), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const name = cart.name || t("admin.carts.noName");
  const phone = cart.phone ? phoneDigits(cart.phone) : null;
  const place = cart.area && cart.governorate ? `${cart.area[locale]}${locale === "ar" ? "، " : ", "}${cart.governorate[locale]}` : null;
  const listId = `cart-${cart.userId}`;

  return (
    <article className="flex flex-col rounded-brand bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t("admin.carts.open", { name })}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 p-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] md:items-center"
      >
        <span className="flex min-w-0 flex-col">
          <Typography variant="subtitle" as="span" className="truncate">
            {name}
          </Typography>
          <Typography variant="caption" color="muted" className="truncate">
            <bdi dir="ltr">{cart.email}</bdi>
          </Typography>
        </span>
        <span className="flex flex-col items-end md:order-last">
          <Typography variant="bodySm" as="span" className="font-medium tabular-nums">
            {formatPrice(cart.itemsTotal, locale)}
          </Typography>
          <Typography variant="caption" color="muted">
            {t("admin.carts.pieces", { count: formatNumber(cart.pieces, locale) })}
          </Typography>
        </span>
        <span className="col-span-2 flex flex-col md:col-span-1">
          <Typography variant="caption" color="muted">
            {phone ? <bdi dir="ltr">+20 {formatPhone(phone)}</bdi> : t("admin.carts.noPhone")}
          </Typography>
          <Typography variant="caption" color="muted">
            {place ?? t("admin.carts.noAddress")}
          </Typography>
        </span>
        <span className="col-span-2 flex items-center justify-between gap-3 md:col-span-1">
          <Typography variant="caption" color="muted">
            {t("admin.carts.lastChanged", { date: date(cart.lastChangedAt) })}
          </Typography>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={cn("shrink-0 transition-transform", open && "rotate-180")}>
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div id={listId} className="flex flex-col gap-4 border-t border-ink/[0.08] p-4">
          <div className="flex flex-wrap gap-2">
            {phone && (
              <>
                <Button href={`tel:+20${phone}`} variant="outline" size="sm">
                  {t("admin.carts.call")}
                </Button>
                <Button href={`https://wa.me/20${phone}`} target="_blank" rel="noopener noreferrer" variant="outline" size="sm">
                  {t("admin.carts.whatsapp")}
                </Button>
              </>
            )}
            {cart.email && (
              <Button href={`mailto:${cart.email}`} variant="outline" size="sm">
                {t("admin.carts.email")}
              </Button>
            )}
          </div>

          <ul className="flex flex-col gap-3">
            {cart.items.map((item) => {
              const img = productImageUrl(item.image_url);
              const over = item.available && item.quantity > item.stock;
              return (
                <li key={item.sku} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail
                    <img src={img} alt="" width={48} height={64} className={cn("h-16 w-12 object-cover", !item.available && "opacity-40")} />
                  ) : (
                    <span className="h-16 w-12 bg-leather" />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <a
                      href={localePath(locale, productPath(item.product_slug, undefined, item.size))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-ink underline-offset-4 hover:underline"
                    >
                      {locale === "ar" ? item.name_ar : item.name_en}
                    </a>
                    <Typography variant="caption" color="muted">
                      {locale === "ar" ? item.color_ar : item.color_en} · {item.size} · <bdi dir="ltr">{item.sku}</bdi>
                    </Typography>
                    <Typography variant="caption" color="muted">
                      {formatNumber(item.quantity, locale)} × {formatPrice(item.price, locale)} · {t("admin.carts.added", { date: date(item.added_at) })}
                    </Typography>
                    {!item.available ? (
                      <Typography variant="caption" color="danger">
                        {t("admin.carts.unavailable")}
                      </Typography>
                    ) : (
                      over && (
                        <Typography variant="caption" color="wine">
                          {t("admin.carts.overStock", { count: formatNumber(item.stock, locale) })}
                        </Typography>
                      )
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-1 border-t border-ink/10 pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <Typography variant="bodySm" as="span" className="font-medium">
                {t("admin.carts.bagTotal")}
              </Typography>
              <Typography variant="subtitle" as="span" className="tabular-nums">
                {formatPrice(cart.itemsTotal, locale)}
              </Typography>
            </div>
            <Typography variant="caption" color="muted">
              {t("admin.carts.totalNote")}
            </Typography>
          </div>
        </div>
      )}
    </article>
  );
}
