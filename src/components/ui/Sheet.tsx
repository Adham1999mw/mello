import type { ReactNode } from "react";
import Dialog from "@mui/material/Dialog";
import Drawer from "@mui/material/Drawer";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "@/i18n/useTranslation";
import IconButton from "./IconButton";
import Typography from "./Typography";
import { cn } from "./cn";

// Needle sheet: the one window for forms and quick looks (write a review, all reviews, Quick view).
//   Phones:  a bottom sheet that slides up and back down when it closes (MUI Drawer), up to
//            92% of the screen, with a grab handle and the footer (main button) in thumb reach.
//   From md: a card in the middle that fades in (MUI Dialog). `size="lg"` is the wide one
//            (Quick view: photos beside the options).
// Both give the focus trap, Esc, the dimmed backdrop (tap to close) and the scroll lock.
// No sliding for people who asked their phone for less motion.
//
//   const [open, setOpen] = useState(false);
//   <Sheet open={open} onClose={() => setOpen(false)} title="Write a review" titleId="write-title"
//     footer={<Button fullWidth>Send</Button>}>…</Sheet>
//
// Keep it mounted and switch `open`, so the closing animation plays; unmount in `onExited`.
// (MUI's Drawer doesn't slide in when it mounts already open: mount it closed, open it next frame.)

type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** After the closing animation. */
  onExited?: () => void;
  title: string;
  titleId: string;
  /** "heading": the title is an h2 ("Write a review"). "eyebrow": a small label ("Quick view"). */
  titleStyle?: "heading" | "eyebrow";
  /** "md": a 600px card from md. "lg": 1000 × 680px (Quick view). */
  size?: "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
  /** Layout only, e.g. "md:hidden" for a footer that's phones-only. */
  footerClassName?: string;
  /** Layout only: replaces the body's padding / scrolling (Quick view lays out its own columns). */
  bodyClassName?: string;
};

export default function Sheet({
  open,
  onClose,
  onExited,
  title,
  titleId,
  titleStyle = "heading",
  size = "md",
  children,
  footer,
  footerClassName,
  bodyClassName,
}: SheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const timeout = reduceMotion ? 0 : { enter: 320, exit: 240 };

  const content = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The grab handle tells phone users this is a sheet. */}
      <span aria-hidden="true" className="mx-auto mt-2.5 block h-1 w-10 shrink-0 rounded-full bg-ink/[0.14] md:hidden" />
      <div
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 ps-5 pe-2 py-1.5 md:ps-8 md:pe-4 md:py-3",
          titleStyle === "heading" && "border-b border-ink/10",
        )}
      >
        {titleStyle === "heading" ? (
          <Typography variant="h2" as="h2" id={titleId} color="burgundy">
            {title}
          </Typography>
        ) : (
          <Typography variant="eyebrow" as="h2" id={titleId} color="wine">
            {title}
          </Typography>
        )}
        <IconButton label={t("common.close")} tone="ink" onClick={onClose}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </IconButton>
      </div>
      <div className={bodyClassName ?? "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-8 md:py-6"}>{children}</div>
      {footer && (
        <div className={cn("shrink-0 border-t border-ink/10 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:px-8 md:py-4", footerClassName)}>
          {footer}
        </div>
      )}
    </div>
  );

  if (!desktop) {
    return (
      <Drawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        transitionDuration={timeout}
        slotProps={{
          transition: { onExited },
          paper: {
            role: "dialog",
            "aria-modal": true,
            "aria-labelledby": titleId,
            className: "flex max-h-[92dvh] flex-col rounded-t-sheet bg-ivory text-ink",
            sx: { backgroundImage: "none" },
          },
        }}
      >
        {content}
      </Drawer>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={size === "lg" ? false : "sm"}
      aria-labelledby={titleId}
      transitionDuration={timeout}
      slotProps={{
        transition: { onExited },
        paper: {
          className: "rounded-sheet bg-ivory text-ink",
          sx:
            size === "lg"
              ? { backgroundImage: "none", width: "min(1000px, calc(100% - 64px))", height: "min(680px, calc(100% - 64px))", maxHeight: "none", m: 0 }
              : { backgroundImage: "none", maxHeight: "min(860px, calc(100% - 64px))" },
        },
      }}
    >
      {content}
    </Dialog>
  );
}
