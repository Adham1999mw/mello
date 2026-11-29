// Rich text (HTML) written in the admin's text editor: product description, care, delivery
// note, and the store's delivery text. Helpers that are safe in the browser too.
// Cleaning the HTML (removing scripts etc.) is in ./sanitize.ts and runs on the server only.

/** Plain text from HTML, for meta descriptions and "is it empty?" checks. */
export function richTextToPlain(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<(br|\/p|\/li|\/h[1-6])\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the HTML has no text (e.g. the editor's empty "<p></p>"). */
export function isEmptyRichText(html: string | null | undefined): boolean {
  return richTextToPlain(html) === "";
}
