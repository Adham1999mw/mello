import { useId, useState, type ReactNode } from "react";
import MuiAccordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import useMediaQuery from "@mui/material/useMediaQuery";
import { cn } from "./cn";
import { typography } from "./Typography";

// Rows that open and close one at a time, built on MUI Accordion: opening a row closes the one
// that was open, and tapping the open row closes it. The body slides open (MUI Collapse) and
// the + turns into ×. A line runs above the first row and under every row.
//
//   <Accordion defaultOpen="description" items={[
//     { id: "description", title: t("..."), content: <p>…</p> },
//     { id: "fabric", title: t("..."), content: <FabricCare /> },
//   ]} />
//
// MUI's own look (card shadow, rounded corners, gap when open, ripple) is turned off so it
// matches the design. Closed bodies stay in the page (for search engines) but are hidden.

export type AccordionItem = { id: string; title: string; content: ReactNode };

type Props = {
  items: AccordionItem[];
  /** The row open at first. Leave out to start with every row closed. */
  defaultOpen?: string | null;
  /** Extra classes for layout only. */
  className?: string;
};

const DURATION = 300;

export default function Accordion({ items, defaultOpen = null, className }: Props) {
  const [open, setOpen] = useState<string | null>(defaultOpen);
  const baseId = useId();
  // No sliding for people who asked their phone for less motion.
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <div className={cn("border-t border-ink/10", className)}>
      {items.map((item) => {
        const isOpen = open === item.id;
        return (
          <MuiAccordion
            key={item.id}
            expanded={isOpen}
            onChange={(_, expanded) => setOpen(expanded ? item.id : null)}
            disableGutters
            elevation={0}
            square
            slotProps={{ transition: { timeout: reduceMotion ? 0 : DURATION } }}
            className="border-b border-ink/10 bg-transparent before:hidden"
          >
            <AccordionSummary
              id={`${baseId}-${item.id}-button`}
              aria-controls={`${baseId}-${item.id}-panel`}
              disableRipple
              expandIcon={<PlusIcon />}
              className={cn(
                typography("accordion"),
                "min-h-[52px] p-0 text-ink focus-visible:bg-transparent md:min-h-[60px]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy",
              )}
              sx={{
                "& .MuiAccordionSummary-content": { margin: 0 },
                // MUI turns the icon 180°; the design turns + into × (45°).
                "& .MuiAccordionSummary-expandIconWrapper": {
                  color: "inherit",
                  transition: reduceMotion ? "none" : `transform ${DURATION}ms ease-out`,
                },
                "& .MuiAccordionSummary-expandIconWrapper.Mui-expanded": { transform: "rotate(45deg)" },
              }}
            >
              {item.title}
            </AccordionSummary>
            <AccordionDetails id={`${baseId}-${item.id}-panel`} className="p-0 pb-4 md:pb-5">
              {item.content}
            </AccordionDetails>
          </MuiAccordion>
        );
      })}
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="text-ink-muted">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}
