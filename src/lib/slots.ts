import { clockIn, partsIn, utcFromZoned } from "./format";
import { db } from "./db";
import type { DayHours } from "./hours";

/**
 * The slot engine.
 *
 * A slot exists only if the salon is open at that minute, the whole service fits
 * before it closes, the day is not a day off, and one of the stylists is free for
 * the entire interval. Everything here works in the salon's own wall clock.
 */
export type Slot = { iso: string; day: number; label: string; staffIds: string[] };
export type Busy = { startsAt: Date; durationMin: number; staffId: string | null };

export const SLOT_STEP_MIN = 30;
/** nobody books a slot that starts five minutes from now */
export const LEAD_MIN = 30;
export const DAYS_AHEAD = 30;

/**
 * How far ahead the first bookable slot must be.
 *
 * A request that lands inside the salon's own pending-close window is cancelled by the
 * dispatcher before the salon could have answered it: the customer is told nobody replied,
 * and the salon never saw the request. So that window is a lead time, not only an expiry
 * rule, and no screen may offer a start inside it. The auto-cancel stays behind this as the
 * backstop for anything that still gets in - a form left open, a shared link, an old tab.
 */
export function bookableLeadMin(pendingCloseBeforeMin: number): number {
  const window = Number.isFinite(pendingCloseBeforeMin) ? Math.max(0, Math.ceil(pendingCloseBeforeMin)) : 0;
  return Math.max(LEAD_MIN, window);
}

/**
 * How much longer than the lead time a start has to be, for the screen to offer it.
 *
 * The lead time alone is a moving line: the screen measures it when the page renders and
 * the action measures it again when the customer confirms, so a start exactly on the line
 * is offered with a few seconds of life left and refused by the time she taps. One slot
 * step of grace means a start the screen offers is still accepted a whole step later, which
 * is longer than filling in the form takes.
 */
export const OFFER_GRACE_MIN = SLOT_STEP_MIN;

/** the earliest start any screen may offer, with that grace already added */
export function offerCutoff(now: Date, pendingCloseBeforeMin: number): Date {
  return new Date(now.getTime() + (bookableLeadMin(pendingCloseBeforeMin) + OFFER_GRACE_MIN) * 60000);
}

export function overlaps(startA: Date, minA: number, startB: Date, minB: number): boolean {
  const endA = startA.getTime() + minA * 60000;
  const endB = startB.getTime() + minB * 60000;
  return startA.getTime() < endB && startB.getTime() < endA;
}

/** a booking with no stylist on it blocks the salon, not one person */
export function blocks(booking: Busy, staffId: string | null): boolean {
  return booking.staffId === null || staffId === null || booking.staffId === staffId;
}

export type SlotCheck =
  | { ok: true; staffId: string | null }
  | { ok: false; reason: "past" | "closed" | "timeoff" | "overlap" };

/** is this exact start bookable for this service, and which stylist takes it */
export function checkSlot(opts: {
  tz: string;
  week: DayHours[];
  timeOff: { startsAt: Date; endsAt: Date }[];
  durationMin: number;
  team: string[];
  busy: Busy[];
  start: Date;
  now?: Date;
  wanted?: string | null;
  leadMin?: number;
  /** a start before this instant is refused, whatever the lead time says */
  earliest?: Date;
}): SlotCheck {
  const now = opts.now ?? new Date();
  const lead = opts.leadMin ?? LEAD_MIN;
  if (opts.start.getTime() <= now.getTime() + lead * 60000) return { ok: false, reason: "past" };
  if (opts.earliest && opts.start.getTime() < opts.earliest.getTime()) return { ok: false, reason: "past" };

  const p = partsIn(opts.start, opts.tz);
  const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  const day = opts.week[weekday];
  if (!day || day.closed) return { ok: false, reason: "closed" };
  const startMin = p.h * 60 + p.m;
  if (startMin < day.openMin || startMin + opts.durationMin > day.closeMin) return { ok: false, reason: "closed" };

  const end = new Date(opts.start.getTime() + opts.durationMin * 60000);
  if (opts.timeOff.some((o) => opts.start.getTime() < o.endsAt.getTime() && o.startsAt.getTime() < end.getTime())) {
    return { ok: false, reason: "timeoff" };
  }

  const clash = opts.busy.filter((b) => overlaps(opts.start, opts.durationMin, b.startsAt, b.durationMin));
  if (opts.team.length === 0) {
    if (clash.length > 0) return { ok: false, reason: "overlap" };
    return { ok: true, staffId: null };
  }
  const wanted = opts.wanted && opts.team.includes(opts.wanted) ? opts.wanted : null;
  if (wanted) {
    return clash.some((c) => blocks(c, wanted)) ? { ok: false, reason: "overlap" } : { ok: true, staffId: wanted };
  }
  const free = opts.team.find((id) => !clash.some((c) => blocks(c, id)));
  return free ? { ok: true, staffId: free } : { ok: false, reason: "overlap" };
}

