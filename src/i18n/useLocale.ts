import { useRouter } from "next/router";
import { toLocale } from "./config";

// Current language from Next's i18n routing (`/ar/...` = Arabic, no prefix = English).
export function useLocale() {
  const { locale } = useRouter();
  return toLocale(locale);
}
