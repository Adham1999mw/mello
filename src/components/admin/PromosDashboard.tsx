import { useCallback, useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import { formatNumber, formatPrice } from "@/components/product/formatPrice";
import { Button, Sheet, Typography, cn, toast } from "@/components/ui";
import { dateLocale } from "@/i18n/intl";
import { useTranslation } from "@/i18n/useTranslation";
import {
  deletePromoCode,
  errorKey,
  listPromoCodes,
  savePromoCode,
  setPromoActive,
  type AdminPromo,
  type PromoInput,
} from "@/lib/admin/api";
import { useAdminError } from "./useAdminError";

type PromoState = "active" | "scheduled" | "expired" | "used_up" | "off";

/** Where a code stands now (the same checks the database makes when a customer uses it). */
function promoState(p: AdminPromo, now = Date.now()): PromoState {
  if (!p.is_active) return "off";
  if (p.starts_at && now < Date.parse(p.starts_at)) return "scheduled";
  if (p.ends_at && now >= Date.parse(p.ends_at)) return "expired";
  if (p.max_uses != null && p.uses >= p.max_uses) return "used_up";
  return "active";
}

/**
 * /admin/promos/: promo codes.
 *   Each code: the code, what it takes off (10% / EGP 100), how often it was used (12 / 100),
 *   its limits (minimum order, per customer, cap) and dates, a status (Active, Scheduled,
 *   Expired, Used up, Off), an on/off switch, Edit and Delete (only while nobody used it).
 *   "New code" / Edit open the form in a sheet.
 * The discount is worked out by the database (promo_quote), at the bag and at the order.
 */
export default function PromosDashboard() {
  const { t } = useTranslation();
  const toMessage = useAdminError();
  const [promos, setPromos] = useState<AdminPromo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminPromo | "new" | null>(null);

  const load = useCallback(async () => {
    try {
      setPromos(await listPromoCodes());
      setError(null);
    } catch (e) {
      setError(toMessage(e));
    }
  }, [toMessage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <Typography variant="h1" color="burgundy">
            {t("admin.promos.title")}
          </Typography>
          <Typography variant="bodySm" color="muted" className="max-w-[640px]">
            {t("admin.promos.help")}
          </Typography>
        </div>
        <Button fullWidth="mobile" onClick={() => setEditing("new")}>
          {t("admin.promos.add")}
        </Button>
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {!promos && !error && (
        <div className="flex justify-center py-10">
          <CircularProgress />
        </div>
      )}
      {promos && promos.length === 0 && (
        <Typography color="muted" className="py-10 text-center">
          {t("admin.promos.empty")}
        </Typography>
      )}
      {promos && promos.length > 0 && (
        <ul className="flex flex-col gap-2">
          {promos.map((p) => (
            <li key={p.id}>
              <PromoCard promo={p} onEdit={() => setEditing(p)} onChanged={load} />
            </li>
          ))}
        </ul>
      )}

      <PromoForm promo={editing} onClose={() => setEditing(null)} onSaved={load} />
    </div>
  );
}

function PromoCard({ promo, onEdit, onChanged }: { promo: AdminPromo; onEdit: () => void; onChanged: () => Promise<void> }) {
  const { t, locale } = useTranslation();
  const toMessage = useAdminError();
  const [busy, setBusy] = useState(false);
  const state = promoState(promo);
  const n = (v: number) => formatNumber(v, locale);
  const day = (iso: string) => new Date(iso).toLocaleString(dateLocale(locale), { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  const off = promo.kind === "percent" ? `${n(promo.value)}%` : formatPrice(promo.value, locale);
  const details = [
    promo.min_order != null && t("admin.promos.minShort", { amount: formatPrice(promo.min_order, locale) }),
    promo.kind === "percent" && promo.max_discount != null && t("admin.promos.capShort", { amount: formatPrice(promo.max_discount, locale) }),
    t("admin.promos.perCustomerShort", { count: n(promo.per_customer) }),
    promo.starts_at && t("admin.promos.from", { date: day(promo.starts_at) }),
    promo.ends_at && t("admin.promos.until", { date: day(promo.ends_at) }),
  ].filter(Boolean);
  const tone: Record<PromoState, string> = {
    active: "bg-success/15 text-success",
    scheduled: "bg-champagne text-burgundy",
    expired: "bg-ink/[0.08] text-ink-muted",
    used_up: "bg-ink/[0.08] text-ink-muted",
    off: "bg-ink/[0.08] text-ink-muted",
  };

  async function run(task: () => Promise<void>, done?: string) {
    setBusy(true);
    try {
      await task();
      await onChanged();
      if (done) toast.success({ title: done });
    } catch (e) {
      toast.info({ title: errorKey(e) === "inUse" ? t("admin.promos.usedNoDelete") : toMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col gap-3 rounded-brand bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Typography variant="subtitle" as="span" dir="ltr" className="font-medium tracking-wider">
            {promo.code}
          </Typography>
          <Typography variant="note" as="span" className={cn("rounded-brand px-2 py-1", tone[state])}>
            {t(`admin.promos.status.${state}`)}
          </Typography>
        </div>
        <Typography variant="bodySm" color="wine" className="font-medium">
          {t("admin.promos.off", { value: off })}
        </Typography>
        <Typography variant="caption" color="muted">
          {promo.max_uses != null
            ? t("admin.promos.uses", { used: n(promo.uses), max: n(promo.max_uses) })
            : t("admin.promos.usesNoLimit", { used: n(promo.uses) })}
        </Typography>
        <Typography variant="caption" color="muted">
          {details.join(" · ")}
        </Typography>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FormControlLabel
          control={<Switch checked={promo.is_active} disabled={busy} onChange={(e) => run(() => setPromoActive(promo.id, e.target.checked))} />}
          label={t("admin.promos.active")}
          sx={{ minHeight: 44, m: 0 }}
        />
        <Button variant="outline" size="sm" onClick={onEdit} disabled={busy}>
          {t("admin.promos.edit")}
        </Button>
        {promo.uses === 0 && (
          <Button
            variant="text"
            tone="danger"
            size="sm"
            disabled={busy}
            onClick={() => {
              if (!window.confirm(t("admin.promos.confirmDelete", { code: promo.code }))) return;
              run(() => deletePromoCode(promo.id), t("admin.promos.deleted"));
            }}
          >
            {t("admin.promos.delete")}
          </Button>
        )}
      </div>
    </article>
  );
}

type FormState = {
  code: string;
  kind: "percent" | "amount";
  value: string;
  max_discount: string;
  min_order: string;
  max_uses: string;
  per_customer: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
};

/** ISO → the value of a datetime-local field (local time), and back. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const num = (v: string) => (v.trim() === "" ? null : Number(v));
const decimal = (v: string) => v.replace(/[^\d.]/g, "").slice(0, 10);
const whole = (v: string) => v.replace(/\D/g, "").slice(0, 7);

function PromoForm({ promo, onClose, onSaved }: { promo: AdminPromo | "new" | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const { t } = useTranslation();
  const toMessage = useAdminError();
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = promo && promo !== "new" ? promo : null;

  // A fresh form each time the sheet opens.
  useEffect(() => {
    if (!promo) return;
    const p = promo === "new" ? null : promo;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      code: p?.code ?? "",
      kind: p?.kind ?? "percent",
      value: p ? String(p.value) : "",
      max_discount: p?.max_discount != null ? String(p.max_discount) : "",
      min_order: p?.min_order != null ? String(p.min_order) : "",
      max_uses: p?.max_uses != null ? String(p.max_uses) : "",
      per_customer: String(p?.per_customer ?? 1),
      starts_at: toLocalInput(p?.starts_at ?? null),
      ends_at: toLocalInput(p?.ends_at ?? null),
      is_active: p?.is_active ?? true,
    });
    setError(null);
  }, [promo]);

  const set = (patch: Partial<FormState>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const value = form ? Number(form.value) : 0;
  const valid =
    !!form &&
    /^[A-Z0-9_-]{3,32}$/.test(form.code) &&
    form.value !== "" &&
    value > 0 &&
    (form.kind === "amount" || value <= 100) &&
    Number(form.per_customer) > 0 &&
    (!form.max_uses || Number(form.max_uses) > 0) &&
    (!form.starts_at || !form.ends_at || form.ends_at > form.starts_at);

  async function save() {
    if (!form || !valid) {
      setError(t("admin.promos.invalid"));
      return;
    }
    setSaving(true);
    setError(null);
    const input: PromoInput = {
      id: editing?.id,
      code: form.code,
      kind: form.kind,
      value,
      max_discount: form.kind === "percent" ? num(form.max_discount) : null,
      min_order: num(form.min_order),
      max_uses: num(form.max_uses),
      per_customer: Number(form.per_customer),
      starts_at: fromLocalInput(form.starts_at),
      ends_at: fromLocalInput(form.ends_at),
      is_active: form.is_active,
    };
    try {
      await savePromoCode(input);
      await onSaved();
      toast.success({ title: t("admin.promos.saved", { code: form.code }) });
      onClose();
    } catch (e) {
      setError(toMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={promo !== null}
      onClose={onClose}
      onExited={() => setForm(null)}
      title={editing ? t("admin.promos.edit") : t("admin.promos.add")}
      titleId="promo-form-title"
      footer={
        <Button shape="field" fullWidth loading={saving} disabled={!form} onClick={save}>
          {t("admin.promos.save")}
        </Button>
      }
    >
      {form && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-col gap-4"
        >
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label={t("admin.promos.code")}
            placeholder="SAVE10"
            value={form.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32) })}
            helperText={t("admin.promos.codeHelp")}
            required
            slotProps={{ htmlInput: { dir: "ltr", autoCapitalize: "characters", spellCheck: false } }}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <TextField select label={t("admin.promos.kind")} value={form.kind} onChange={(e) => set({ kind: e.target.value as FormState["kind"] })}>
              <MenuItem value="percent">{t("admin.promos.percent")}</MenuItem>
              <MenuItem value="amount">{t("admin.promos.amount")}</MenuItem>
            </TextField>
            <TextField
              label={form.kind === "percent" ? t("admin.promos.valuePercent") : t("admin.promos.valueAmount")}
              placeholder={form.kind === "percent" ? "10" : "100"}
              value={form.value}
              onChange={(e) => set({ value: decimal(e.target.value) })}
              required
              error={form.kind === "percent" && value > 100}
              slotProps={{ htmlInput: { inputMode: "decimal", dir: "ltr" } }}
            />
            {form.kind === "percent" && (
              <TextField
                label={t("admin.promos.maxDiscount")}
                placeholder="300"
                value={form.max_discount}
                onChange={(e) => set({ max_discount: decimal(e.target.value) })}
                helperText={t("admin.promos.maxDiscountHelp")}
                slotProps={{ htmlInput: { inputMode: "decimal", dir: "ltr" } }}
              />
            )}
            <TextField
              label={t("admin.promos.minOrder")}
              placeholder="1000"
              value={form.min_order}
              onChange={(e) => set({ min_order: decimal(e.target.value) })}
              helperText={t("admin.promos.minOrderHelp")}
              slotProps={{ htmlInput: { inputMode: "decimal", dir: "ltr" } }}
            />
            <TextField
              label={t("admin.promos.maxUses")}
              placeholder="100"
              value={form.max_uses}
              onChange={(e) => set({ max_uses: whole(e.target.value) })}
              helperText={t("admin.promos.maxUsesHelp")}
              slotProps={{ htmlInput: { inputMode: "numeric", dir: "ltr" } }}
            />
            <TextField
              label={t("admin.promos.perCustomer")}
              placeholder="1"
              value={form.per_customer}
              onChange={(e) => set({ per_customer: whole(e.target.value) })}
              required
              slotProps={{ htmlInput: { inputMode: "numeric", dir: "ltr" } }}
            />
            <TextField
              type="datetime-local"
              label={t("admin.promos.startsAt")}
              value={form.starts_at}
              onChange={(e) => set({ starts_at: e.target.value })}
              helperText={t("admin.promos.datesHelp")}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { dir: "ltr" } }}
            />
            <TextField
              type="datetime-local"
              label={t("admin.promos.endsAt")}
              value={form.ends_at}
              onChange={(e) => set({ ends_at: e.target.value })}
              error={!!form.starts_at && !!form.ends_at && form.ends_at <= form.starts_at}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { dir: "ltr" } }}
            />
          </div>
          <FormControlLabel
            control={<Switch checked={form.is_active} onChange={(e) => set({ is_active: e.target.checked })} />}
            label={t("admin.promos.active")}
            sx={{ minHeight: 44, m: 0 }}
          />
        </form>
      )}
    </Sheet>
  );
}
