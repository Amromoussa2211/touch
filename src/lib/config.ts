/**
 * Rules that are set in a deploy, not in the app: OTP limits, the demo banner, where photos
 * are written, the shop's InstaPay link.
 *
 * Every money number lives in src/lib/money-settings.ts instead, because those are edited
 * at runtime from /admin/settings and written to the database with an audit row. Nothing
 * money-related belongs here.
 */
/** an env number: a blank or non-numeric variable falls back instead of becoming 0 */
function envNum(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const v = Number(raw);
  return Number.isFinite(v) ? v : fallback;
}

export const CONFIG = {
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

export const SERVICE_PLACE_LABEL: Record<string, string> = {
  HER_PLACE: "عندها في مكانها",
  CUSTOMER_PLACE: "بتيجي لك البيت",
  BOTH: "عندها أو بتيجي لك البيت",
};
