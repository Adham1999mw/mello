import { useState, type ReactNode } from "react";
import { Button, IconButton, Sheet, Typography, toast } from "@/components/ui";
import { useTranslation } from "@/i18n/useTranslation";
import { localePath } from "@/i18n/static";

/**
 * Share a product (the round icon next to the name on the product page).
 *   Phones (touch screens with the Web Share API): the phone's own share menu, so she can send
 *     it to WhatsApp, Instagram, Messages... with the apps she already uses.
 *   Computers, or browsers without it: a sheet (bottom sheet on phones, a card from md) with
 *     WhatsApp, Facebook, X, Email and Copy link.
 * The link opens on the color she is looking at (?color=).
 */
export default function ShareButton({
  slug,
  name,
  color,
  className,
}: {
  slug: string;
  name: string;
  /** The picked color's slug, added to the link. */
  color: string | null;
  /** Layout only. */
  className?: string;
}) {
  const { t, locale } = useTranslation();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  /** Built on click: the site address comes from the browser (works on preview deployments too). */
  function shareUrl() {
    const path = localePath(locale, `/product/${slug}`);
    return `${window.location.origin}${path}${color ? `?color=${encodeURIComponent(color)}` : ""}`;
  }

  async function handleClick() {
    const link = shareUrl();
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: name, text: t("product.share.text", { name }), url: link });
        return;
      } catch (error) {
        // She closed the share menu: nothing to do. Any other error: show our own options.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setUrl(link);
    setOpen(true);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers / no permission: the old way, through a hidden text box.
      const box = document.createElement("textarea");
      box.value = url;
      box.setAttribute("readonly", "");
      box.style.position = "fixed";
      box.style.opacity = "0";
      document.body.appendChild(box);
      box.select();
      document.execCommand("copy");
      box.remove();
    }
    setOpen(false);
    toast.success({ title: t("product.share.copied") });
  }

  const text = t("product.share.text", { name });
  const targets: { key: string; label: string; href: string; icon: ReactNode }[] = [
    { key: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, icon: <WhatsAppIcon /> },
    { key: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, icon: <FacebookIcon /> },
    {
      key: "x",
      label: "X",
      href: `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      icon: <XIcon />,
    },
    {
      key: "email",
      label: t("product.share.email"),
      href: `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(`${text}\n${url}`)}`,
      icon: <MailIcon />,
    },
  ];

  return (
    <>
      <IconButton label={t("product.share.button")} variant="outline" tone="burgundy" onClick={handleClick} className={className}>
        <ShareIcon />
      </IconButton>

      <Sheet open={open} onClose={() => setOpen(false)} title={t("product.share.title")} titleId="share-title">
        <div className="grid gap-4">
          <Typography variant="bodySm" color="muted">
            {name}
          </Typography>
          {/* One column on phones (big rows in thumb reach), two from sm up. */}
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {targets.map((target) => (
              <li key={target.key}>
                <Button
                  href={target.href}
                  target={target.key === "email" ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  variant="outline"
                  tone="ink"
                  shape="field"
                  fullWidth
                  startIcon={target.icon}
                  onClick={() => setOpen(false)}
                >
                  {target.label}
                </Button>
              </li>
            ))}
          </ul>

          {/* The link itself, and Copy link. */}
          <div className="grid gap-2.5 border-t border-ink/10 pt-4 sm:flex sm:items-center">
            <Typography variant="bodySm" as="p" dir="ltr" className="min-w-0 flex-1 truncate rounded-field bg-ink/[0.04] px-4 py-3 text-start">
              {url}
            </Typography>
            <Button variant="solid" shape="field" fullWidth="mobile" startIcon={<LinkIcon />} onClick={copy}>
              {t("product.share.copy")}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

const Svg = ({ children, fill }: { children: ReactNode; fill?: boolean }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill={fill ? "currentColor" : "none"}
    stroke={fill ? "none" : "currentColor"}
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/** The usual share sign: three dots joined by two lines. */
const ShareIcon = () => (
  <Svg>
    <circle cx="18" cy="5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="19" r="2.5" />
    <path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4" />
  </Svg>
);

const LinkIcon = () => (
  <Svg>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
  </Svg>
);

const MailIcon = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
  </Svg>
);

const WhatsAppIcon = () => (
  <Svg fill>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.2c0-.2-.2-.3-.4-.4Z" />
  </Svg>
);

const FacebookIcon = () => (
  <Svg fill>
    <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z" />
  </Svg>
);

const XIcon = () => (
  <Svg fill>
    <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.2-8.3L1.9 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z" />
  </Svg>
);
