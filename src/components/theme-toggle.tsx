"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/t";

export const THEME_COOKIE = "touch_theme";

type Theme = "light" | "dark";

function current(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/**
 * Light/dark switch. The server reads the cookie, so the first paint is already right;
 * with no cookie the app follows the phone's own setting until someone chooses.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(current());
  }, []);

  function flip() {
    const next: Theme = current() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    try {
      localStorage.setItem(THEME_COOKIE, next);
    } catch {
      /* private mode: the cookie still holds it */
    }
    setTheme(next);
  }

  const label = theme === "dark" ? (locale === "en" ? "Light" : "فاتح") : locale === "en" ? "Dark" : "غامق";

  if (compact) {
    return (
      <button
        type="button"
        onClick={flip}
        aria-label={locale === "en" ? "Switch theme" : "تبديل الثيم"}
        className="grid h-10 w-10 place-items-center rounded-xl bg-card2 text-[15px] text-ink2 shadow-soft"
      >
        {theme === "dark" ? "☀︎" : "☾"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={flip}
      className="flex h-[44px] w-full items-center justify-between rounded-2xl bg-card px-4 shadow-soft"
    >
      <span className="text-[13px] font-bold text-ink">
        {locale === "en" ? "Appearance" : "الشكل"}
      </span>
      <span className="flex items-center gap-1.5 rounded-xl bg-blush px-3 py-1.5 text-[13px] font-bold text-ink2">
        {theme === "dark" ? "☀︎" : "☾"} {label}
      </span>
    </button>
  );
}
