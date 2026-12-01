import { formatNumber } from "@/components/product/formatPrice";
import { useTranslation } from "@/i18n/useTranslation";
import { cn } from "./cn";

// The little round number on an icon: pieces in the bag on the header bag icon.
// Shows nothing at 0, and "99+" above 99. Western digits (0–9) in both languages.
// Display only (aria-hidden): put the number in the icon's label for screen readers.
//
//   tone  burgundy   burgundy dot, cream number: on the ivory header. The default.
//         champagne  cream dot, burgundy number: on the burgundy hero.
//
//   <CountBadge count={4} className="absolute -end-0.5 top-0.5" />

export type CountBadgeProps = {
  count: number;
  tone?: "burgundy" | "champagne";
  /** Layout only (position). */
  className?: string;
};

export default function CountBadge({ count, tone = "burgundy", className }: CountBadgeProps) {
  const { locale } = useTranslation();
  if (count <= 0) return null;
  const text = count > 99 ? `${formatNumber(99, locale)}+` : formatNumber(count, locale);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1",
        "text-[10px] leading-none font-medium tabular-nums transition-colors duration-500",
        tone === "burgundy" ? "bg-burgundy text-champagne" : "bg-champagne text-burgundy",
        className,
      )}
    >
      {text}
    </span>
  );
}
