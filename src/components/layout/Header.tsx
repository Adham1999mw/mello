import { useState } from "react";
import Link from "next/link";
import { CountBadge, IconButton, iconButtonClasses, typography } from "@/components/ui";
import { localePath } from "@/i18n/static";
import { useTranslation, type MessageKey } from "@/i18n/useTranslation";
import { useCartCount } from "@/store/services/cart";
import { useHideOnScroll } from "./useHideOnScroll";
import HeaderAccount from "./HeaderAccount";
import Monogram from "./Monogram";
import SiteDrawer from "./SiteDrawer";

// Text links, shown on desktop only (md and up).
const navLinks: { href: string; label: MessageKey }[] = [
  { href: "/shop?sort=new", label: "nav.newIn" },
  { href: "/shop", label: "nav.shop" },
  { href: "/our-story", label: "nav.ourStory" },
];

// Site header, shown on every page (see Layout.tsx): monogram, text links (desktop)
// and icon buttons. Phone styles come first; `md:` classes add the desktop layout.
//
// Scroll animation (same as the Luma website):
// - Phones: the header slides up out of view while you scroll down and slides back as
//   soon as you scroll up. It moves together with the BottomNav (both use useHideOnScroll).
// - Desktop: the header always stays in view.
//
// `overlay` (homepage): near the top the header is transparent and sits on the hero, with
// the design's spacing (cream on burgundy). Further down it becomes a light ivory bar with
// burgundy icons, so it stands out from the burgundy hero and stays readable.
// The row is as tall as the monogram (25px phone, 30px desktop); HeroSection leaves room for it.
// Other pages: always the solid bar.
export default function Header({ overlay = false }: { overlay?: boolean }) {
  const { t, locale } = useTranslation();
  const { hidden, atTop } = useHideOnScroll();

  const position = overlay ? "fixed" : "sticky";
  const look =
    overlay && atTop
      ? "pt-12 md:pt-[30px]"
      : "bg-ivory/95 py-5 text-burgundy shadow-[0_8px_24px_rgb(62_6_20/0.12)] backdrop-blur-md md:py-6";
  const color = overlay && atTop ? "text-champagne" : "";
  // Slide a little past the edge so the shadow goes too.
  const slide = hidden ? "-translate-y-[calc(100%+32px)] md:translate-y-0" : "translate-y-0";

  return (
    <header
      className={`${position} ${look} ${color} ${slide} inset-x-0 top-0 z-50 flex items-center justify-between px-5 md:px-14
                  transition-[translate,background-color,color,padding,box-shadow] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]`}
    >
      <Link href={localePath(locale)} aria-label={t("common.brand")} className="block">
        <Monogram />
      </Link>

      <nav className="hidden gap-[34px] md:flex">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={localePath(locale, link.href)}
            className={`${typography("label")} hover:opacity-70`}
          >
            {t(link.label)}
          </Link>
        ))}
      </nav>

      {/* Icons are 22px with 18px between them, like the design. Each button is a 44px tap
          area; the negative margins stop those areas from adding extra space or height,
          and keep the last icon lined up with the page edge. */}
      <div className="-me-[9px] flex items-center">
        {/* <HeaderIcon label={t("nav.search")}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </HeaderIcon> */}
        <HeaderAccount />
        <HeaderBag onHero={overlay && atTop} />
        <HeaderMenu />
      </div>
    </header>
  );
}

// The menu icon: opens the side drawer (SiteDrawer). The drawer mounts on the first tap (so the
// bag isn't loaded on every page for nothing), closed, then opens on the next frame so MUI
// plays the slide in.
function HeaderMenu() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  function openDrawer() {
    if (mounted) return setOpen(true);
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
  }

  return (
    <>
      <HeaderIcon label={t("nav.menu")} onClick={openDrawer} expanded={open}>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </HeaderIcon>
      {mounted && <SiteDrawer open={open} onClose={() => setOpen(false)} />}
    </>
  );
}

// The bag icon: a link to /bag/ with the number of pieces on it (0 = no badge).
// The badge is burgundy on the ivory bar and cream on the burgundy hero.
function HeaderBag({ onHero }: { onHero: boolean }) {
  const { t, locale } = useTranslation();
  const count = useCartCount();

  return (
    <Link
      href={localePath(locale, "/bag")}
      aria-label={count > 0 ? t("nav.bagWithCount", { count }) : t("nav.bag")}
      className={iconButtonClasses({ className: "relative -mx-0.5 -my-[11px]" })}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
        <path d="M5.5 8.5h13l-1 12h-11z" />
        <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
      </svg>
      <CountBadge count={count} tone={onHero ? "champagne" : "burgundy"} className="absolute end-0.5 top-0.5" />
    </Link>
  );
}

// A 44×44px tap area with a 22px line icon inside, in the header's current color.
function HeaderIcon({
  label,
  children,
  onClick,
  expanded,
}: {
  label: string;
  children: React.ReactNode;
  onClick?: () => void;
  /** For a button that opens something (the menu drawer). */
  expanded?: boolean;
}) {
  return (
    <IconButton label={label} onClick={onClick} aria-haspopup={expanded === undefined ? undefined : "dialog"} aria-expanded={expanded} className="-mx-0.5 -my-[11px]">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        aria-hidden="true"
      >
        {children}
      </svg>
    </IconButton>
  );
}
