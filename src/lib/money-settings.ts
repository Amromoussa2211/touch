/**
 * Every money number the platform runs on, in one place.
 *
 * This module is the only source of a money figure: the card commission, the monthly
 * subscription, the trial length, the payment gateway's fee, the delivery fee and the
 * expedite fee. A screen, a server action, the ledger, the terms and the admin model
 * pages all read from here, so changing a number is one edit and no screen can be left
 * saying something else.
 *
 * A value lives in two layers:
 *   - the default below (optionally overridden by an env var, for a deploy that must not
 *     wait for a database write)
 *   - a row in `Setting`, written from /admin/settings, which wins over both and carries
 *     who changed it and when in the audit log.
 *
 * The money itself is always integer piasters, and a rate is a fraction (0.05 = 5%).
 */
import { cache } from "react";
import { db } from "./db";

export type MoneyKey =
  | "commissionSalon"
  | "commissionIndividual"
  | "subscriptionSalon"
  | "subscriptionIndividual"
  | "trialDays"
  | "gatewayFeePct"
  | "gatewayFeeFixed"
  | "deliveryFee"
  | "expediteFee";

/** what kind of number it is: a fraction, an amount in piasters, or a count of days */
export type MoneyKind = "rate" | "piasters" | "days";

export type MoneyDef = {
  key: MoneyKey;
  kind: MoneyKind;
  /** the default when nothing is stored and no env var is set */
  fallback: number;
  /** the env var that can override the default in a deploy */
  env?: string;
  /** the smallest and largest value the settings screen will accept */
  min: number;
  max: number;
  labelAr: string;
  labelEn: string;
  hintAr: string;
  hintEn: string;
};

export const MONEY_DEFS: MoneyDef[] = [
  {
    key: "commissionSalon",
    kind: "rate",
    fallback: 0.05,
    env: "SALON_COMMISSION_RATE",
    min: 0,
    max: 0.5,
    labelAr: "عمولة الصالون على الدفع بالكارت",
    labelEn: "Salon commission on card payments",
    hintAr: "نسبة من قيمة الحجز، على الدفع بالكارت بس. الكاش من غير عمولة.",
    hintEn: "A share of the booking value, on card payments only. Cash carries none.",
  },
  {
    key: "commissionIndividual",
    kind: "rate",
    fallback: 0.05,
    env: "INDIVIDUAL_COMMISSION_RATE",
    min: 0,
    max: 0.5,
    labelAr: "عمولة الكوافيرة الحرة على الدفع بالكارت",
    labelEn: "Independent stylist commission on card payments",
    hintAr: "زي عمولة الصالون، ومفيهاش اشتراك شهري.",
    hintEn: "The same rule as a salon, with no monthly subscription.",
  },
  {
    key: "subscriptionSalon",
    kind: "piasters",
    fallback: 49900,
    env: "SALON_SUB_PRICE",
    min: 0,
    max: 1000000,
    labelAr: "اشتراك الصالون الشهري",
    labelEn: "Salon monthly subscription",
    hintAr: "بالجنيه في الشهر. بيبدأ بفترة تجربة، وبعدها بيتجدد كل شهر.",
    hintEn: "EGP per month. It starts with a trial, then renews every month.",
  },
  {
    key: "subscriptionIndividual",
    kind: "piasters",
    fallback: 0,
    env: "INDIVIDUAL_SUB_PRICE",
    min: 0,
    max: 1000000,
    labelAr: "اشتراك الكوافيرة الحرة الشهري",
    labelEn: "Independent stylist monthly subscription",
    hintAr: "صفر معناها من غير اشتراك شهري خالص.",
    hintEn: "Zero means no monthly subscription at all.",
  },
  {
    key: "trialDays",
    kind: "days",
    fallback: 14,
    min: 0,
    max: 365,
    labelAr: "مدة التجربة",
    labelEn: "Trial length",
    hintAr: "عدد الأيام المجانية اللي بيبدأ بيها الصالون الجديد.",
    hintEn: "The free days a new salon starts with.",
  },
  {
    key: "gatewayFeePct",
    kind: "rate",
    fallback: 0.025,
    min: 0,
    max: 0.2,
    labelAr: "نسبة بوابة الدفع",
    labelEn: "Payment gateway percentage",
    hintAr: "اللي بتاخده بوابة الدفع (Xpay) على كل عملية كارت. مش بتتحصل من الصالون، بتتخصم من العمولة.",
    hintEn: "What the payment gateway (Xpay) takes on a card payment. It is not charged to the salon; it comes out of the commission.",
  },
  {
    key: "gatewayFeeFixed",
    kind: "piasters",
    fallback: 250,
    min: 0,
    max: 100000,
    labelAr: "رسم بوابة الدفع الثابت",
    labelEn: "Payment gateway fixed fee",
    hintAr: "بالجنيه على كل عملية كارت، فوق النسبة.",
    hintEn: "EGP on every card payment, on top of the percentage.",
  },
  {
    key: "deliveryFee",
    kind: "piasters",
    fallback: 4000,
    min: 0,
    max: 1000000,
    labelAr: "رسوم التوصيل",
    labelEn: "Delivery fee",
    hintAr: "بالجنيه، مرة واحدة على طلب المتجر، وهي بند للمنصة مش للبائع.",
    hintEn: "EGP, once per shop order, and it is the platform's line, not the seller's.",
  },
  {
    key: "expediteFee",
    kind: "piasters",
    fallback: 2000,
    min: 0,
    max: 1000000,
    labelAr: "رسم تسريع الحجز",
    labelEn: "Booking expedite fee",
    hintAr: "اللي بتدفعه العميلة زيادة على سعر الخدمة عشان المنصة تسرّع تأكيد الحجز. متسجل هنا؛ الشاشة اللي بتستخدمه لسه مش مبنية.",
    hintEn: "What a customer pays on top of the service price for the platform to speed a booking up. Recorded here; the screen that uses it is not built yet.",
  },
];

