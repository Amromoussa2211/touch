/**
 * Business rules that Amr may still change. They live in config, not in code.
 * An individual stylist pays no monthly subscription; a salon pays 499/month.
 * Commission is 4% of a card booking for both (1% until 19 Dec 2026): it covers the payment
 * gateway's 2.5% + 2.5 EGP, and cash carries none. Each provider type has its own setting.
 *
 * The rate is also written out in words on the screens, in the terms and in the docs. Those
 * are copy, not code: changing the rate here means updating them too (search for "4%").
 */
/** an env number: a blank or non-numeric variable falls back instead of becoming 0 */
function envNum(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const v = Number(raw);
  return Number.isFinite(v) ? v : fallback;
}

export const CONFIG = {
  /** piasters per month for a salon; 49900 = 499 ج.م */
  salonSubscriptionPrice: envNum(process.env.SALON_SUB_PRICE, 49900),
  /** piasters per month for an individual stylist; 0 = no monthly subscription at all */
  individualSubscriptionPrice: envNum(process.env.INDIVIDUAL_SUB_PRICE, 0),
  /** commission taken per card booking, per provider type (0.04 = 4%) */
  salonCommissionRate: envNum(process.env.SALON_COMMISSION_RATE, 0.04),
  individualCommissionRate: envNum(process.env.INDIVIDUAL_COMMISSION_RATE, 0.04),
  /** where an individual stylist delivers: HER_PLACE | CUSTOMER_PLACE | BOTH */
  individualServicePlace: (process.env.INDIVIDUAL_SERVICE_PLACE ?? "CUSTOMER_PLACE") as "HER_PLACE" | "CUSTOMER_PLACE" | "BOTH",
  /** how long an individual stylist needs to reach the customer, in minutes */
  individualTravelMin: envNum(process.env.INDIVIDUAL_TRAVEL_MIN, 30),
  /** how many stamps complete a loyalty card; a reward is ready at this number */
  loyaltyStampsRequired: envNum(process.env.LOYALTY_STAMPS, 10),
  /** FREE_SERVICE = the reward visit is free; DISCOUNT is left open for Amr to switch to */
  loyaltyRewardType: (process.env.LOYALTY_REWARD ?? "FREE_SERVICE") as "FREE_SERVICE" | "DISCOUNT",
  /** login code: length, lifetime, how many sends per phone, how many wrong tries */
  otpLength: envNum(process.env.OTP_LENGTH, 6),
  otpLifetimeMinutes: envNum(process.env.OTP_TTL_MIN, 5),
  otpMaxSends: envNum(process.env.OTP_MAX_SENDS, 3),
  otpSendWindowMinutes: envNum(process.env.OTP_SEND_WINDOW_MIN, 15),
  otpMaxAttempts: envNum(process.env.OTP_MAX_ATTEMPTS, 5),
  /** how many codes one address may ask for in the send window, across every phone */
  otpIpSends: envNum(process.env.OTP_IP_SENDS, 12),
  /** how many codes one address may try to prove in the verify window, across every phone */
  otpIpVerifies: envNum(process.env.OTP_IP_VERIFIES, 25),
  /** no WhatsApp/SMS provider is wired yet: the demo shows the code in a labelled banner */
  demoOtpBanner: process.env.DEMO_OTP_BANNER !== "0",
  /** where uploaded photos are written (local disk; swap for blob storage in production) */
  uploadDir: process.env.UPLOAD_DIR ?? "public/uploads",
  /**
   * The shop's InstaPay link. One setting, so it changes in one place: here, or by setting
   * SHOP_INSTAPAY_URL in the deploy. The checkout never hardcodes it.
   */
  shopInstapayUrl: (process.env.SHOP_INSTAPAY_URL ?? "").trim() || "https://ipn.eg/S/amr_kaza/instapay/2eTug2",
};

  /** cash payments carry no commission unless this is turned on */
export const COMMISSION_ON_CASH = process.env.COMMISSION_ON_CASH === "1";

/** commission rate for a provider type */
export function commissionRateFor(type: string): number {
  return type === "INDIVIDUAL" ? CONFIG.individualCommissionRate : CONFIG.salonCommissionRate;
}

/**
 * Commission depends on how the customer paid, not on the booking:
 * card = rate, cash = zero (until Amr decides otherwise via COMMISSION_ON_CASH).
 */
export function commissionForPayment(price: number, type: string, method: string | null): number {
  const rate = commissionRateFor(type);
  if (method === "CASH" && !COMMISSION_ON_CASH) return 0;
  if (method !== "CARD" && method !== "CASH") return 0;
  return Math.round(price * rate);
}

export const SERVICE_PLACE_LABEL: Record<string, string> = {
  HER_PLACE: "عندها في مكانها",
  CUSTOMER_PLACE: "بتيجي لك البيت",
  BOTH: "عندها أو بتيجي لك البيت",
};
