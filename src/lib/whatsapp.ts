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
const DEMO_FALLBACK_INTL = "201000000099";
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
 * The line a booking request is sent to: one Touch number, the SUPPORT_WHATSAPP value,
 * for every salon type, until real salons carry real numbers.
 *
 * It is its own function so that switching a booking onto the salon's own line later is
 * one change here, and so the row's own number stays the rule everywhere else: the salon
 * page chips (waLinkFor, telHrefFor) and the owner-side customer buttons keep pointing at
 * the salon or the customer they name.
 */
export function bookingLineLink(text: string): string {
  return `https://wa.me/${SUPPORT_INTL}?text=${encodeURIComponent(text)}`;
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