export type Money = Record<MoneyKey, number>;

function envNum(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const v = Number(raw);
  return Number.isFinite(v) ? v : fallback;
}

/** the numbers when nothing has been saved: env override, else the default above */
export function moneyDefaults(): Money {
  const out = {} as Money;
  for (const d of MONEY_DEFS) {
    out[d.key] = d.env ? envNum(process.env[d.env], d.fallback) : d.fallback;
  }
  return out;
}

/**
 * The numbers the platform is running on right now.
 *
 * Cached per request, so a page that prints four of them runs one query. A database that
 * has not had the settings table yet falls back to the defaults instead of failing a page.
 */
export const getMoney = cache(async (): Promise<Money> => {
  const out = moneyDefaults();
  try {
    const rows = await db.setting.findMany({ where: { key: { in: MONEY_DEFS.map((d) => d.key) } } });
    for (const row of rows) {
      const def = MONEY_DEFS.find((d) => d.key === row.key);
      const value = Number(row.value);
      if (def && Number.isFinite(value)) out[def.key as MoneyKey] = value;
    }
  } catch {
    // the table is created by scripts/ensure-settings-schema.mjs before the build; a
    // database that has not run it yet reads the defaults, which is the same thing
  }
  return out;
});

/** cash carries no commission unless the deploy turns it on */
export const COMMISSION_ON_CASH = process.env.COMMISSION_ON_CASH === "1";

/** the commission rate for a provider type */
export function commissionRateFor(m: Money, type: string): number {
  return type === "INDIVIDUAL" ? m.commissionIndividual : m.commissionSalon;
}

/**
 * Commission depends on how the customer paid, not on the booking:
 * card = the rate, cash = zero (until Amr decides otherwise via COMMISSION_ON_CASH).
 */
export function commissionForPayment(price: number, type: string, method: string | null, m: Money): number {
  if (method === "CASH" && !COMMISSION_ON_CASH) return 0;
  if (method !== "CARD" && method !== "CASH") return 0;
  return Math.round(price * commissionRateFor(m, type));
}

/** what a month of subscription costs this kind of page: 0 for a freelance stylist */
export function monthlyPriceFor(m: Money, type: string): number {
  return type === "INDIVIDUAL" ? m.subscriptionIndividual : m.subscriptionSalon;
}

/** the subscription a salon created now gets: a trial period, priced like a normal month */
export function trialPeriodFor(m: Money, now: Date = new Date()): { startedAt: Date; renewsAt: Date } {
  return { startedAt: now, renewsAt: new Date(now.getTime() + m.trialDays * 24 * 60 * 60 * 1000) };
}

/** what the gateway takes on an amount, in piasters: the percentage plus the fixed fee */
export function gatewayFeeOn(m: Money, amount: number): number {
  return Math.round(amount * m.gatewayFeePct) + m.gatewayFeeFixed;
}

/** what is left of a commission after the gateway has taken its part */
export function afterGateway(m: Money, amount: number): number {
  return amount - gatewayFeeOn(m, amount);
}

/** 0.05 -> "5" | 0.025 -> "2.5": a rate as the number a screen prints next to a % sign */
export function pct(rate: number): string {
  const value = rate * 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, "");
}
