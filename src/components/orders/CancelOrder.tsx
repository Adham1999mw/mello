import { useState } from "react";
import { Button, Sheet, Typography, toast } from "@/components/ui";
import { formatPrice } from "@/components/product/formatPrice";
import { useTranslation } from "@/i18n/useTranslation";
import type { Order } from "@/lib/orders/types";
import { orderErrorCode, useCancelOrderMutation } from "@/store/services/orders";

/**
 * "Cancel order" on her order page, only while the order is still "placed" (order.canCancel:
 * before the store confirms it). Asks first in a sheet (bottom sheet on phones, a card from md),
 * then POST /api/orders/:number/cancel/. The database cancels it, puts the pieces back in stock
 * and gives back the promo code use; the order and the list load again with the new status.
 *
 * If the store confirmed it in the meantime (409 not_cancellable), she is told to message us
 * instead, and the page shows the order as it is now.
 */
export default function CancelOrder({ order, className }: { order: Order; className?: string }) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelOrder, { isLoading }] = useCancelOrderMutation();

  if (!order.canCancel) return null;

  function close() {
    if (isLoading) return;
    setOpen(false);
    setError(null);
  }

  async function confirm() {
    setError(null);
    try {
      await cancelOrder({ number: order.number }).unwrap();
      setOpen(false);
      toast.success({ title: t("orders.cancel.done"), message: t("orders.cancel.doneBody") });
    } catch (e) {
      const code = orderErrorCode(e);
      if (code === "not_cancellable") {
        setOpen(false);
        toast.info({ title: t("orders.cancel.tooLate"), message: t("orders.cancel.tooLateBody") });
      } else {
        setError(t("orders.cancel.error"));
      }
    }
  }

  return (
    <>
      <Button
        variant="outline"
        tone="danger"
        shape="field"
        size="sm"
        fullWidth="mobile"
        onClick={() => setOpen(true)}
        className={className}
      >
        {t("orders.cancel.button")}
      </Button>

      <Sheet
        open={open}
        onClose={close}
        title={t("orders.cancel.title", { number: order.number })}
        titleId="cancel-order-title"
        footer={
          // Phones: the main action last, nearest the thumb. From md: side by side.
          <div className="grid gap-2 md:flex md:flex-row-reverse md:justify-start">
            <Button tone="danger" shape="field" fullWidth="mobile" onClick={confirm} loading={isLoading}>
              {t("orders.cancel.confirm")}
            </Button>
            <Button variant="text" tone="ink" shape="field" fullWidth="mobile" onClick={close} disabled={isLoading} autoFocus>
              {t("orders.cancel.keep")}
            </Button>
          </div>
        }
      >
        <div className="grid gap-3">
          <Typography variant="body" className="text-pretty">
            {t("orders.cancel.body", { total: formatPrice(order.total, locale) })}
          </Typography>
          {order.promoCode && (
            <Typography variant="bodySm" color="muted" className="text-pretty">
              {t("orders.cancel.promo", { code: order.promoCode })}
            </Typography>
          )}
          {error && (
            <Typography variant="bodySm" color="danger" role="alert">
              {error}
            </Typography>
          )}
        </div>
      </Sheet>
    </>
  );
}
