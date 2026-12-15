/**
 * What a salon's subscription is doing right now.
 *
 * A salon that joins the platform starts on a free trial: the row is created ACTIVE with
 * renewsAt exactly TRIAL_DAYS away, so the owner reads "تجربة · فاضل N يوم" and only after
 * that date does she read as متأخر. Nothing rewrites a status on a schedule — the state is
 * read from the row's own dates, so the owner's card, the admin list and the money all
 * agree at any moment, including for a salon created a minute ago.
 */

import { CONFIG } from "./config";

export const TRIAL_DAYS = 14;

export type SubState = "NONE" | "TRIAL" | "ACTIVE" | "LATE" | "SUSPENDED" | "CANCELLED";

const DAY = 24 * 60 * 60 * 1000;

type Sub = { status: string; startedAt: Date; renewsAt: Date } | null | undefined;

/** a row whose whole first period is the trial: created ACTIVE, renewing TRIAL_DAYS later */
export function isTrial(sub: Sub): boolean {
  if (!sub || sub.status !== "ACTIVE") return false;
  return sub.renewsAt.getTime() - sub.startedAt.getTime() <= TRIAL_DAYS * DAY + 60_000;
}

export function subState(sub: Sub, now: Date = new Date()): SubState {
  if (!sub) return "NONE";
  if (sub.status === "SUSPENDED") return "SUSPENDED";
  if (sub.status === "CANCELLED") return "CANCELLED";
  if (sub.status === "LATE") return "LATE";
  // an ACTIVE row whose period has run out is late even before anyone flips the status
  if (now.getTime() >= sub.renewsAt.getTime()) return "LATE";
  return isTrial(sub) ? "TRIAL" : "ACTIVE";
}

/** days until the current period ends, never negative */
export function daysLeft(sub: { renewsAt: Date }, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((sub.renewsAt.getTime() - now.getTime()) / DAY));
}

/**
 * What a month of subscription costs for this kind of page. An individual stylist pays none:
 * she keeps a 1% commission and no monthly fee, so her row is created at 0 rather than at the
 * salon price. Every screen and the platform revenue read the row's own price, so 0 here is
 * what keeps her out of the subscription revenue without a special case anywhere else.
 */
export function monthlyPrice(type: string): number {
  return type === "INDIVIDUAL" ? 0 : CONFIG.salonSubscriptionPrice;
}

/** the subscription a salon created now gets: a trial period, priced like a normal month */
export function trialPeriod(now: Date = new Date()): { startedAt: Date; renewsAt: Date } {
  return { startedAt: now, renewsAt: new Date(now.getTime() + TRIAL_DAYS * DAY) };
}
