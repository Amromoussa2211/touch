/**
 * Business rules that Amr may still change. They live in config, not in code.
 * An individual stylist pays no monthly subscription; a salon pays 499/month.
 * Commission is 1% per booking for both for now, and each provider type has its own setting.
 */
export const CONFIG = {
  /** piasters per month for a salon; 49900 = 499 ج.م */
  salonSubscriptionPrice: process.env.SALON_SUB_PRICE ? Number(process.env.SALON_SUB_PRICE) : 49900,
  /** piasters per month for an individual stylist; 0 = no monthly subscription at all */
  individualSubscriptionPrice: process.env.INDIVIDUAL_SUB_PRICE ? Number(process.env.INDIVIDUAL_SUB_PRICE) : 0,
  /** commission taken per booking, per provider type (0.01 = 1%) */
  salonCommissionRate: process.env.SALON_COMMISSION_RATE ? Number(process.env.SALON_COMMISSION_RATE) : 0.01,
  individualCommissionRate: process.env.INDIVIDUAL_COMMISSION_RATE ? Number(process.env.INDIVIDUAL_COMMISSION_RATE) : 0.01,
  /** where an individual stylist delivers: HER_PLACE | CUSTOMER_PLACE | BOTH */
  individualServicePlace: (process.env.INDIVIDUAL_SERVICE_PLACE ?? "CUSTOMER_PLACE") as "HER_PLACE" | "CUSTOMER_PLACE" | "BOTH",
  /** how long an individual stylist needs to reach the customer, in minutes */
  individualTravelMin: process.env.INDIVIDUAL_TRAVEL_MIN ? Number(process.env.INDIVIDUAL_TRAVEL_MIN) : 30,
  /** how many stamps complete a loyalty card; a reward is ready at this number */
  loyaltyStampsRequired: process.env.LOYALTY_STAMPS ? Number(process.env.LOYALTY_STAMPS) : 10,
  /** FREE_SERVICE = the reward visit is free; DISCOUNT is left open for Amr to switch to */
  loyaltyRewardType: (process.env.LOYALTY_REWARD ?? "FREE_SERVICE") as "FREE_SERVICE" | "DISCOUNT",
  /** login code: length, lifetime, how many sends per phone, how many wrong tries */
  otpLength: Number(process.env.OTP_LENGTH ?? 6),
  otpLifetimeMinutes: Number(process.env.OTP_TTL_MIN ?? 5),
  otpMaxSends: Number(process.env.OTP_MAX_SENDS ?? 3),
  otpSendWindowMinutes: Number(process.env.OTP_SEND_WINDOW_MIN ?? 15),
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
  /** no WhatsApp/SMS provider is wired yet: the demo shows the code in a labelled banner */
  demoOtpBanner: process.env.DEMO_OTP_BANNER !== "0",
  /** where uploaded photos are written (local disk; swap for blob storage in production) */
  uploadDir: process.env.UPLOAD_DIR ?? "public/uploads",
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
