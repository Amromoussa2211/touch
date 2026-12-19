"use client";

import { createContext, useContext, type ReactNode } from "react";
import { translate, type Locale } from "@/lib/i18n";

const Ctx = createContext<Locale>("ar");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

/**
 * Wraps one Arabic string; renders the English copy when the app is in English.
 *
 * `vars` fills the `{name}` holes a money string carries, so a rate or a price is printed
 * from the settings rather than written into the copy: the dictionary holds
 * "عمولة {pct}% على الدفع بالكارت بس", and the screen passes the number it read.
 */
export function T({
  ar,
  en,
  vars,
}: {
  ar: string;
  /** an English string that is not in the dictionary, for copy built at render */
  en?: string;
  vars?: Record<string, string | number>;
}) {
  const locale = useContext(Ctx);
  let text = en !== undefined ? (locale === "en" ? en : ar) : translate(locale, ar);
  if (vars) {
    for (const key of Object.keys(vars)) text = text.split(`{${key}}`).join(String(vars[key]));
  }
  return <>{text}</>;
}

export function useLocale(): Locale {
  return useContext(Ctx);
}
