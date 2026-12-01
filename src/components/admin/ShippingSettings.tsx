import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import Snackbar from "@mui/material/Snackbar";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import { Button, Typography } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import {
  deleteArea,
  listShippingZones,
  saveArea,
  setGovernorateActive,
  setGovernorateFee,
  type AdminArea,
  type AdminGovernorate,
} from "@/lib/admin/api";
import { useAdminError } from "./useAdminError";

/**
 * /admin/shipping/: where we deliver and what it costs.
 *   Each governorate: on/off ("We deliver here"), one fee for all its areas, and its areas.
 *   Each area: Arabic and English name, delivery fee (EGP), on/off, Save, Delete. "Add area".
 * The customer picks governorate → area in the address form; the bag adds that area's fee
 * (free when every piece in the bag has free shipping: product form → Free shipping).
 */
export default function ShippingSettings() {
  const { t, locale } = useTranslation();
  const toMessage = useAdminError();
  const [zones, setZones] = useState<AdminGovernorate[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    listShippingZones()
      .then((data) => active && setZones(data))
      .catch((e) => active && setLoadError(toMessage(e)));
    return () => {
      active = false;
    };
  }, [toMessage]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!zones || !q) return zones ?? [];
    return zones.filter(
      (g) =>
        g.name_en.toLowerCase().includes(q) ||
        g.name_ar.includes(q) ||
        g.areas.some((a) => a.name_en.toLowerCase().includes(q) || a.name_ar.includes(q)),
    );
  }, [zones, search]);

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!zones) {
    return (
      <div className="flex justify-center py-16">
        <CircularProgress />
      </div>
    );
  }

  const replaceZone = (id: number, change: (g: AdminGovernorate) => AdminGovernorate) =>
    setZones((list) => list?.map((g) => (g.id === id ? change(g) : g)) ?? list);

  async function run(task: () => Promise<void>, done: string) {
    setError(null);
    try {
      await task();
      setNotice(done);
    } catch (e) {
      setError(toMessage(e));
    }
  }

  return (
    <div className="grid max-w-[900px] gap-5">
      <div className="grid gap-2">
        <Typography variant="h1">{t("admin.shipping.title")}</Typography>
        <Typography variant="bodySm" color="muted">
          {t("admin.shipping.intro")}
        </Typography>
      </div>

      <TextField
        label={t("admin.shipping.search")}
        placeholder={t("admin.ph.areaSearch")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        size="small"
        fullWidth
      />

      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <ul className="grid gap-3">
        {shown.map((g) => {
          const isOpen = open === g.id || search.trim() !== "";
          const name = locale === "ar" ? g.name_ar : g.name_en;
          const fees = g.areas.map((a) => a.shipping_fee);
          const range = fees.length ? (Math.min(...fees) === Math.max(...fees) ? `${fees[0]}` : `${Math.min(...fees)}–${Math.max(...fees)}`) : "–";
          return (
            <li key={g.id} className="rounded-field border border-ink/[0.08] bg-white">
              <button
                type="button"
                onClick={() => setOpen(isOpen && open === g.id ? null : g.id)}
                aria-expanded={isOpen}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 text-start"
              >
                <span className="grid">
                  <Typography variant="subtitle" as="span">
                    {name}
                  </Typography>
                  <Typography variant="caption" color={g.is_active ? "muted" : "danger"}>
                    {g.is_active
                      ? t("admin.shipping.summary", { count: String(g.areas.length), fee: range })
                      : t("admin.shipping.off")}
                  </Typography>
                </span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={isOpen ? "rotate-180" : ""}>
                  <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {isOpen && (
                <div className="grid gap-4 border-t border-ink/[0.08] p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <FormControlLabel
                      control={
                        <Switch
                          checked={g.is_active}
                          onChange={(e) => {
                            const value = e.target.checked;
                            run(async () => {
                              await setGovernorateActive(g.id, value);
                              replaceZone(g.id, (z) => ({ ...z, is_active: value }));
                            }, t("admin.shipping.saved"));
                          }}
                        />
                      }
                      label={t("admin.shipping.deliverHere")}
                      sx={{ minHeight: 44, m: 0 }}
                    />
                    {g.areas.length > 0 && (
                      <FeeForAll
                        onApply={(fee) =>
                          run(async () => {
                            await setGovernorateFee(g.id, fee);
                            replaceZone(g.id, (z) => ({ ...z, areas: z.areas.map((a) => ({ ...a, shipping_fee: fee })) }));
                          }, t("admin.shipping.saved"))
                        }
                      />
                    )}
                  </div>

                  {g.areas.length === 0 && (
                    <Typography variant="bodySm" color="muted">
                      {t("admin.shipping.noAreas")}
                    </Typography>
                  )}

                  <ul className="grid gap-3">
                    {g.areas.map((area) => (
                      <li key={area.id}>
                        <AreaRow
                          area={area}
                          onSave={(input) =>
                            run(async () => {
                              const saved = await saveArea({ ...input, id: area.id, governorate_id: g.id });
                              replaceZone(g.id, (z) => ({ ...z, areas: z.areas.map((a) => (a.id === area.id ? saved : a)) }));
                            }, t("admin.shipping.saved"))
                          }
                          onDelete={() =>
                            run(async () => {
                              await deleteArea(area.id);
                              replaceZone(g.id, (z) => ({ ...z, areas: z.areas.filter((a) => a.id !== area.id) }));
                            }, t("admin.shipping.deleted"))
                          }
                        />
                      </li>
                    ))}
                  </ul>

                  <AreaRow
                    key={`new-${g.areas.length}`}
                    isNew
                    onSave={(input) =>
                      run(async () => {
                        const saved = await saveArea({ ...input, governorate_id: g.id });
                        replaceZone(g.id, (z) => ({ ...z, areas: [...z.areas, saved] }));
                      }, t("admin.shipping.added"))
                    }
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Snackbar open={Boolean(notice)} autoHideDuration={2500} onClose={() => setNotice(null)} message={notice} />
    </div>
  );
}

type AreaFields = { name_ar: string; name_en: string; shipping_fee: number; is_active: boolean };

/** One area's fields. `isNew`: the empty "Add area" row. */
function AreaRow({
  area,
  isNew = false,
  onSave,
  onDelete,
}: {
  area?: AdminArea;
  isNew?: boolean;
  onSave: (fields: AreaFields) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const initial = { name_ar: area?.name_ar ?? "", name_en: area?.name_en ?? "", fee: area ? String(area.shipping_fee) : "", is_active: area?.is_active ?? true };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const fee = Number(form.fee);
  const valid = form.name_ar.trim() !== "" && form.name_en.trim() !== "" && form.fee !== "" && Number.isFinite(fee) && fee >= 0;

  async function save() {
    if (!valid) return;
    setBusy(true);
    try {
      await onSave({ name_ar: form.name_ar, name_en: form.name_en, shipping_fee: Math.round(fee * 100) / 100, is_active: form.is_active });
      if (isNew) setForm({ name_ar: "", name_en: "", fee: "", is_active: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`grid gap-3 rounded-[10px] p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_auto_auto] md:items-center ${
        isNew ? "border border-dashed border-ink/25" : "bg-ivory"
      }`}
    >
      <TextField size="small" label={t("admin.shipping.nameAr")} placeholder={t("admin.ph.areaAr")} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} slotProps={{ htmlInput: { dir: "rtl", maxLength: 80 } }} />
      <TextField size="small" label={t("admin.shipping.nameEn")} placeholder={t("admin.ph.areaEn")} value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} slotProps={{ htmlInput: { dir: "ltr", maxLength: 80 } }} />
      <TextField
        size="small"
        label={t("admin.shipping.fee")}
        placeholder={t("admin.ph.fee")}
        value={form.fee}
        onChange={(e) => setForm({ ...form, fee: e.target.value.replace(/[^\d.]/g, "").slice(0, 8) })}
        slotProps={{ htmlInput: { inputMode: "decimal", dir: "ltr" } }}
      />
      <FormControlLabel
        control={<Switch checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />}
        label={t("admin.shipping.active")}
        sx={{ minHeight: 44, m: 0 }}
      />
      <div className="flex gap-2">
        <Button size="sm" variant={isNew ? "outline" : "solid"} disabled={!dirty || !valid || busy} onClick={save}>
          {isNew ? t("admin.shipping.add") : t("admin.shipping.save")}
        </Button>
        {onDelete && (
          <Button
            size="sm"
            variant="text"
            tone="danger"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(t("admin.shipping.confirmDelete"))) return;
              setBusy(true);
              try {
                await onDelete();
              } finally {
                setBusy(false);
              }
            }}
          >
            {t("admin.shipping.delete")}
          </Button>
        )}
      </div>
    </div>
  );
}

/** "Same fee for all areas": a fee field and Apply. */
function FeeForAll({ onApply }: { onApply: (fee: number) => Promise<void> }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const fee = Number(value);
  const ok = value !== "" && Number.isFinite(fee) && fee >= 0;
  return (
    <div className="flex items-center gap-2">
      <TextField
        size="small"
        label={t("admin.shipping.feeAll")}
        placeholder={t("admin.ph.fee")}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))}
        slotProps={{ htmlInput: { inputMode: "decimal", dir: "ltr" } }}
        sx={{ width: 170 }}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={!ok}
        onClick={async () => {
          await onApply(Math.round(fee * 100) / 100);
          setValue("");
        }}
      >
        {t("admin.shipping.apply")}
      </Button>
    </div>
  );
}
