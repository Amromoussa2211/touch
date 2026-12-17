import { db } from "./db";
import { partsIn, utcFromZoned } from "./format";
import type { LedgerKind } from "@prisma/client";

/**
 * The money, in one place.
 *
 * Every pound on the platform is one line in the ledger: a subscription the salon
 * paid, a commission on a booking, a shop sale, the platform's delivery line, the
 * cash a seller collected, a transfer to a salon. Lines are never merged, and a
 * cancelled sale is a reversing line rather than a deletion, so the ledger stays a
 * record of what happened instead of a snapshot that can be quietly rewritten.
 *
 * Amounts are piasters, positive for money earned or collected, negative only for a
 * reversal. Which direction a line pushes is decided by its kind, in the readers below.
 */

export const TZ = "Africa/Cairo";

/** "2026-12" — the calendar month in Cairo, which is the month a salon reads on paper */
export function periodOf(date: Date = new Date(), tz = TZ): string {
  const p = partsIn(date, tz);
  return `${p.y}-${String(p.m).padStart(2, "0")}`;
}

export function periodRange(period: string, tz = TZ): { start: Date; end: Date } {
  const [y, m] = period.split("-").map(Number);
  return {
    start: utcFromZoned(tz, y, m, 1, 0, 0),
    end: utcFromZoned(tz, y, m + 1, 1, 0, 0),
  };
}

export function periodLabel(period: string): string {
  const [y, m] = period.split("-").map(Number);
  const months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  return `${months[m - 1] ?? m} ${y}`;
}

/** the last n months, newest first, for a month switcher */
export function recentPeriods(n = 6, tz = TZ): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getTime());
    const p = partsIn(d, tz);
    out.push(periodOf(utcFromZoned(tz, p.y, p.m - i, 15, 12, 0), tz));
  }
  return out;
}

type LedgerInput = {
  salonId?: string | null;
  kind: LedgerKind;
  amount: number;
  bookingId?: string | null;
  invoiceId?: string | null;
  orderId?: string | null;
  transferId?: string | null;
  description: string;
  occurredAt?: Date;
};

/** anything that can write a ledger row: the client itself, or a transaction */
type Tx = {
  ledgerEntry: { create: (args: { data: LedgerInput }) => Promise<unknown> };
};

/** one helper, so every money event is written the same way */
export async function writeLedger(tx: Tx, lines: LedgerInput[]) {
  for (const line of lines) {
    await tx.ledgerEntry.create({ data: { ...line, occurredAt: line.occurredAt ?? new Date() } });
  }
}

export type StatementLine = { key: string; ar: string; en: string; amount: number; note?: string };

export type SalonStatement = {
  period: string;
  salonId: string;
  salonName: string;
  bookingRevenue: number;
  bookingCount: number;
  bookingCommission: number;
  subscription: number;
  shopSales: number;
  shopCommission: number;
  shopDelivery: number;
  codCollected: number;
  netToSalon: number;
  transferred: number;
  stillDue: number;
  transfers: { id: string; amount: number; method: string; reference: string | null; recordedAt: Date }[];
  lines: StatementLine[];
};

/**
 * One salon's month, read as separate lines: what customers paid it, what the platform
 * kept, what it paid for its subscription, what it sold in the shop, and what is left.
 * The delivery fee is shown as a platform line and is never part of the salon's net.
 */
export async function salonStatement(salonId: string, period: string): Promise<SalonStatement | null> {
  const { start, end } = periodRange(period);
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { id: true, name: true } });
  if (!salon) return null;

  const [payments, ledger, transfers] = await Promise.all([
    db.payment.findMany({
      where: { createdAt: { gte: start, lt: end }, booking: { salonId } },
      select: { amount: true },
    }),
    db.ledgerEntry.findMany({
      where: { salonId, occurredAt: { gte: start, lt: end } },
      select: { kind: true, amount: true, occurredAt: true },
    }),
    db.salonTransfer.findMany({
      where: { salonId, period },
      orderBy: { recordedAt: "desc" },
      select: { id: true, amount: true, method: true, reference: true, recordedAt: true },
    }),
  ]);

  const sum = (kind: LedgerKind) => ledger.filter((l) => l.kind === kind).reduce((a, l) => a + l.amount, 0);
  const bookingRevenue = payments.reduce((a, p) => a + p.amount, 0);
  const bookingCommission = sum("COMMISSION");
  const subscription = sum("SUBSCRIPTION");
  const shopSales = sum("SHOP_SALE");
  const shopCommission = sum("SHOP_COMMISSION");
  const shopDelivery = sum("SHOP_DELIVERY");
  const codCollected = sum("COD_COLLECTED");
  const transferred = transfers.reduce((a, t) => a + t.amount, 0);
  const netToSalon = bookingRevenue - bookingCommission + shopSales - shopCommission - subscription;

  const lines: StatementLine[] = [
    { key: "bookingRevenue", ar: "إيراد الحجوزات (دفعه العملاء في الصالون)", en: "Booking revenue", amount: bookingRevenue },
    { key: "bookingCommission", ar: "عمولة المنصة على الحجوزات", en: "Booking commission", amount: -bookingCommission },
    { key: "shopSales", ar: "مبيعات منتجاتك في المتجر", en: "Shop sales", amount: shopSales },
    { key: "shopCommission", ar: "عمولة المنصة على المتجر", en: "Shop commission", amount: -shopCommission },
    { key: "subscription", ar: "اشتراكك الشهري", en: "Subscription", amount: -subscription },
    { key: "net", ar: "الصافي المستحق لك", en: "Net to the salon", amount: netToSalon },
    { key: "shopDelivery", ar: "التوصيل — خط المنصة (مش من حقك ولا عليكي)", en: "Delivery — platform line", amount: shopDelivery },
    { key: "codCollected", ar: "كاش متحصّل على منتجاتك (مسجّل)", en: "Cash collected (recorded)", amount: codCollected },
  ];

  return {
    period,
    salonId: salon.id,
    salonName: salon.name,
    bookingRevenue,
    bookingCount: payments.length,
    bookingCommission,
    subscription,
    shopSales,
    shopCommission,
    shopDelivery,
    codCollected,
    netToSalon,
    transferred,
    stillDue: netToSalon - transferred,
    transfers,
    lines,
  };
}

