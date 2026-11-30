import Link from "next/link";
import { cn } from "@/components/ui";
import { formatNumber } from "@/components/product/formatPrice";
import { localePath } from "@/i18n/static";
import { useTranslation } from "@/i18n/useTranslation";
import { useBag } from "@/store/hooks";

// The bag in the site header: the bag icon, and how many pieces are in it in a small dot.
// Takes the header's text color (cream on the homepage hero, burgundy on the ivory bar).
// The count dot is burgundy with cream digits on the ivory bar, and cream with burgundy digits
// on the hero (`onDark`), so it always stands out.
export default function HeaderBag({ onDark = false }: { onDark?: boolean }) {
  const { t, locale } = useTranslation();
  const { ready, count } = useBag();
  const label = ready && count > 0 ? t("nav.bagCount", { count: formatNumber(count, locale) }) : t("nav.bag");

  return (
    <Link
      href={localePath(locale, "/bag")}
      aria-label={label}
      className="relative -mx-0.5 -my-[11px] flex size-11 items-center justify-center hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
    >
      <BagIcon />
      {ready && count > 0 && <BagCount count={count} onDark={onDark} className="top-1.5 end-0.5" />}
    </Link>
  );
}

/** The bag icon, 22px, in the current color. Shared with the phone tab bar. */
export function BagIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M5.5 8.5h13l-1 12h-11z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    </svg>
  );
}

/**
 * A small round count on the bag icon ("9+" above 9). Hidden from screen readers: the link says it.
 * `className` places it (it is `absolute`).
 */
export function BagCount({ count, onDark = false, className = "" }: { count: number; onDark?: boolean; className?: string }) {
  const { locale } = useTranslation();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute grid h-[17px] min-w-[17px] place-items-center rounded-full px-1",
        "text-[10px] leading-none font-medium tabular-nums transition-colors duration-500",
        onDark ? "bg-champagne text-burgundy-deep" : "bg-burgundy text-champagne",
        className,
      )}
    >
      <span>
        {count > 9 ? `${formatNumber(9, locale)}+` : formatNumber(count, locale)}
      </span>
    </span>
  );
}
