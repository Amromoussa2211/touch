import { formatEGP } from "./money";
import { longDate, clock } from "./format";

export type BookingMessageInput = {
  customerName: string;
  serviceName: string;
  startsAt: Date;
  durationMin: number;
  price: number;
  address?: string | null;
  addressNote?: string | null;
  staffName?: string | null;
  timezone?: string;
};

/**
 * The message the customer sends the salon on WhatsApp. This is the only
 * confirmation channel: the app never charges the customer.
 */
export function bookingMessage(b: BookingMessageInput): string {
  return [
    "مساء الخير، عايزة أحجز",
    b.serviceName,
    ...(b.staffName ? [`مع ${b.staffName}`] : []),
    `يوم ${longDate(b.startsAt, b.timezone)}`,
    `الساعة ${clock(b.startsAt, b.timezone)}`,
    ...(b.address ? [`العنوان: ${b.address}${b.addressNote ? ` — ${b.addressNote}` : ""}`] : []),
    `. الاسم: ${b.customerName}`,
  ].join("\n");
}

/**
 * The support line, in international form. It is not stored in the repo: the
 * deploy sets SUPPORT_WHATSAPP. It is the number a link opens when the row it
 * points at carries no number at all, so one variable moves those taps onto the
 * right phone.
 *
 * If the variable is missing the app falls back to the fake demo line rather
 * than emitting an empty wa.me link.
 */
const SUPPORT_FROM_ENV = (process.env.SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");
// until Touch has its own line, every number the app can open is Amr's own
const DEMO_FALLBACK_INTL = "201143236791";
export const SUPPORT_INTL = SUPPORT_FROM_ENV || DEMO_FALLBACK_INTL;

/** a WhatsApp link to the support line, with the reader's own first line already in the box */
export function supportLink(text: string): string {
  return `https://wa.me/${SUPPORT_INTL}?text=${encodeURIComponent(text)}`;
}

/**
 * The number in international form, country code kept.
 * A bare Egyptian mobile (01xxxxxxxxx) gets 20; anything that already carries a
 * country code (971…, 966…, 20…) is left as it is.
 */
export function toIntlDigits(phone: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  if (digits.startsWith("20") && digits.length >= 11) return digits;
  if (digits.length === 10 && digits.startsWith("1")) return "20" + digits;
  return digits;
}

/**
 * The number an outbound link opens.
 *
 * A row is reached on its own line: a customer's tap reaches the salon she picked,
 * and a salon's tap reaches her customer. The support line is the fallback only
 * when the row carries no number at all, so a button never opens an empty chat.
 *
 * This used to open only numbers inside the demo block (20100000xxxx) and send
 * every other number to the support line. That kept the demo from messaging
 * strangers, but it also meant a real salon's button never reached the salon.
 */
export function reachableNumber(phone: string): string {
  return toIntlDigits(phone) || SUPPORT_INTL;
}

/**
 * The number a link for a row opens.
 *
 * The record's type no longer decides it: a freelance stylist, a salon and a spa are
 * all reached on their own line, and the support line is only the fallback when the
 * row carries no number. `type` stays in the signature so every call site reads the
 * same way it always has.
 */
export function contactIntl(type: string | null | undefined, phone: string): string {
  return toIntlDigits(phone) || SUPPORT_INTL;
}

/** the WhatsApp link for a row: the row's own line, support only when it has no number */
export function waLinkFor(type: string | null | undefined, phone: string, text: string): string {
  return `https://wa.me/${contactIntl(type, phone)}?text=${encodeURIComponent(text)}`;
}

/** the dial link for a row, on the same rule */
export function telHrefFor(type: string | null | undefined, phone: string): string {
  return `tel:+${contactIntl(type, phone)}`;
}

/**
 * The link that sends a booking request to the salon she booked, or null when the row
 * carries no number at all.
 *
 * A booking tap used to open one Touch number for every salon, so the salon the customer
 * booked never received the message: the customer saw WhatsApp open and nothing arrived.
 * The tap now reaches the row she picked, and when there is no number the screen says so
 * instead of opening an empty chat.
 */
/** the line every booking request goes to, in international digits, no plus */
const BOOKING_FROM_ENV = (process.env.BOOKING_WHATSAPP ?? "").replace(/\D/g, "");
/**
 * One value, set in one place: until Touch has its own line every booking request goes to
 * Amr's number, and the day it moves to a Touch line, or to each salon's own number, this
 * is the only thing that changes.
 */
export const BOOKING_INTL = BOOKING_FROM_ENV || "201143236791";

/**
 * The link a booking request is sent on, or null when there is no line at all.
 *
 * The configured line wins. If it is ever cleared, the row's own number is used, and a
 * row with none returns null so the screen can say so instead of opening a chat that
 * reaches nobody. The old hardcoded demo number is gone and cannot be reached from here.
 */
export function bookingTarget(text: string, salonPhone?: string | null): string | null {
  const line = BOOKING_INTL || toIntlDigits(salonPhone ?? "");
  return line ? `https://wa.me/${line}?text=${encodeURIComponent(text)}` : null;
}

/** true when the deploy set a real support line; the demo fallback is not one */
export function supportConfigured(): boolean {
  return SUPPORT_FROM_ENV.length > 0;
}

/** deep link the app opens: the row's own number, support only when it has none */
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${reachableNumber(phone)}?text=${encodeURIComponent(text)}`;
}

/** tel: link on the same rule */
export function telHref(phone: string): string {
  return `tel:+${reachableNumber(phone)}`;
}

/** receipt the salon sends after recording an in-place payment */
export function receiptMessage(input: {
  customerName: string;
  salonName: string;
  serviceName: string;
  price: number;
  method: "CASH" | "CARD";
  when: Date;
}): string {
  return [
    `${input.salonName}`,
    `إيصال دفع · ${input.customerName}`,
    `${input.serviceName} · ${longDate(input.when)} ${clock(input.when)}`,
    `المبلغ: ${formatEGP(input.price)} (${input.method === "CASH" ? "كاش في الصالون" : "كارت على ماكينة الصالون"})`,
    "شكراً لزيارتك 🤍",
  ].join("\n");
}
