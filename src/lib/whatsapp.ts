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

/** the demo's own number block: 0100 000 0xxx locally, 2010 0000 xxxx in international form */
const DEMO_EG_INTL = /^20100000\d{4}$/;

/**
 * The support line, in international form. It is not stored in the repo: the
 * deploy sets SUPPORT_WHATSAPP. Every outbound number resolves to it, so one
 * variable moves the whole demo onto the right phone.
 *
 * If the variable is missing the app falls back to the fake demo line rather
 * than emitting an empty wa.me link; it never falls back to a real number.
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

/** only numbers inside the demo block may ever be opened: a real row cannot leak out */
export function isDemoNumber(intl: string): boolean {
  return DEMO_EG_INTL.test(intl);
}

/**
 * The number an outbound link opens.
 *
 * This is the demo build, so every row resolves to the support line: a tap on a
 * salon's WhatsApp, a stylist's dial button, a booking confirmation, an owner's
 * message to a customer or the help screen all reach Amr, and no other number is
 * ever opened. One rule here covers every screen that links out.
 */
export function demoNumber(_phone: string): string {
  return SUPPORT_INTL;
}

/** deep link the app opens; never emits a number outside the demo block */
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${demoNumber(phone)}?text=${encodeURIComponent(text)}`;
}

/** tel: link with the same guard */
export function telHref(phone: string): string {
  return `tel:+${demoNumber(phone)}`;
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