/** every bookable start for one service, day by day, in the salon's clock */
export function buildSlots(opts: {
  tz: string;
  week: DayHours[];
  timeOff: { startsAt: Date; endsAt: Date }[];
  durationMin: number;
  team: string[];
  busy: Busy[];
  now: Date;
  days?: number;
  locale?: string;
  leadMin?: number;
  earliest?: Date;
}): Slot[] {
  const days = opts.days ?? DAYS_AHEAD;
  const lead = opts.leadMin ?? LEAD_MIN;
  const out: Slot[] = [];
  for (let d = 0; d < days; d++) {
    const base = new Date(opts.now.getTime() + d * 86400000);
    const p = partsIn(base, opts.tz);
    const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
    const day = opts.week[weekday];
    if (!day || day.closed) continue;
    for (let t = day.openMin; t + opts.durationMin <= day.closeMin; t += SLOT_STEP_MIN) {
      const start = utcFromZoned(opts.tz, p.y, p.m, p.d, Math.floor(t / 60), t % 60);
      const verdict = checkSlot({
        tz: opts.tz,
        week: opts.week,
        timeOff: opts.timeOff,
        durationMin: opts.durationMin,
        team: opts.team,
        busy: opts.busy,
        start,
        now: opts.now,
        leadMin: lead,
        earliest: opts.earliest,
      });
      if (!verdict.ok) continue;
      // the slot belongs to every stylist who is free in it: the screen filters by the
      // one the customer picked, and a single arbitrary id made her free times disappear
      const clash = opts.busy.filter((b) => overlaps(start, opts.durationMin, b.startsAt, b.durationMin));
      const free = opts.team.filter((id) => !clash.some((c) => blocks(c, id)));
      out.push({
        iso: start.toISOString(),
        day: d,
        label: clockIn(start, (opts.locale as "ar" | "en") ?? "ar", opts.tz),
        staffIds: free,
      });
    }
  }
  return out;
}

export type DayReason = "open" | "closed" | "past" | "full";

/**
 * Why a day has no times on it.
 *
 * "closed" is the salon not working that weekday, "past" is today with every start
 * already behind us, "full" is every start taken. The screen says which one, because
 * "no times" alone leaves the customer guessing whether to try another day or another week.
 */
export function dayReasons(opts: {
  tz: string;
  week: DayHours[];
  timeOff: { startsAt: Date; endsAt: Date }[];
  durationMin: number;
  team: string[];
  busy: Busy[];
  now: Date;
  days: number;
  leadMin?: number;
  earliest?: Date;
}): Record<number, DayReason> {
  const out: Record<number, DayReason> = {};
  for (let d = 0; d < opts.days; d++) {
    const base = new Date(opts.now.getTime() + d * 86400000);
    const p = partsIn(base, opts.tz);
    const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
    const day = opts.week[weekday];
    if (!day || day.closed || day.closeMin <= day.openMin) {
      out[d] = "closed";
      continue;
    }
    let open = false;
    let past = false;
    for (let t = day.openMin; t + opts.durationMin <= day.closeMin; t += SLOT_STEP_MIN) {
      const start = utcFromZoned(opts.tz, p.y, p.m, p.d, Math.floor(t / 60), t % 60);
      const verdict = checkSlot({
        tz: opts.tz,
        week: opts.week,
        timeOff: opts.timeOff,
        durationMin: opts.durationMin,
        team: opts.team,
        busy: opts.busy,
        start,
        now: opts.now,
        leadMin: opts.leadMin,
        earliest: opts.earliest,
      });
      if (verdict.ok) {
        open = true;
        break;
      }
      if (verdict.reason === "past") past = true;
    }
    out[d] = open ? "open" : past ? "past" : "full";
  }
  return out;
}

/** a pending request that ran out of time stops holding its slot, even before the job closes it */
export function pendingExpiresAt(
  b: { startsAt: Date; createdAt: Date },
  ttlMs = PENDING_TTL_MS,
  closeBeforeMs = PENDING_CLOSE_BEFORE_MS
): number {
  return Math.min(b.createdAt.getTime() + ttlMs, b.startsAt.getTime() - closeBeforeMs);
}

export const PENDING_TTL_MS = 12 * 60 * 60 * 1000;
export const PENDING_CLOSE_BEFORE_MS = 2 * 60 * 60 * 1000;
/** a salon cancellation inside this window is recorded as late */
export const LATE_CANCEL_MS = 24 * 60 * 60 * 1000;
/** the customer may move her appointment until this close to it */
export const RESCHEDULE_WINDOW_MS = 2 * 60 * 60 * 1000;

export async function busyForRange(
  salonId: string,
  from: Date,
  to: Date,
  opts: { excludeBookingId?: string; ttlMs?: number; closeBeforeMs?: number } = {}
): Promise<Busy[]> {
  const rows = await db.booking.findMany({
    where: {
      salonId,
      status: { in: ["PENDING", "CONFIRMED"] },
      startsAt: { gte: from, lt: to },
      ...(opts.excludeBookingId ? { id: { not: opts.excludeBookingId } } : {}),
    },
    select: { startsAt: true, durationMin: true, staffId: true, status: true, createdAt: true },
  });
  const now = Date.now();
  return rows
    .filter((r) => (r.status === "PENDING" ? pendingExpiresAt(r, opts.ttlMs, opts.closeBeforeMs) > now : true))
    .map((r) => ({ startsAt: r.startsAt, durationMin: r.durationMin, staffId: r.staffId }));
}

export async function busyAround(
  salonId: string,
  at: Date,
  hours = 12,
  opts: { excludeBookingId?: string; ttlMs?: number; closeBeforeMs?: number } = {}
): Promise<Busy[]> {
  return busyForRange(salonId, new Date(at.getTime() - hours * 3600000), new Date(at.getTime() + hours * 3600000), opts);
}
