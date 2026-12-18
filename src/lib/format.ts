const AR_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

const AR_DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];

/** the cities behind the timezones the demo covers */
export const TZ_CITY: Record<string, string> = {
  "Africa/Cairo": "القاهرة",
  "Asia/Riyadh": "الرياض",
  "Asia/Dubai": "دبي",
  "Asia/Nicosia": "نيقوسيا",
};

export const tzCity = (tz: string) => TZ_CITY[tz] ?? tz;

/** wall-clock parts of a stored instant, in the given timezone */
export function partsIn(date: Date, tz: string) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false, weekday: "short",
  });
  const parts = fmt.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const y = Number(get("year"));
  const m = Number(get("month"));
  const d = Number(get("day"));
  const h = Number(get("hour")) % 24;
  const min = Number(get("minute"));
  return { y, m, d, h, min, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** Cairo wall-clock parts for a stored instant (Egypt: UTC+2 in winter, UTC+3 in summer). */
export function cairoParts(date: Date) {
  return partsIn(date, "Africa/Cairo");
}

/**
 * The first instant of the month `date` falls in, on the tz's own clock.
 *
 * A month is a calendar month in the market, not 720 hours from an instant: Egypt is UTC+2
 * in winter and UTC+3 in summer, so a fixed offset (or the server's own clock, which is UTC
 * on Vercel) puts the boundary an hour off for half the year and files the first or last
 * hour of a month into the wrong one. `utcFromZoned` resolves the offset for the date it is
 * given, which is what makes this correct in both halves of the year.
 */
export function monthStartIn(tz: string, date = new Date()): Date {
  const p = partsIn(date, tz);
  return utcFromZoned(tz, p.y, p.m, 1, 0, 0);
}

/** the first instant of the month after the one `date` falls in, on the tz's own clock */
export function nextMonthStartIn(tz: string, date = new Date()): Date {
  const p = partsIn(date, tz);
  return utcFromZoned(tz, p.y, p.m + 1, 1, 0, 0);
}

/** "11 م" / "11:30 ص" (stored text) in the reader's language */
export function openUntilIn(value: string, locale: "ar" | "en"): string {
  if (locale === "ar") return value;
  return value.replace(/\s*م(?!\p{L})/gu, " PM").replace(/\s*ص(?!\p{L})/gu, " AM").trim();
}

/** the instant a wall-clock time in `tz` refers to (handles DST by re-checking the offset) */
export function utcFromZoned(tz: string, y: number, m: number, d: number, h: number, min: number): Date {
  const target = Date.UTC(y, m - 1, d, h, min);
  let ts = target;
  for (let i = 0; i < 3; i++) {
    const p = partsIn(new Date(ts), tz);
    // how far the timezone's clock is from the wall-clock time we want
    const diff = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - target;
    if (diff === 0) break;
    ts -= diff;
  }
  return new Date(ts);
}

export function dayName(date: Date, tz = "Africa/Cairo"): string {
  return AR_DAYS[partsIn(date, tz).weekday];
}

export function monthName(month: number): string {
  return AR_MONTHS[month - 1];
}

/** "الجمعة 11 ديسمبر" */
export function longDate(date: Date, tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  return `${AR_DAYS[p.weekday]} ${p.d} ${AR_MONTHS[p.m - 1]}`;
}

/** "11 ديسمبر" */
export function shortDate(date: Date, tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  return `${p.d} ${AR_MONTHS[p.m - 1]}`;
}

/** "12:30 م" */
export function clock(date: Date, tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  const suffix = p.h < 12 ? "ص" : "م";
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `\u2066${h12}:${String(p.min).padStart(2, "0")} ${suffix}\u2069`;
}

/** "12:30" (24h, for form values) */
export function clock24(date: Date, tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  const x = cairoParts(a);
  const y = cairoParts(b);
  return x.y === y.y && x.m === y.m && x.d === y.d;
}

export function minutesSince(date: Date, now = new Date()): number {
  return Math.round((now.getTime() - date.getTime()) / 60000);
}

/** "دلوقتي" / "من 3 دقايق" / "من ساعة" / "من 2 يوم" */
/**
 * Arabic counts take four forms: 1, 2, 3-10, and 11 and up. "من 22 ساعات" is not Arabic;
 * "من 22 ساعة" is. Every count that a person reads goes through this.
 */
export function arCount(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return few;
  return many;
}

export function ago(date: Date, now = new Date()): string {
  const mins = minutesSince(date, now);
  if (mins < 1) return "دلوقتي";
  if (mins < 60) return `من ${arCount(mins, "دقيقة", "دقيقتين", "دقايق", "دقيقة")}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `من ${arCount(hours, "ساعة", "ساعتين", "ساعات", "ساعة")}`;
  const days = Math.round(hours / 24);
  return `من ${arCount(days, "يوم", "يومين", "أيام", "يوم")}`;
}

/** 01000000001 -> "0100 000 0001" */
export function prettyPhone(phone: string): string {
  const p = phone.replace(/^\+?20/, "0").replace(/\D/g, "");
  if (p.length === 11) return `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`;
  return p;
}

export function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("20")) return digits;
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  return "20" + digits;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const EN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** month and weekday names in the reader's language */
export function monthNameIn(month: number, locale: "ar" | "en"): string {
  return locale === "en" ? EN_MONTHS[month - 1] : AR_MONTHS[month - 1];
}

export function dayNameIn(date: Date, locale: "ar" | "en", tz = "Africa/Cairo"): string {
  const d = partsIn(date, tz).weekday;
  return locale === "en" ? EN_DAYS[d] : AR_DAYS[d];
}

/** "just now" / "3 minutes ago", in the reader's language */
export function agoIn(date: Date, locale: "ar" | "en", now = new Date()): string {
  const mins = minutesSince(date, now);
  if (locale === "ar") return ago(date, now);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

/** the same three formats as plain strings, in the reader's language */
export function longDateIn(date: Date, locale: "ar" | "en", tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  return locale === "en" ? `${EN_DAYS[p.weekday]} ${p.d} ${EN_MONTHS[p.m - 1]}` : `${AR_DAYS[p.weekday]} ${p.d} ${AR_MONTHS[p.m - 1]}`;
}

export function shortDateIn(date: Date, locale: "ar" | "en", tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  return `${p.d} ${locale === "en" ? EN_MONTHS[p.m - 1] : AR_MONTHS[p.m - 1]}`;
}

export function clockIn(date: Date, locale: "ar" | "en", tz = "Africa/Cairo"): string {
  const p = partsIn(date, tz);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  const suffix = locale === "en" ? (p.h < 12 ? "AM" : "PM") : p.h < 12 ? "ص" : "م";
  return `${h12}:${String(p.min).padStart(2, "0")} ${suffix}`;
}