export type SalonMoneyRow = {
  salonId: string;
  name: string;
  type: string;
  bookingRevenue: number;
  bookingCommission: number;
  shopSales: number;
  shopCommission: number;
  subscription: number;
  netToSalon: number;
  transferred: number;
  stillDue: number;
};

export type PlatformMoney = {
  period: string;
  /** what the platform itself earned, with its source kept apart */
  subscription: number;
  bookingCommission: number;
  shopCommission: number;
  shopDelivery: number;
  earnedTotal: number;
  /** the shop, as orders: collected cash, still to collect, cancelled */
  shop: { sales: number; collected: number; awaiting: number; cancelled: number; orders: number };
  bookings: { revenue: number; count: number };
  salons: SalonMoneyRow[];
  totals: { netToSalons: number; transferred: number; stillDue: number };
};

/** the platform's month: what it earned, from where, and what it still owes each salon */
export async function platformMoney(period: string): Promise<PlatformMoney> {
  const { start, end } = periodRange(period);
  const [payments, ledger, transfers, salons, shopParts] = await Promise.all([
    db.payment.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { amount: true, booking: { select: { salonId: true } } } }),
    db.ledgerEntry.findMany({
      where: { occurredAt: { gte: start, lt: end } },
      select: { kind: true, amount: true, salonId: true },
    }),
    db.salonTransfer.findMany({ where: { period }, select: { salonId: true, amount: true } }),
    db.salon.findMany({ select: { id: true, name: true, type: true } }),
    // the shop's own state: an order that was cancelled is not money, it is a reversal
    db.orderSeller.findMany({
      where: { createdAt: { gte: start, lt: end } },
      select: { salonId: true, status: true, subtotal: true, commission: true, codCollectedAt: true },
    }),
  ]);

  const sumKind = (kind: LedgerKind, salonId?: string) =>
    ledger.filter((l) => l.kind === kind && (salonId ? l.salonId === salonId : true)).reduce((a, l) => a + l.amount, 0);

  const rows = new Map<string, SalonMoneyRow>();
  for (const s of salons) {
    rows.set(s.id, {
      salonId: s.id, name: s.name, type: s.type,
      bookingRevenue: 0, bookingCommission: 0, shopSales: 0, shopCommission: 0, subscription: 0,
      netToSalon: 0, transferred: 0, stillDue: 0,
    });
  }
  for (const p of payments) {
    const row = p.booking?.salonId ? rows.get(p.booking.salonId) : undefined;
    if (row) row.bookingRevenue += p.amount;
  }
  for (const l of ledger) {
    if (!l.salonId) continue;
    const row = rows.get(l.salonId);
    if (!row) continue;
    if (l.kind === "COMMISSION") row.bookingCommission += l.amount;
    else if (l.kind === "SHOP_SALE") row.shopSales += l.amount;
    else if (l.kind === "SHOP_COMMISSION") row.shopCommission += l.amount;
    else if (l.kind === "SUBSCRIPTION") row.subscription += l.amount;
  }
  for (const t of transfers) {
    const row = rows.get(t.salonId);
    if (row) row.transferred += t.amount;
  }
  for (const row of rows.values()) {
    row.netToSalon = row.bookingRevenue - row.bookingCommission + row.shopSales - row.shopCommission - row.subscription;
    row.stillDue = row.netToSalon - row.transferred;
  }

  const shop = { sales: 0, collected: 0, awaiting: 0, cancelled: 0, orders: 0 };
  for (const p of shopParts) {
    if (p.status === "CANCELLED" || p.status === "EXPIRED") {
      shop.cancelled += p.subtotal;
      continue;
    }
    shop.orders += 1;
    shop.sales += p.subtotal;
    if (p.codCollectedAt) shop.collected += p.subtotal;
    else shop.awaiting += p.subtotal;
  }

  const list = [...rows.values()].filter(
    (r) => r.bookingRevenue || r.shopSales || r.subscription || r.transferred || r.bookingCommission || r.shopCommission
  );
  list.sort((a, b) => b.netToSalon - a.netToSalon);

  const subscription = sumKind("SUBSCRIPTION");
  const bookingCommission = sumKind("COMMISSION");
  const shopCommission = sumKind("SHOP_COMMISSION");
  const shopDelivery = sumKind("SHOP_DELIVERY");

  return {
    period,
    subscription,
    bookingCommission,
    shopCommission,
    shopDelivery,
    earnedTotal: subscription + bookingCommission + shopCommission + shopDelivery,
    shop,
    bookings: { revenue: payments.reduce((a, p) => a + p.amount, 0), count: payments.length },
    salons: list,
    totals: {
      netToSalons: list.reduce((a, r) => a + r.netToSalon, 0),
      transferred: list.reduce((a, r) => a + r.transferred, 0),
      stillDue: list.reduce((a, r) => a + r.stillDue, 0),
    },
  };
}
