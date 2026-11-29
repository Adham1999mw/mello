import { useCallback } from "react";
import { getDirection, type Locale } from "./config";
import { useLocale } from "./useLocale";
import ar from "./messages/ar";
import en, { type Messages } from "./messages/en";

const dictionaries = { ar, en } satisfies Record<string, Messages>;

// Dot-separated paths to every string in the messages object, e.g. "home.title".
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];
export type MessageKey = Paths<Messages>;

/**
 * One string in a given language, outside React or for a language other than the page's
 * (the 404 page shows both). `{name}` placeholders are replaced from `vars`.
 */
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const value = key
    .split(".")
    .reduce<unknown>((obj, part) => (obj as Record<string, unknown>)?.[part], dictionaries[locale]);
  if (typeof value !== "string") return key;
  return vars ? value.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`)) : value;
}

/**
 * Returns a typed `t("home.title")` function for the current route locale.
 * `{name}` placeholders are replaced from `vars`.
 */
export function useTranslation() {
  const locale = useLocale();
  const t = useCallback((key: MessageKey, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);

  return { t, locale, dir: getDirection(locale) };
}
