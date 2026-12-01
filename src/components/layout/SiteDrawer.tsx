import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import Drawer from "@mui/material/Drawer";
import useMediaQuery from "@mui/material/useMediaQuery";
import SignOutDialog from "@/components/account/SignOutDialog";
import { initials } from "@/components/account/useAccount";
import { authHref } from "@/components/auth/useAuthPage";
import DrawerBag from "@/components/bag/DrawerBag";
import { Button, IconButton, SegmentedTabs, Typography, cn } from "@/components/ui";
import { localePath, stripLocale } from "@/i18n/static";
import { useTranslation, type MessageKey } from "@/i18n/useTranslation";
import { firstName, signOut } from "@/lib/auth";
import { useCustomer } from "@/store/hooks";
import { useCart } from "@/store/services/cart";
import Monogram from "./Monogram";

// The side drawer behind the header's menu icon (MUI Drawer). Design: "Needle Bag Design" v3.
//
// From the end side: right in English, left in Arabic. The anchor is picked by language: MUI
// swaps left/right in an RTL theme and stylis-plugin-rtl swaps the CSS back, so they cancel out.
// Phones: 90% of the screen, the page dimmed beside it. From md: 420px.
//
//   top      signed in: her initials, "Hello, Mariam", her email
//            guest:     "Welcome to Needle" with Sign in and Create account
//   bag      the 2 newest pieces, subtotal, View bag / Checkout (DrawerBag)
//   links    New in, Shop, Our story, My account: large display-face rows with hairlines
//   bottom   English | العربية (same page in the other language), and Sign out in red, kept
//            apart from shopping, with the same "Sign out?" sheet as the account page
//
// MUI gives the focus trap, Esc, tap-outside-to-close and the scroll lock. Every link closes it.

const LINKS: { href: string; label: MessageKey; signedInOnly?: boolean }[] = [
  { href: "/shop?sort=new", label: "nav.newIn" },
  { href: "/shop", label: "nav.shop" },
  { href: "/our-story", label: "nav.ourStory" },
  { href: "/account", label: "drawer.myAccount", signedInOnly: true },
];

export default function SiteDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { status, user, profile } = useCustomer();
  const { cart, isLoading } = useCart();
  const [confirmOut, setConfirmOut] = useState(false);
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const signedIn = status === "signedIn";

  const name = firstName(profile?.full_name);
  // The same page in the other language, with its query (?color=…).
  const [path, query] = router.asPath.split("#")[0].split("?");
  const here = stripLocale(path) + (query ? `?${query}` : "");

  async function handleSignOut() {
    setConfirmOut(false);
    onClose();
    // Pages that need an account send her to sign in when the session ends; go home first.
    if (stripLocale(router.asPath).startsWith("/account")) await router.replace(localePath(locale, "/"));
    await signOut();
  }

  return (
    <Drawer
      anchor={locale === "ar" ? "left" : "right"}
      open={open}
      onClose={onClose}
      transitionDuration={reduceMotion ? 0 : { enter: 360, exit: 260 }}
      // The sign-out sheet is a native <dialog> on top: let it keep the focus.
      disableEnforceFocus={confirmOut}
      slotProps={{
        backdrop: { className: "bg-ink/45 backdrop-blur-[3px]" },
        paper: {
          role: "dialog",
          "aria-modal": true,
          "aria-label": t("nav.menu"),
          className: "flex w-[90vw] max-w-[420px] flex-col bg-ivory text-ink",
          sx: { backgroundImage: "none" },
        },
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-[max(20px,env(safe-area-inset-top))] pb-6 sm:px-5 md:px-8">
        <div className="flex items-center justify-between">
          <Link href={localePath(locale)} onClick={onClose} aria-label={t("common.brand")} className="block text-burgundy">
            <Monogram className="block aspect-[596/389] w-[42px] bg-current" />
          </Link>
          <IconButton label={t("common.close")} tone="burgundy" onClick={onClose} className="-me-2.5">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </IconButton>
        </div>

        {signedIn ? (
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="grid size-12 shrink-0 place-items-center rounded-full border border-burgundy font-display text-lg text-burgundy rtl:text-xl rtl:font-medium"
            >
              {initials(profile?.full_name || user?.email)}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <Typography variant="h3" as="p" italic>
                {name ? t("drawer.hello", { name }) : t("drawer.helloNoName")}
              </Typography>
              {user?.email && (
                <Typography variant="bodySm" color="muted" className="truncate">
                  <bdi dir="ltr">{user.email}</bdi>
                </Typography>
              )}
            </div>
          </div>
        ) : status === "signedOut" ? (
          <div className="flex flex-col gap-3">
            <Typography variant="h3" as="p" italic>
              {t("drawer.welcome")}
            </Typography>
            <Typography variant="bodySm" color="muted">
              {t("drawer.welcomeBody")}
            </Typography>
            <Button shape="field" size="sm" fullWidth href={authHref(locale)} onClick={onClose} className="mt-1">
              {t("nav.signIn")}
            </Button>
            <Button variant="outline" shape="field" size="sm" fullWidth href={authHref(locale, { tab: "signUp" })} onClick={onClose}>
              {t("drawer.createAccount")}
            </Button>
          </div>
        ) : (
          <div aria-hidden="true" className="h-12" />
        )}

        <DrawerBag cart={signedIn ? cart : null} loading={signedIn && isLoading} onNavigate={onClose} />

        <nav aria-label={t("drawer.links")}>
          <ul className="flex flex-col border-t border-ink/10">
            {LINKS.filter((link) => signedIn || !link.signedInOnly).map((link) => (
              <li key={link.href} className="border-b border-ink/10">
                <Link
                  href={localePath(locale, link.href)}
                  onClick={onClose}
                  className="flex min-h-14 items-center justify-between gap-4 py-2 hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy"
                >
                  <Typography variant="h3" as="span">
                    {t(link.label)}
                  </Typography>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" className="shrink-0 text-ink-muted rtl:-scale-x-100">
                    <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-ink/10 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-5 md:px-8">
        <div className="flex min-w-0 items-center">
          <SegmentedTabs
            label={t("drawer.language")}
            className="w-[200px]"
            items={[
              { label: t("drawer.english"), current: locale === "en", href: localePath("en", here), locale: false },
              { label: t("drawer.arabic"), current: locale === "ar", href: localePath("ar", here), locale: false },
            ]}
          />
        </div>
        {signedIn && (
          <Button
            variant="text"
            tone="danger"
            size="sm"
            onClick={() => setConfirmOut(true)}
            startIcon={<SignOutIcon />}
            className={cn("-me-3 shrink-0")}
          >
            {t("drawer.signOut")}
          </Button>
        )}
      </div>

      <SignOutDialog open={confirmOut} onClose={() => setConfirmOut(false)} onConfirm={handleSignOut} />
    </Drawer>
  );
}

function SignOutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="rtl:-scale-x-100">
      <path d="M10 4.5H5.5v15H10M14.5 8l4 4-4 4M18.5 12H9.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
