// All money in the database is stored as integer piasters (1 EGP = 100).
// Nothing here rounds a commission onto a booking: the ledger keeps its own lines.

export const EGP = 100;

export function egp(pounds: number): number {
  return Math.round(pounds * EGP);
}

/** 35000 -> "350"  |  3550 -> "3.5" */
export function egpNumber(piasters: number): string {
  const pounds = piasters / EGP;
  const plain = Number.isInteger(pounds) ? String(pounds) : pounds.toFixed(2).replace(/0$/, "");
  // thousands grouped, so a reader can size the number at a glance: 20,166.5, not 20166.5
  const [whole, fraction] = plain.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** the currency each market prices in */
export const CURRENCIES = {
  EGP: { ar: "ج.م", en: "EGP", country: "EG" },
  SAR: { ar: "ر.س", en: "SAR", country: "SA" },
  AED: { ar: "د.إ", en: "AED", country: "AE" },
  EUR: { ar: "€", en: "EUR", country: "CY" },
} as const;
export type Currency = keyof typeof CURRENCIES;

/** money in a salon's own currency, in the reader's language */
export function moneyLabel(amount: number, currency: Currency = "EGP", locale: "ar" | "en" = "ar"): string {
  return `${egpNumber(amount)} ${CURRENCIES[currency]?.[locale] ?? currency}`;
}

/** 35000 -> "350 EGP" when the reader is on English */
export function formatEGPIn(piasters: number, locale: "ar" | "en", currency: Currency = "EGP"): string {
  return moneyLabel(piasters, currency, locale);
}

/** 35000 -> "350 ج.م" */
export function formatEGP(piasters: number): string {
  return `${egpNumber(piasters)} ج.م`;
}

/** commission on a service price, in piasters (350 ج.م at 5% -> 17.5 ج.م) */
export function commissionFor(price: number, rate = 0.05): number {
  return Math.round(price * rate);
}

export function sumPiasters(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}
