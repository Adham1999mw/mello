/**
 * The name shown on a review (on the page and in Google's data): first name + first letter of
 * the last ("Nour Hassan" → "Nour H."), so a customer's full name isn't public. Null when she
 * has no name.
 */
export function shortName(fullName: string | null): string | null {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
}
