import { cookies } from "next/headers";
import { I18N_READY, LOCALE_COOKIE, translate, type Locale } from "./i18n";

/** server-only: read the chosen language from the cookie */
export async function getLocale(): Promise<Locale> {
  if (!I18N_READY) return "ar";
  const jar = await cookies();
  return jar.get(LOCALE_COOKIE)?.value === "en" ? "en" : "ar";
}

export async function makeT() {
  const locale = await getLocale();
  return (ar: string) => translate(locale, ar);
}
