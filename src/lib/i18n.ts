import { EN } from "./dictionary";
import { COUNTRY_EN } from "./dictionary-country";

export type Locale = "ar" | "en";
export const LOCALE_COOKIE = "touch_locale";

/**
 * The language switch, on by default since 19 Dec 2026.
 *
 * It was locked while screens were half-translated. Every screen a customer, an owner or
 * an admin reads is translated now; what is left in `scripts/scan-i18n.mjs` is the CSV
 * export's headers, the WhatsApp message templates (which should stay Arabic — they go to
 * an Egyptian salon), and server messages that carry data inside the sentence.
 *
 * `NEXT_PUBLIC_I18N_READY=0` locks it again in one env var, without a code change.
 */
export const I18N_READY = process.env.NEXT_PUBLIC_I18N_READY !== "0";

export function translate(locale: Locale, ar: string): string {
  if (locale === "ar") return ar;
  const hit = EN[ar] ?? EN[ar.trim()] ?? COUNTRY_EN[ar] ?? COUNTRY_EN[ar.trim()];
  return hit ?? ar;
}

/** the English copy of a data value when the reader is on English and one exists */
export function pick(locale: Locale, ar: string, en?: string | null): string {
  return locale === "en" && en ? en : ar;
}

export function dirOf(locale: Locale): "rtl" | "ltr" {
  return locale === "en" ? "ltr" : "rtl";
}

export const LANG_LABEL: Record<Locale, string> = { ar: "عربي", en: "EN" };
