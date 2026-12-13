"use client";

import { createContext, useContext, type ReactNode } from "react";
import { translate, type Locale } from "@/lib/i18n";

const Ctx = createContext<Locale>("ar");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

/** wraps one Arabic string; renders the English copy when the app is in English */
export function T({ ar }: { ar: string }) {
  const locale = useContext(Ctx);
  return <>{translate(locale, ar)}</>;
}

export function useLocale(): Locale {
  return useContext(Ctx);
}
