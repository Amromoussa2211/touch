import { db } from "./db";
import { partsIn, utcFromZoned } from "./format";

/**
 * The salon's week, in its own timezone.
 *
 * A salon that has never touched the new settings screen has no rows here, so the
 * default week is derived from the closing-time text it already had: 10:00 to that
 * closing hour, every day. That keeps 335 existing salons bookable on the day this
 * ships, and the settings screen turns the defaults into real rows the moment she saves.
 */
export type DayHours = { weekday: number; openMin: number; closeMin: number; closed: boolean };

export const WEEKDAY_AR = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
export const WEEKDAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "10 م" / "8 م" / "2 ص" / "22:00" → minutes from midnight */
export function parseCloseMinute(openUntil: string | null | undefined): number {
  const s = (openUntil ?? "").trim();
  const clock = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (clock) return Math.min(24 * 60, Number(clock[1]) * 60 + Number(clock[2]));
  const m = /^(\d{1,2})\s*(ص|م|am|pm)?/i.exec(s);
  if (!m) return 22 * 60;
  let h = Number(m[1]);
  const suffix = (m[2] ?? "م").toLowerCase();
  const pm = suffix === "م" || suffix === "pm";
  if (pm && h < 12) h += 12;
  if (!pm && h === 12) h = 0;
  if (h <= 0 || h > 24) return 22 * 60;
  return h * 60;
}

export function defaultWeek(openUntil: string | null | undefined): DayHours[] {
  const closeMin = Math.max(60, parseCloseMinute(openUntil));
  return Array.from({ length: 7 }, (_, weekday) => ({ weekday, openMin: 10 * 60, closeMin, closed: false }));
}

/** the week the booking engine uses: the salon's own rows, or the default for the days it never set */
export async function weekFor(salon: { id: string; openUntil: string | null }): Promise<DayHours[]> {
  const rows = await db.salonHours.findMany({ where: { salonId: salon.id }, orderBy: { weekday: "asc" } });
  const week = defaultWeek(salon.openUntil);
  for (const r of rows) {
    if (r.weekday >= 0 && r.weekday < 7) {
      week[r.weekday] = { weekday: r.weekday, openMin: r.openMin, closeMin: r.closeMin, closed: r.closed };
    }
  }
  return week;
}

/**
 * Is the salon shut for this whole day?
 *
 * The booking screen puts one chip per day in the date strip, and a chip that
 * opens onto "no slots" is a dead end: the day is dropped from the strip instead.
 * A day is shut when the weekday is marked closed, when the open window is empty,
 * or when one day off (a holiday, a week away) covers the whole open window.
 * A day that is merely full is not shut - the salon is open, and the customer can
 * still see that the day exists.
 */
export function dayShut(opts: {
  tz: string;
  week: DayHours[];
  timeOff: { startsAt: Date; endsAt: Date }[];
  base: Date;
}): boolean {
  const p = partsIn(opts.base, opts.tz);
  const day = opts.week[p.weekday];
  if (!day || day.closed || day.closeMin <= day.openMin) return true;
  const open = utcFromZoned(opts.tz, p.y, p.m, p.d, Math.floor(day.openMin / 60), day.openMin % 60);
  const close = utcFromZoned(opts.tz, p.y, p.m, p.d, Math.floor(day.closeMin / 60), day.closeMin % 60);
  return opts.timeOff.some((o) => o.startsAt.getTime() <= open.getTime() && o.endsAt.getTime() >= close.getTime());
}

export async function timeOffFor(salonId: string) {
  return db.salonTimeOff.findMany({
    where: { salonId, endsAt: { gte: new Date(Date.now() - 86400000) } },
    orderBy: { startsAt: "asc" },
    select: { id: true, startsAt: true, endsAt: true, reason: true },
  });
}

/** 660 → "11:00" for a time input */
export function minToClock(min: number): string {
  const h = Math.floor(Math.max(0, min) / 60);
  const m = Math.max(0, min) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** "11:00" → 660, null when it is not a clock */
export function clockToMin(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return null;
  return h * 60 + min;
}

/**
 * The booking rules, per salon. The platform defaults Amr approved on 17 Dec 2026 are
 * the column defaults, so a salon that never opens the settings screen runs on them.
 */
export type Rules = {
  pendingTtlMin: number;
  pendingCloseBeforeMin: number;
  rescheduleWindowMin: number;
  cancelLateMin: number;
};

export const DEFAULT_RULES: Rules = {
  pendingTtlMin: 720,
  pendingCloseBeforeMin: 120,
  rescheduleWindowMin: 120,
  cancelLateMin: 1440,
};

export function rulesFor(salon: Partial<Rules> | null | undefined): Rules {
  const pick = (v: number | null | undefined, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback;
  return {
    pendingTtlMin: pick(salon?.pendingTtlMin, DEFAULT_RULES.pendingTtlMin),
    pendingCloseBeforeMin: pick(salon?.pendingCloseBeforeMin, DEFAULT_RULES.pendingCloseBeforeMin),
    rescheduleWindowMin: pick(salon?.rescheduleWindowMin, DEFAULT_RULES.rescheduleWindowMin),
    cancelLateMin: pick(salon?.cancelLateMin, DEFAULT_RULES.cancelLateMin),
  };
}
