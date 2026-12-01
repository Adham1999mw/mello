import sanitizeHtml from "sanitize-html";
import { westernDigits } from "@/i18n/intl";

// Server only (getServerSideProps): cleans admin-written HTML before the page shows it with
// dangerouslySetInnerHTML. Anything not listed here is removed: <script>, <style>, <iframe>,
// on* attributes, style="", javascript: links, images. Text written before the editor existed
// (plain text with line breaks) is turned into paragraphs.

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "ul", "ol", "li", "h3", "h4", "blockquote", "a"],
  allowedAttributes: { a: ["href", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  // The editor leaves empty paragraphs (an extra Enter at the end); they would only add space.
  exclusiveFilter: (frame) => ["p", "h3", "h4", "li"].includes(frame.tag) && !frame.text.trim() && !frame.mediaChildren?.length,
  // Links open in a new tab and can't reach back into our page.
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    // The editor's headings are h1–h6; on the page they sit under the product's h1/h3.
    h1: "h3",
    h2: "h3",
    h5: "h4",
    h6: "h4",
  },
};

// The editor's HTML always starts with a block tag (<p>, <ul>, <h3>). Anything else is text
// written before the editor existed, where "<" or "&" are just characters.
const STARTS_WITH_TAG = /^\s*<[a-z]/i;

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Plain text → paragraphs: a blank line starts a new <p>, a single line break becomes <br>. */
function plainToHtml(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHtml(para.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Safe HTML for the page, or null when there's nothing to show. */
export function sanitizeRichText(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  const html = sanitizeHtml(STARTS_WITH_TAG.test(value) ? value : plainToHtml(value), OPTIONS).trim();
  const text = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  // Digits as 0–9, like the rest of the store (src/i18n/intl.ts).
  return text ? westernDigits(html) : null;
}
