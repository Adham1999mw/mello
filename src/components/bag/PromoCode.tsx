import { useState } from "react";
import { formatPrice } from "@/components/product/formatPrice";
import { Button, FieldMessage, TextField, Typography, cn } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import type { CartPromo } from "@/lib/cart/types";
import { promoErrorCode, useApplyPromoMutation, useRemovePromoMutation } from "@/store/services/cart";

/**
 * The promo code section: its own card (bag: under "Deliver to"; checkout: after Payment),
 * apart from the order summary, which only shows the discount row.
 *   No code:  the field + Apply. A code that can't be used says why.
 *   A code:   "SAVE10 applied · EGP 100 off" and Remove. When it doesn't apply right now
 *             (e.g. the bag is under its minimum), it says why instead.
 * The code is kept on the server and the discount is worked out there (POST / DELETE
 * /api/cart/promo/); the bag then loads again with it. Nothing is worked out here.
 */
export default function PromoCode({
  promo,
  disabled = false,
  className,
}: {
  promo: CartPromo | null;
  disabled?: boolean;
  /** Layout only. */
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <section aria-labelledby="promo-title" className={cn("flex flex-col gap-4 rounded-field border border-ink/10 bg-white p-5 md:p-6", className)}>
      <Typography variant="eyebrow" color="wine" as="h2" id="promo-title" className="flex items-center gap-2">
        <TagIcon />
        {t("bag.promo.title")}
      </Typography>
      <PromoBody promo={promo} disabled={disabled} />
    </section>
  );
}

function PromoBody({ promo, disabled }: { promo: CartPromo | null; disabled: boolean }) {
  const { t, locale } = useTranslation();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [apply, applying] = useApplyPromoMutation();
  const [remove, removing] = useRemovePromoMutation();

  async function submit() {
    const value = code.trim();
    if (!value) return;
    setError(null);
    try {
      await apply(value).unwrap();
      setCode("");
    } catch (e) {
      const c = promoErrorCode(e);
      setError(t(c === "server_error" || c === "method_not_allowed" ? "bag.promo.error.other" : `bag.promo.error.${c}`));
    }
  }

  if (promo) {
    const works = !promo.reason;
    // "SAVE10 applied": the code reads left to right inside the sentence, also in Arabic.
    const [before, after] = t("bag.promo.applied").split("{code}");
    return (
      <div className={cn("flex items-start gap-3 rounded-field px-4 py-3", works ? "bg-wine/[0.06]" : "bg-ink/[0.04]")}>
        <TagIcon className={cn("mt-0.5 shrink-0", works ? "text-wine" : "text-ink-muted")} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Typography variant="bodySm" as="span" className="font-medium">
            {works ? (
              <>
                {before}
                <bdi dir="ltr">{promo.code}</bdi>
                {after}
              </>
            ) : (
              <bdi dir="ltr">{promo.code}</bdi>
            )}
          </Typography>
          <Typography variant="caption" color={works ? "wine" : "muted"}>
            {works
              ? t("bag.promo.off", { amount: formatPrice(promo.discount, locale) })
              : promo.reason === "min_order" && promo.minOrder != null
                ? t("bag.promo.reason.min_order", { amount: formatPrice(promo.minOrder, locale) })
                : t(`bag.promo.reason.${promo.reason ?? "inactive"}`)}
          </Typography>
        </div>
        <Button
          variant="text"
          size="sm"
          onClick={() => remove()}
          loading={removing.isLoading}
          disabled={disabled}
          aria-label={t("bag.promo.removeLabel", { code: promo.code })}
          className="-my-2 -me-3"
        >
          {t("bag.promo.remove")}
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex flex-col gap-2"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <TextField
          label={t("bag.promo.label")}
          placeholder={t("bag.promo.placeholder")}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 32))}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          ltr
          invalid={Boolean(error)}
        />
        <Button type="submit" variant="outline" shape="field" loading={applying.isLoading} disabled={!code.trim() || disabled}>
          {t("bag.promo.apply")}
        </Button>
      </div>
      {error && <FieldMessage tone="error">{error}</FieldMessage>}
    </form>
  );
}

function TagIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={className}>
      <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.2 6.2a1.4 1.4 0 0 1-2 0z" strokeLinejoin="round" />
      <circle cx="8" cy="8" r="1.4" />
    </svg>
  );
}
