import { db } from "./db";
import { partsIn } from "./format";
import { subState, type SubState } from "./subscription";
import { getMoney, monthlyPriceFor } from "./money-settings";

/**
 * The subscription, counted once.
 *
 * Every screen that says "this month's subscription money" reads this module, so the
 * platform home, the revenue model and the money screen cannot print two numbers for
 * the same month. The rule is one sentence: MRR is the salons whose subscription is
 * ACTIVE for the current period, at the price on their own row. A trial is not billed
 * yet and a late salon has not paid, so neither is in the number; both are counted
 * beside it, and the late ones carry what they owe.
 *
 * A salon approved with no row at all is not invisible: it is NONE here, listed in
 * `missing`, and the admin can start its trial from the same list. That is what stops
 * "no subscription" from becoming a place a salon sits and nobody notices.
 */

const DAY = 24 * 60 * 60 * 1000;

/** "2026-12" for a moment, in Cairo's calendar: the month a salon reads on paper */
export function periodIn(date: Date): string {
  const p = partsIn(date, "Africa/Cairo");
  return `${p.y}-${String(p.m).padStart(2, "0")}`;
}

export type SubscriptionRow = {
  salonId: string;
  name: string;
  nameEn: string | null;
  type: string;
  district: string;
  districtEn: string | null;
  /** an imported directory row has no owner: there is nobody to chase */
  hasOwner: boolean;
  /** what one month costs this salon: 0 for a freelance stylist */
  price: number;
  state: SubState;
  /** the end of the period the row is in, when there is a row */
  renewsAt: Date | null;
  /** "2026-12": the month the money on this row is for */
  period: string;
  /** whole days past the end of the paid period; 0 when nothing is owed */
  daysLate: number;
};

export type PlatformMrr = {
  /** the Cairo month this reading belongs to */
  period: string;
  /** the one number: active, non-trial subscriptions at their own prices */
  amount: number;
  /** how many of those rows carry a price (the count the label multiplies) */
  activePaying: number;
  /** active rows at zero: freelance stylists, who pay no subscription */
  activeFree: number;
  trial: number;
  late: number;
  none: number;
  suspended: number;
  cancelled: number;
  /** every approved salon on the platform */
  salons: number;
  /** the monthly price the paying rows carry, or null when they disagree */
  price: number | null;
  /** true when paying rows sit on more than one price, so a label must not multiply */
  mixedPrices: boolean;
  /** what the late rows owe for the period they missed */
  overdueAmount: number;
  /** late salons, the latest period first, worst first */
  overdue: SubscriptionRow[];
  /** approved salons with no subscription row at all */
  missing: SubscriptionRow[];
  /** of `missing`, how many are imported directory rows with no owner */
  missingOwnerless: number;
  rows: SubscriptionRow[];
};

export async function platformMrr(now: Date = new Date()): Promise<PlatformMrr> {
  const salons = await db.salon.findMany({
    where: { status: "APPROVED" },
    select: {
      id: true,
      name: true,
      nameEn: true,
      type: true,
      district: true,
      districtEn: true,
      ownerId: true,
      subscription: { select: { price: true, status: true, startedAt: true, renewsAt: true } },
    },
  });

  const money = await getMoney();
  const currentPeriod = periodIn(now);
  const rows: SubscriptionRow[] = salons.map((s) => {
    const sub = s.subscription;
    const state = subState(sub, money.trialDays, now);
    // a salon with no row is priced at what a month would cost her, so the list can say
    // what she would owe instead of leaving the amount blank
    const price = sub ? sub.price : monthlyPriceFor(money, s.type);
    const renewsAt = sub?.renewsAt ?? null;
    const late = state === "LATE" && renewsAt !== null;
    return {
      salonId: s.id,
      name: s.name,
      nameEn: s.nameEn,
      type: s.type,
      district: s.district,
      districtEn: s.districtEn,
      hasOwner: s.ownerId !== null,
      price,
      state,
      renewsAt,
      // a late row owes the month that ended: the period its renewsAt closed
      period: late ? periodIn(renewsAt!) : currentPeriod,
      daysLate: late ? Math.max(0, Math.ceil((now.getTime() - renewsAt!.getTime()) / DAY)) : 0,
    };
  });

  const active = rows.filter((r) => r.state === "ACTIVE");
  const paying = active.filter((r) => r.price > 0);
  const prices = [...new Set(paying.map((r) => r.price))];
  const overdue = rows.filter((r) => r.state === "LATE").sort((a, b) => b.daysLate - a.daysLate || b.price - a.price);
  const missing = rows
    .filter((r) => r.state === "NONE")
    // a salon with an owner can be chased; an imported directory row cannot, so it sinks
    .sort((a, b) => Number(b.hasOwner) - Number(a.hasOwner) || a.name.localeCompare(b.name, "ar"));

  return {
    period: currentPeriod,
    amount: active.reduce((a, r) => a + r.price, 0),
    activePaying: paying.length,
    activeFree: active.length - paying.length,
    trial: rows.filter((r) => r.state === "TRIAL").length,
    late: overdue.length,
    none: missing.length,
    suspended: rows.filter((r) => r.state === "SUSPENDED").length,
    cancelled: rows.filter((r) => r.state === "CANCELLED").length,
    salons: rows.length,
    price: prices.length === 1 ? prices[0] : null,
    mixedPrices: prices.length > 1,
    overdueAmount: overdue.reduce((a, r) => a + r.price, 0),
    overdue,
    missing,
    missingOwnerless: missing.filter((r) => !r.hasOwner).length,
    rows,
  };
}
