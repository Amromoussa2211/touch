import { db } from "./db";
import { partsIn, utcFromZoned } from "./format";
import type { LedgerKind, OrderPaymentMethod, OrderStatus } from "@prisma/client";

/**
 * The money, in one place, and in one direction.
 *
 * A pound on this platform moves one of three ways, and they are never added together:
 *
 *   1. the salon collected it itself — a booking paid in the salon, in cash or on its own
 *      card terminal, and a shop order the customer paid in cash at the door. The platform
 *      never held it, so the platform can never owe it. Recording it proves the state and
 *      the ledger line, not a transfer.
 *   2. the platform holds it — a shop order the customer paid to Touch. That money sits in
 *      the platform's account until it is paid out or offset.
 *   3. the salon owes it — its subscription and its commission. It pays them by deduction
 *      from what the platform holds, not by sending money.
 *
 * So a salon's month ends in one number: held minus owed. Positive, the platform pays her.
 * Negative, she owes Touch, and the screen says so instead of showing a payable.
 *
 * The delivery fee is the platform's own line: the customer pays it at checkout, the salon
 * never keeps it, and it is never part of a salon's payable. Who physically collected it
 * depends on how the order was paid, and the readers below say which.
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

const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "ديسمبر 2026" / "December 2026": a month label in the reader's own language */
export function periodLabel(period: string, locale: "ar" | "en" = "ar"): string {
  const [y, m] = period.split("-").map(Number);
  const months = locale === "en" ? MONTHS_EN : MONTHS_AR;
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

/** an order whose money never became money: cancelled by someone, or closed for non-payment */
const DEAD: OrderStatus[] = ["CANCELLED", "EXPIRED"];

/** one seller's slice of one shop order, with the order facts that decide who holds the cash */
export type ShopPart = {
  /** null when Touch itself is the seller: that part's money is read from the order's lines */
  salonId: string | null;
  orderId: string;
  subtotal: number;
  commission: number;
  codCollectedAt: Date | null;
  order: {
    number: string;
    status: OrderStatus;
    paymentMethod: OrderPaymentMethod;
    paidAt: Date | null;
    deliveryFee: number;
  };
};

/**
 * Where a shop line's money is, today. This is the one decision the whole screen turns on:
 * the customer either paid Touch (the platform holds it) or paid at the door (the salon
 * holds it), and a line that is still in transit is not money yet.
 */
export type PartState = "HELD" | "SALON_CASH" | "IN_TRANSIT" | "AWAITING_PAYMENT" | "DEAD";

export function partState(p: ShopPart): PartState {
  if (DEAD.includes(p.order.status)) return "DEAD";
  if (p.order.paymentMethod === "INSTAPAY") {
    // the admin saw the transfer land: from here the platform is holding this money
    return p.order.paidAt ? "HELD" : "AWAITING_PAYMENT";
  }
  // cash on delivery: the seller took it at the door, so the platform never held a pound
  return p.codCollectedAt ? "SALON_CASH" : "IN_TRANSIT";
}

/**
 * Touch's own shop sales, and where their money is.
 *
 * A Touch product has no seller salon, so there is no part to read the money from: the
 * order's own lines are the sale, and they are read from the items. That is also why an
 * order placed before the platform had a fulfilment path counts here without anything
 * being migrated — the items were always there.
 *
 * The question is the same one the salon parts ask, answered for the platform: it holds
 * the money (the customer paid Touch by InstaPay), it took its own cash at the door, or
 * the money is still on its way. A cancelled order is nothing either way, and one that was
 * already paid is money the platform owes back to the customer.
 */
export type OwnState = "HELD" | "COLLECTED" | "IN_TRANSIT" | "AWAITING_PAYMENT" | "DEAD";

export type OwnShop = {
  /** orders that are Touch's alone and still stand: a mixed order is counted on the salon side */
  orders: number;
  /** the product lines on them, whatever the money is doing */
  sales: number;
  /** the customer paid Touch: the money is in the platform's own account */
  held: number;
  /** Touch's own courier took the cash at the door */
  collected: number;
  /** cash on delivery that has not been collected yet */
  inTransit: number;
  /** an InstaPay transfer nobody has confirmed */
  awaitingPayment: number;
  /** how many Touch parts are still waiting for their money */
  inTransitOrders: number;
  /** the delivery fee on Touch-only orders: a mixed order carries it once, on the salon side */
  delivery: number;
  /** orders that were cancelled or expired: not money */
  cancelled: number;
  cancelledValue: number;
  /** money the platform took and now has to give back, because the order was cancelled */
  refundDue: number;
};

export function ownStateOf(o: {
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  paidAt: Date | null;
  part: { status: OrderStatus; codCollectedAt: Date | null } | null;
}): OwnState {
  // a mixed order can lose its Touch part and keep the salon's: the platform's lines are
  // dead even though the order itself still stands
  if (DEAD.includes(o.status) || (o.part && DEAD.includes(o.part.status))) return "DEAD";
  if (o.paymentMethod === "INSTAPAY") return o.paidAt ? "HELD" : "AWAITING_PAYMENT";
  // cash on delivery: the money is the platform's once its own courier handed it over, and
  // an order already marked delivered was handed over even if the step was never pressed
  const collected = !!o.part?.codCollectedAt || o.status === "DELIVERED";
  return collected ? "COLLECTED" : "IN_TRANSIT";
}

export type StatementLine = { key: string; ar: string; en: string; amount: number; note?: string; /** how many items stand behind the line, printed beside its label */ count?: number };

/** one labelled group of lines: what she collected, what is held for her, what she owes */
export type StatementBlock = {
  key: "collected" | "held" | "owed";
  ar: string;
  en: string;
  hintAr: string;
  hintEn: string;
  lines: StatementLine[];
  total: number;
  totalAr: string;
  totalEn: string;
};

export type SalonMoney = {
  salonId: string;
  name: string;
  type: string;
  /** money the customer handed the salon itself: never the platform's to owe */
  collected: {
    bookingsCash: number;
    bookingsCard: number;
    bookingCount: number;
    /** how many payments are behind each of those two lines */
    bookingCountCash: number;
    bookingCountCard: number;
    shopCod: number;
    total: number;
  };
  /** shop money the platform received from the customer and is holding for her */
  held: {
    shopSales: number;
    shopOrders: number;
    shopCommission: number;
    /** the gross the platform received: the commission is taken off in `owed`, once */
    total: number;
  };
  /** what the platform is owed by the salon, and pays itself by deduction */
  owed: {
    subscription: number;
    commission: number;
    shopCommission: number;
    /** the delivery fee she took in cash at the door: Touch's money, in her hand */
    delivery: number;
    total: number;
  };
  /** the platform's own line: never her money, whichever way it was collected */
  delivery: { fee: number; withPlatform: number; withSalon: number };
  /** orders that are not money yet: cash not collected, a transfer not confirmed */
  inTransit: { cod: number; awaitingPayment: number; orders: number };
  /** this period's invoice when it has not been settled yet: shown, not subtracted twice */
  pendingSubscription: number;
  /** held.total − owed.total: positive = the platform owes her, negative = she owes Touch */
  net: number;
  /** transfers recorded for this period, money already moved by hand */
  transferred: number;
  /** net − transferred, the number the two screens must agree on */
  balance: number;
};

export type SalonStatement = SalonMoney & {
  period: string;
  salonName: string;
  blocks: StatementBlock[];
  transfers: { id: string; amount: number; method: string; reference: string | null; recordedAt: Date }[];
  /**
   * The month's bookings themselves, which is the figure the owner's home prints and no
   * ledger line explained: what was booked, what of it is still to come, and how much of
   * it is money she has recorded as taken.
   */
  booked: {
    /** confirmed or completed, anywhere in the month */
    count: number;
    value: number;
    /** a confirmed start after today: booked, not revenue yet */
    upcomingCount: number;
    upcomingValue: number;
    /** what the home screen calls this month's revenue: value minus the upcoming */
    toDate: number;
    /** payments recorded against those bookings, whichever day they were recorded */
    paid: number;
    /** toDate minus paid: booked and finished, with no payment written down */
    unpaid: number;
    unpaidCount: number;
  };
  /** every line behind the "owed" total, so a commission is never one anonymous number */
  owedLines: { id: string; ar: string; en: string; at: Date; amount: number }[];
};

type PeriodMoney = {
  period: string;
  rows: Map<string, SalonMoney>;
  /** one delivery line per order, so a mixed order never carries its fee twice */
  orderDelivery: Map<string, { fee: number; state: PartState }>;
  shop: { orders: number; cancelled: number };
  delivery: { total: number; withPlatform: number; withSalon: number };
  /** the platform's own shop sales, which belong to no salon at all */
  own: OwnShop;
};

/**
 * One month, read once, then handed to whichever screen asked: the salon's own statement
 * and the admin's money model must agree on the same numbers, and the only way to be sure
 * is for both to come from this one pass.
 */
async function periodMoney(period: string, onlySalonId?: string): Promise<PeriodMoney> {
  const { start, end } = periodRange(period);
  const salonFilter = onlySalonId ? { salonId: onlySalonId } : {};

  const [payments, ledger, transfers, parts, invoices, salons, ownOrders] = await Promise.all([
    // the booking money: a payment row exists only because the salon recorded it, in her hand
    db.payment.findMany({
      where: { createdAt: { gte: start, lt: end }, booking: salonFilter },
      select: { amount: true, method: true, booking: { select: { salonId: true } } },
    }),
    db.ledgerEntry.findMany({
      where: { occurredAt: { gte: start, lt: end }, ...(onlySalonId ? { salonId: onlySalonId } : {}) },
      select: { kind: true, amount: true, salonId: true },
    }),
    db.salonTransfer.findMany({
      where: { period, ...(onlySalonId ? { salonId: onlySalonId } : {}) },
      orderBy: { recordedAt: "desc" },
      select: { id: true, salonId: true, amount: true, method: true, reference: true, recordedAt: true },
    }),
    // the shop, as orders: who paid Touch and who paid at the door is a property of the order
    db.orderSeller.findMany({
      where: { createdAt: { gte: start, lt: end }, ...(onlySalonId ? { salonId: onlySalonId } : {}) },
      select: {
        salonId: true,
        orderId: true,
        subtotal: true,
        commission: true,
        codCollectedAt: true,
        order: { select: { number: true, status: true, paymentMethod: true, paidAt: true, deliveryFee: true } },
      },
    }),
    // an invoice for this period that nobody has settled yet is still owed, and is shown
    // as its own line so it can never be subtracted twice
    db.invoice.findMany({
      where: { period, status: "PENDING", ...(onlySalonId ? { salonId: onlySalonId } : {}) },
      select: { salonId: true, amount: true },
    }),
    db.salon.findMany({
      where: onlySalonId ? { id: onlySalonId } : {},
      select: { id: true, name: true, type: true },
    }),
    // Touch's own products: the sale is the order's own lines, not a seller's part
    onlySalonId
      ? Promise.resolve([])
      : db.order.findMany({
          where: { createdAt: { gte: start, lt: end }, items: { some: { salonId: null } } },
          select: {
            id: true,
            number: true,
            status: true,
            paymentMethod: true,
            paidAt: true,
            deliveryFee: true,
            items: { where: { salonId: null }, select: { price: true, qty: true } },
            sellers: { select: { salonId: true, status: true, codCollectedAt: true } },
          },
        }),
  ]);

  const rows = new Map<string, SalonMoney>();
  for (const s of salons) {
    rows.set(s.id, {
      salonId: s.id,
      name: s.name,
      type: s.type,
      collected: { bookingsCash: 0, bookingsCard: 0, bookingCount: 0, bookingCountCash: 0, bookingCountCard: 0, shopCod: 0, total: 0 },
      held: { shopSales: 0, shopOrders: 0, shopCommission: 0, total: 0 },
      owed: { subscription: 0, commission: 0, shopCommission: 0, delivery: 0, total: 0 },
      delivery: { fee: 0, withPlatform: 0, withSalon: 0 },
      inTransit: { cod: 0, awaitingPayment: 0, orders: 0 },
      pendingSubscription: 0,
      net: 0,
      transferred: 0,
      balance: 0,
    });
  }
  const rowOf = (salonId: string) => rows.get(salonId);

  for (const p of payments) {
    const row = p.booking?.salonId ? rowOf(p.booking.salonId) : undefined;
    if (!row) continue;
    // cash and card both land in the salon's hand: the card is taken on her own terminal,
    // so the platform is not in the middle of either payment
    if (p.method === "CASH") {
      row.collected.bookingsCash += p.amount;
      row.collected.bookingCountCash += 1;
    } else {
      row.collected.bookingsCard += p.amount;
      row.collected.bookingCountCard += 1;
    }
    row.collected.bookingCount += 1;
  }

  for (const l of ledger) {
    if (!l.salonId) continue;
    const row = rowOf(l.salonId);
    if (!row) continue;
    // the ledger is the record of what was charged: the month's subscription and the
    // commission on card bookings, each line at the rate it was charged at. Shop money is read from the orders themselves below.
    if (l.kind === "SUBSCRIPTION") row.owed.subscription += l.amount;
    else if (l.kind === "COMMISSION") row.owed.commission += l.amount;
  }

  for (const i of invoices) {
    const row = rowOf(i.salonId);
    if (row) row.pendingSubscription += i.amount;
  }

  for (const t of transfers) {
    const row = rowOf(t.salonId);
    if (row) row.transferred += t.amount;
  }

  const shop = { orders: 0, cancelled: 0 };
  const delivery = { total: 0, withPlatform: 0, withSalon: 0 };
  const orderDelivery = new Map<string, { fee: number; state: PartState }>();
  const seenOrders = new Set<string>();
  // one delivery fee per order, decided once every part of that order is known. Both
  // directions of a mixed order lose the fee otherwise: Touch's part cancelled while the
  // salon ships, and the salon declining while Touch still ships. So every part counts
  // here, Touch's included, and only the money below is the salon's alone.
  const orderFees = new Map<string, { fee: number; firstSalonId: string | null; states: { state: PartState; touch: boolean }[] }>();

  for (const part of parts as ShopPart[]) {
    const state = partState(part);
    const fee = orderFees.get(part.orderId);
    if (fee) fee.states.push({ state, touch: !part.salonId });
    else orderFees.set(part.orderId, { fee: part.order.deliveryFee, firstSalonId: part.salonId, states: [{ state, touch: !part.salonId }] });
    // Touch's own part is not a salon's: its money is read from the order's lines below, and
    // counting it here as well would put the same order in the shop twice
    if (!part.salonId) continue;
    const row = rowOf(part.salonId);
    if (!seenOrders.has(part.orderId)) {
      seenOrders.add(part.orderId);
      if (state === "DEAD") shop.cancelled += 1;
      else shop.orders += 1;
    }
    if (!row) continue;

    if (state === "HELD") {
      row.held.shopSales += part.subtotal;
      row.held.shopCommission += part.commission;
      row.held.shopOrders += 1;
    } else if (state === "SALON_CASH") {
      // she took the cash at the door: her money, and the platform never held it
      row.collected.shopCod += part.subtotal;
    } else if (state === "IN_TRANSIT" || state === "AWAITING_PAYMENT") {
      row.inTransit[state === "IN_TRANSIT" ? "cod" : "awaitingPayment"] += part.subtotal;
      row.inTransit.orders += 1;
    }
  }

  // the delivery fee is one line per order, never one per seller: a mixed order carries
  // it once, and it is the platform's money either way
  for (const [orderId, o] of orderFees) {
    const dead = o.states.every((s) => s.state === "DEAD");
    // the platform received this fee, whether the customer paid it to Touch or Touch's own
    // courier took it at the door
    const withPlatform = o.states.some((s) => s.state === "HELD" || (s.touch && s.state === "SALON_CASH"));
    // a salon only owes the fee it actually took in cash at its own door
    const cash = o.states.some((s) => s.state === "SALON_CASH" && !s.touch);
    const state = dead ? "DEAD" : withPlatform ? "HELD" : cash ? "SALON_CASH" : o.states[0].state;
    orderDelivery.set(orderId, { fee: o.fee, state });
    if (dead) continue;
    // an order with no salon in it is Touch's own: its fee is counted with its own sales
    // below, and counting it here as well would put the same fee in twice
    if (!o.states.some((s) => !s.touch)) continue;
    delivery.total += o.fee;
    if (withPlatform) delivery.withPlatform += o.fee;
    if (cash) delivery.withSalon += o.fee;
    const row = o.firstSalonId ? rowOf(o.firstSalonId) : undefined;
    if (!row) continue;
    row.delivery.fee += o.fee;
    if (withPlatform) row.delivery.withPlatform += o.fee;
    if (cash) row.delivery.withSalon += o.fee;
  }

  // Touch's own sales: read from the lines themselves, because no salon part exists to
  // carry them, and a salon's statement must never see a pound of it
  const own: OwnShop = {
    orders: 0,
    sales: 0,
    held: 0,
    collected: 0,
    inTransit: 0,
    awaitingPayment: 0,
    inTransitOrders: 0,
    delivery: 0,
    cancelled: 0,
    cancelledValue: 0,
    refundDue: 0,
  };
  for (const o of ownOrders) {
    const subtotal = o.items.reduce((n, i) => n + i.price * i.qty, 0);
    const part = o.sellers.find((s) => !s.salonId) ?? null;
    // a mixed order is already counted once, on the salon side above, and its delivery fee
    // is counted there too: only an order that is Touch's alone is a Touch order here
    const mixed = o.sellers.some((s) => !!s.salonId);
    const touchOnly = !mixed;
    const state = ownStateOf({ status: o.status, paymentMethod: o.paymentMethod, paidAt: o.paidAt, part });
    if (state === "DEAD") {
      if (touchOnly) {
        own.cancelled += 1;
        own.cancelledValue += subtotal + o.deliveryFee;
      }
      // the platform took this money and now owes it back to the customer. On a mixed order
      // it gives back its own lines only; the delivery fee was the order's, not its share.
      if (o.paidAt || part?.codCollectedAt) own.refundDue += touchOnly ? subtotal + o.deliveryFee : subtotal;
      continue;
    }
    if (touchOnly) own.orders += 1;
    own.sales += subtotal;
    if (state === "HELD") own.held += subtotal;
    else if (state === "COLLECTED") own.collected += subtotal;
    else if (state === "IN_TRANSIT") {
      own.inTransit += subtotal;
      own.inTransitOrders += 1;
    } else {
      own.awaitingPayment += subtotal;
      own.inTransitOrders += 1;
    }
    if (!mixed) own.delivery += o.deliveryFee;
  }

  for (const row of rows.values()) {
    row.collected.total = row.collected.bookingsCash + row.collected.bookingsCard + row.collected.shopCod;
    // held is the gross the platform received. The commission is one debt, in `owed`, and
    // taking it off here as well would charge the salon twice and flip the sign.
    row.held.total = row.held.shopSales;
    row.owed.shopCommission = row.held.shopCommission;
    // the delivery fee a salon took in cash at the door is the platform's money sitting in
    // her hand, so it is a debt like the subscription, not a platform cost she never saw
    row.owed.delivery = row.delivery.withSalon;
    row.owed.total = row.owed.subscription + row.owed.commission + row.owed.shopCommission + row.owed.delivery;
    // the whole point: only money the platform holds can be owed to her, and only what she
    // owes can be taken off it
    row.net = row.held.total - row.owed.total;
    row.balance = row.net - row.transferred;
  }

  return { period, rows, orderDelivery, shop, delivery, own };
}

/** the three blocks one salon reads, in the order money actually moves */
function blocksOf(row: SalonMoney): StatementBlock[] {
  return [
    {
      key: "collected",
      ar: "حصّلته بنفسك",
      en: "You collected it yourself",
      hintAr: "الفلوس دي وصلت لك إنتي، مش للمنصة — فمفيش حد مدين لك بيها.",
      hintEn: "This money reached you, not the platform, so nobody owes it to you.",
      lines: [
        { key: "bookingsCash", ar: "حجوزات اتدفعت كاش في الصالون", en: "Bookings paid in cash in the salon", amount: row.collected.bookingsCash, count: row.collected.bookingCountCash },
        { key: "bookingsCard", ar: "حجوزات اتدفعت كارت على ماكينتك", en: "Bookings paid by card on your own terminal", amount: row.collected.bookingsCard, count: row.collected.bookingCountCard },
        { key: "shopCod", ar: "طلبات متجر استلمتي كاشها عند التسليم", en: "Shop orders you collected in cash at the door", amount: row.collected.shopCod },
      ],
      total: row.collected.total,
      totalAr: "الإجمالي اللي في إيدك",
      totalEn: "Total in your hand",
    },
    {
      key: "held",
      ar: "فلوس المنصة بتحتفظ بها لك",
      en: "Money the platform holds for you",
      hintAr: "العميلة دفعت للمنصة، والمنصة هتدفعهم لك أو تخصم منهم اللي عليك. عمولة المتجر متحسوبة في اللي عليك تحت.",
      hintEn: "The customer paid the platform, and it pays this out to you or offsets what you owe. The shop commission is counted in what you owe, below.",
      lines: [
        { key: "shopSales", ar: "طلبات متجر مدفوعة للمنصة", en: "Shop orders the customer paid to Touch", amount: row.held.shopSales },
      ],
      total: row.held.total,
      totalAr: "اللي المنصة شايلاه لك",
      totalEn: "What the platform holds for you",
    },
    {
      key: "owed",
      ar: "مستحق عليك للمنصة",
      en: "Owed by you to Touch",
      hintAr: "بيتخصم من فلوس المتجر اللي عند المنصة — مش بتحوّلي حاجة.",
      hintEn: "This is deducted from the shop money the platform holds — you send nothing.",
      lines: [
        { key: "subscription", ar: "اشتراكك الشهري", en: "Your monthly subscription", amount: -row.owed.subscription },
        { key: "commission", ar: "عمولة الحجوزات بالكارت", en: "Commission on card bookings", amount: -row.owed.commission },
        { key: "shopCommissionOwed", ar: "عمولة المتجر", en: "Shop commission", amount: -row.owed.shopCommission },
        // only when she actually took one in cash: a fee she never touched is not her debt
        ...(row.owed.delivery
          ? [{ key: "deliveryOwed", ar: "توصيل Touch استلمتيه كاش مع الطلب", en: "Touch delivery you took in cash at the door", amount: -row.owed.delivery }]
          : []),
      ],
      total: row.owed.total,
      totalAr: "الإجمالي اللي عليك",
      totalEn: "Total you owe",
    },
  ];
}

/**
 * One salon's month. Every pound is in exactly one of three places, and the number at the
 * end says which way the money goes: "the platform owes you" or "you owe Touch".
 */
export async function salonStatement(salonId: string, period: string): Promise<SalonStatement | null> {
  const { rows } = await periodMoney(period, salonId);
  const row = rows.get(salonId);
  if (!row) return null;
  const { start, end } = periodRange(period);
  // the same line the home screen draws: today is still today until Cairo midnight
  const p = partsIn(new Date(), TZ);
  const tomorrow = utcFromZoned(TZ, p.y, p.m, p.d + 1, 0, 0);
  const [transfers, monthBookings, owedEntries] = await Promise.all([
    db.salonTransfer.findMany({
      where: { salonId, period },
      orderBy: { recordedAt: "desc" },
      select: { id: true, amount: true, method: true, reference: true, recordedAt: true },
    }),
    db.booking.findMany({
      where: { salonId, startsAt: { gte: start, lt: end }, status: { in: ["CONFIRMED", "COMPLETED"] } },
      select: { price: true, startsAt: true, payment: { select: { amount: true } } },
    }),
    db.ledgerEntry.findMany({
      where: { salonId, occurredAt: { gte: start, lt: end }, kind: { in: ["COMMISSION", "SUBSCRIPTION"] } },
      orderBy: { occurredAt: "desc" },
      select: {
        id: true,
        kind: true,
        amount: true,
        occurredAt: true,
        description: true,
        booking: { select: { service: { select: { name: true } }, customer: { select: { name: true } } } },
      },
    }),
  ]);

  const booked = { count: 0, value: 0, upcomingCount: 0, upcomingValue: 0, toDate: 0, paid: 0, unpaid: 0, unpaidCount: 0 };
  for (const b of monthBookings) {
    booked.count += 1;
    booked.value += b.price;
    const upcoming = b.startsAt >= tomorrow;
    if (upcoming) {
      booked.upcomingCount += 1;
      booked.upcomingValue += b.price;
    } else {
      if (b.payment) booked.paid += b.payment.amount;
      else booked.unpaidCount += 1;
    }
  }
  booked.toDate = booked.value - booked.upcomingValue;
  booked.unpaid = booked.toDate - booked.paid;

  // the subscription is the month's one line; a commission is one line per booking, and
  // the booking is what makes it readable: which visit, whose, on what day
  const owedLines = owedEntries.map((l) => {
    const service = l.booking?.service?.name ?? null;
    const customer = l.booking?.customer?.name ?? null;
    const what = [service, customer].filter(Boolean).join(" · ");
    return {
      id: l.id,
      ar: l.kind === "SUBSCRIPTION" ? "اشتراك الشهر" : what ? `عمولة · ${what}` : `عمولة · ${l.description}`,
      en: l.kind === "SUBSCRIPTION" ? "This month's subscription" : what ? `Commission · ${what}` : `Commission · ${l.description}`,
      at: l.occurredAt,
      amount: l.amount,
    };
  });

  return { ...row, period, salonName: row.name, blocks: blocksOf(row), transfers, booked, owedLines };
}

export type PlatformMoney = {
  period: string;
  /** what the platform earned this month, from where: the income statement, not a payable */
  earned: {
    subscription: number;
    bookingCommission: number;
    /** Touch's own products, sold by the platform itself */
    ownShopSales: number;
    shopCommission: number;
    delivery: number;
    total: number;
  };
  /** cash in the salons' own hands: theirs, and never a platform payable */
  cashInSalonsHands: { bookings: number; shopCod: number; total: number; deliveryWithThem: number };
  /** shop money the platform is holding for salons */
  heldForSalons: { shopSales: number; shopCommission: number; total: number; deliveryWithPlatform: number };
  /** what the salons owe the platform, and how much of it is already deducted */
  owedBySalons: {
    subscription: number;
    commission: number;
    shopCommission: number;
    /** delivery fees the salons took in cash at the door: Touch's money, in their hands */
    delivery: number;
    total: number;
    deducted: number;
    stillOwed: number;
    salonsOwing: number;
  };
  /** what is still in transit: not money yet, on either side */
  inTransit: { cod: number; awaitingPayment: number; orders: number };
  shop: { sales: number; orders: number; cancelled: number };
  /**
   * Touch's own shop sales, in the same three places money can be: held by the platform,
   * collected at the door, or still on its way. It is the platform's own money, so it is
   * counted here and never in a salon's payable.
   */
  ownShop: OwnShop;
  bookings: { revenue: number; count: number };
  salons: SalonMoney[];
  totals: { payable: number; owed: number; transferred: number; balance: number; cashInSalonsHands: number };
};

/**
 * The platform's month: three separate questions answered separately, because the one
 * number that used to be here — everything a salon touched, minus what it owed — was a
 * payable the platform never actually held.
 */
export async function platformMoney(period: string): Promise<PlatformMoney> {
  const { period: p, rows, shop, delivery, own } = await periodMoney(period);

  const list = [...rows.values()].filter(
    (r) =>
      r.collected.total ||
      r.held.total ||
      r.owed.total ||
      r.transferred ||
      r.inTransit.orders ||
      r.delivery.fee ||
      r.pendingSubscription
  );
  // the biggest movement first: a payable or a debt, whichever it is
  list.sort((a, b) => b.balance - a.balance);

  const sum = (pick: (r: SalonMoney) => number) => list.reduce((a, r) => a + pick(r), 0);

  const subscription = sum((r) => r.owed.subscription);
  const commission = sum((r) => r.owed.commission);
  const shopCommission = sum((r) => r.owed.shopCommission);
  const deliveryOwed = sum((r) => r.owed.delivery);
  const owedTotal = subscription + commission + shopCommission + deliveryOwed;
  const payable = sum((r) => Math.max(0, r.net));
  const stillOwed = sum((r) => Math.max(0, -r.net));
  // how much of the debt the platform already took off the money it holds
  const deducted = Math.min(owedTotal, sum((r) => Math.min(r.owed.total, r.held.total)));

  return {
    period: p,
    earned: {
      subscription,
      bookingCommission: commission,
      ownShopSales: own.sales,
      shopCommission,
      delivery: delivery.total + own.delivery,
      total: subscription + commission + shopCommission + delivery.total + own.sales + own.delivery,
    },
    cashInSalonsHands: {
      bookings: sum((r) => r.collected.bookingsCash + r.collected.bookingsCard),
      shopCod: sum((r) => r.collected.shopCod),
      total: sum((r) => r.collected.total),
      deliveryWithThem: delivery.withSalon,
    },
    heldForSalons: {
      shopSales: sum((r) => r.held.shopSales),
      shopCommission: sum((r) => r.held.shopCommission),
      total: sum((r) => r.held.total),
      deliveryWithPlatform: delivery.withPlatform,
    },
    owedBySalons: {
      subscription,
      commission,
      shopCommission,
      delivery: deliveryOwed,
      total: owedTotal,
      deducted,
      stillOwed,
      salonsOwing: list.filter((r) => r.net < 0).length,
    },
    inTransit: {
      cod: sum((r) => r.inTransit.cod) + own.inTransit,
      awaitingPayment: sum((r) => r.inTransit.awaitingPayment) + own.awaitingPayment,
      orders: sum((r) => r.inTransit.orders) + own.inTransitOrders,
    },
    shop: {
      sales: sum((r) => r.held.shopSales + r.collected.shopCod + r.inTransit.cod + r.inTransit.awaitingPayment) + own.sales,
      orders: shop.orders + own.orders,
      cancelled: shop.cancelled + own.cancelled,
    },
    ownShop: own,
    bookings: { revenue: sum((r) => r.collected.bookingsCash + r.collected.bookingsCard), count: sum((r) => r.collected.bookingCount) },
    salons: list,
    totals: {
      payable,
      owed: stillOwed,
      transferred: sum((r) => r.transferred),
      balance: sum((r) => r.balance),
      cashInSalonsHands: sum((r) => r.collected.total),
    },
  };
}
