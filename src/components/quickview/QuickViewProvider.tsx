import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/router";
import QuickView from "./QuickView";

type QuickViewApi = {
  /** Opens Quick view on a product (and color, e.g. the one picked on the card). */
  open: (slug: string, color?: string | null) => void;
};

const QuickViewContext = createContext<QuickViewApi>({ open: () => {} });

/**
 * One Quick view for the whole site (mounted in _app). Any card or carousel opens it:
 *
 *   const quickView = useQuickView();
 *   <button onClick={() => quickView.open(product.slug, pickedColor)}>Quick view</button>
 */
export function useQuickView() {
  return useContext(QuickViewContext);
}

export default function QuickViewProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  // `target`: the product in the sheet (kept while it slides closed). `open`: shown or closing.
  const [target, setTarget] = useState<{ slug: string; color: string | null; key: number } | null>(null);
  const [open, setOpen] = useState(false);

  const openQuickView = useCallback((slug: string, color: string | null = null) => {
    setTarget({ slug, color, key: Date.now() });
    // Mount closed, then open on the next frame so the sheet slides in (see ui/Sheet).
    requestAnimationFrame(() => setOpen(true));
  }, []);

  // "View full details" (or any link) leaves the page: close the sheet.
  useEffect(() => {
    const close = () => setOpen(false);
    router.events.on("routeChangeStart", close);
    return () => router.events.off("routeChangeStart", close);
  }, [router.events]);

  const api = useMemo(() => ({ open: openQuickView }), [openQuickView]);

  return (
    <QuickViewContext.Provider value={api}>
      {children}
      {target && (
        <QuickView
          // A new product (or the same one again) starts fresh: first photo, its default size.
          key={target.key}
          slug={target.slug}
          color={target.color}
          open={open}
          onClose={() => setOpen(false)}
          onExited={() => setTarget(null)}
        />
      )}
    </QuickViewContext.Provider>
  );
}
