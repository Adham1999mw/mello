import { cn, typography } from "@/components/ui";

/**
 * Shows admin-written HTML (text editor fields). Only pass HTML that went through
 * sanitizeRichText() on the server (see pages/product/[slug].tsx): that is what makes
 * dangerouslySetInnerHTML safe here. Styles for p, lists, bold, links: `.rich-text` in globals.css.
 */
export default function RichText({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(typography("bodySm"), "rich-text max-w-[60ch] text-ink-muted", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
