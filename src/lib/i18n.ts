import { EN } from "./dictionary";
import { COUNTRY_EN } from "./dictionary-country";

export type Locale = "ar" | "en";
export const LOCALE_COOKIE = "touch_locale";

/** only on when every screen is fully translated (set NEXT_PUBLIC_I18N_READY=1) */
export const I18N_READY = process.env.NEXT_PUBLIC_I18N_READY === "1";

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
