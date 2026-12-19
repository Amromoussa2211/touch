/**
 * What a salon's subscription is doing right now.
 *
 * A salon that joins the platform starts on a free trial: the row is created ACTIVE with
 * renewsAt exactly the trial length away, so the owner reads "تجربة · فاضل N يوم" and only
 * after that date does she read as متأخر. Nothing rewrites a status on a schedule — the
 * state is read from the row's own dates, so the owner's card, the admin list and the money
 * all agree at any moment, including for a salon created a minute ago.
 *
 * The length of a trial and the price of a month are money settings, not constants here:
 * they are read from src/lib/money-settings.ts and passed in.
 */

export type SubState = "NONE" | "TRIAL" | "ACTIVE" | "LATE" | "SUSPENDED" | "CANCELLED";

const DAY = 24 * 60 * 60 * 1000;

type Sub = { status: string; startedAt: Date; renewsAt: Date } | null | undefined;

/**
 * A row whose whole first period is the trial: created ACTIVE, renewing a trial length
 * later. The length comes from the settings, so a row created under a different trial
 * length than today's reads correctly as long as its period is no longer than the trial
 * (a shortened trial does not relabel rows that are already running).
 */
export function isTrial(sub: Sub, trialDays: number): boolean {
  if (!sub || sub.status !== "ACTIVE") return false;
  return sub.renewsAt.getTime() - sub.startedAt.getTime() <= trialDays * DAY + 60_000;
}

export function subState(sub: Sub, trialDays: number, now: Date = new Date()): SubState {
  if (!sub) return "NONE";
  if (sub.status === "SUSPENDED") return "SUSPENDED";
  if (sub.status === "CANCELLED") return "CANCELLED";
  if (sub.status === "LATE") return "LATE";
  // an ACTIVE row whose period has run out is late even before anyone flips the status
  if (now.getTime() >= sub.renewsAt.getTime()) return "LATE";
  return isTrial(sub, trialDays) ? "TRIAL" : "ACTIVE";
}

/** days until the current period ends, never negative */
export function daysLeft(sub: { renewsAt: Date }, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((sub.renewsAt.getTime() - now.getTime()) / DAY));
}
