"use client";

import { useLocale } from "./t";
import { egpNumber, CURRENCIES, type Currency } from "@/lib/money";

/** money in the reader's language and the salon's currency: "350 ج.م" / "350 SAR" */
export function Price({ p, className = "", currency = "EGP" }: { p: number; className?: string; currency?: Currency }) {
  const locale = useLocale();
  const label = CURRENCIES[currency]?.[locale === "en" ? "en" : "ar"] ?? currency;
  // the amount and its currency never split across two lines: a figure on one line and
  // "EGP" on the next reads as two numbers
  return (
    <span className={`num whitespace-nowrap ${className}`} dir={locale === "en" ? "ltr" : "rtl"}>
      {egpNumber(p)} {label}
    </span>
  );
}

const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_AR = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/** wall-clock parts of the salon's own timezone, independent of the server's timezone */
function parts(at: Date, tz = "Africa/Cairo") {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const p = fmt.formatToParts(at);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const y = Number(get("year"));
  const m = Number(get("month"));
  const d = Number(get("day"));
  return { y, m, d, h: Number(get("hour")) % 24, min: Number(get("minute")), weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function Clock({ at, tz }: { at: Date; tz?: string }) {
  const locale = useLocale();
  const p = parts(at, tz);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  const mm = String(p.min).padStart(2, "0");
  if (locale === "en") return <span className="num" dir="ltr">{`${h12}:${mm} ${p.h < 12 ? "AM" : "PM"}`}</span>;
  return <span className="num" dir="rtl">{`${h12}:${mm} ${p.h < 12 ? "ص" : "م"}`}</span>;
}

export function LongDate({ at, tz }: { at: Date; tz?: string }) {
  const locale = useLocale();
  const p = parts(at, tz);
  if (locale === "en") return <span>{`${DAYS_EN[p.weekday]} ${p.d} ${MONTHS_EN[p.m - 1]}`}</span>;
  return <span>{`${DAYS_AR[p.weekday]} ${p.d} ${MONTHS_AR[p.m - 1]}`}</span>;
}

/** the small date tile on cards: the day over a short month, never wider than its column */
export function DateBadge({ at, tz, className = "" }: { at: Date; tz?: string; className?: string }) {
  const locale = useLocale();
  const p = parts(at, tz);
  const month = locale === "en" ? MONTHS_EN[p.m - 1].slice(0, 3) : MONTHS_AR[p.m - 1];
  return (
    <div className={`flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-blush ${className}`}>
      <span className="num font-kufi text-[15px] font-bold leading-none text-rosedeep">{p.d}</span>
      <span className="mt-1 text-[10px] font-bold leading-none text-muted">{month}</span>
    </div>
  );
}

export function ShortDate({ at, tz }: { at: Date; tz?: string }) {
  const locale = useLocale();
  const p = parts(at, tz);
  if (locale === "en") return <span className="num">{`${p.d} ${MONTHS_EN[p.m - 1]}`}</span>;
  return <span className="num">{`${p.d} ${MONTHS_AR[p.m - 1]}`}</span>;
}

/** the same three helpers as plain strings, for places that need text (aria, titles) */
export function useFormat() {
  const locale = useLocale();
  return {
    price: (p: number) => `${egpNumber(p)} ${locale === "en" ? "EGP" : "ج.م"}`,
    clock: (at: Date) => {
      const p = parts(at);
      const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
      return `${h12}:${String(p.min).padStart(2, "0")} ${locale === "en" ? (p.h < 12 ? "AM" : "PM") : p.h < 12 ? "ص" : "م"}`;
    },
    shortDate: (at: Date) => {
      const p = parts(at);
      return `${p.d} ${locale === "en" ? MONTHS_EN[p.m - 1] : MONTHS_AR[p.m - 1]}`;
    },
  };
}
