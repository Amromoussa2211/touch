/** shop vocabulary shared by the server actions and the screens (no "use server" here) */
import { egp } from "./money";

export const DELIVERY_FEE = egp(40);

export const PRODUCT_CATEGORIES = ["WIGS", "NAILS", "SKINCARE", "LENSES"] as const;
export type ProductCategoryName = (typeof PRODUCT_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ProductCategoryName, { ar: string; en: string }> = {
  WIGS: { ar: "بواريك", en: "Wigs" },
  NAILS: { ar: "أظافر", en: "Nails" },
  SKINCARE: { ar: "عناية بالبشرة", en: "Skincare" },
  LENSES: { ar: "عدسات", en: "Contact lenses" },
};

export const ORDER_STATUS_LABEL: Record<string, { ar: string; en: string }> = {
  AWAITING_PAYMENT: { ar: "مستني الدفع", en: "Awaiting payment" },
  PAID: { ar: "اتدفع", en: "Paid" },
  SHIPPED: { ar: "اتشحن", en: "Shipped" },
  PENDING: { ar: "قيد التجهيز", en: "Being prepared" },
  CONFIRMED: { ar: "اتأكد", en: "Confirmed" },
  READY: { ar: "جاهز", en: "Ready" },
  DELIVERED: { ar: "اتسلّم", en: "Delivered" },
  CANCELLED: { ar: "اتلغى", en: "Cancelled" },
};

export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PAID",
  "SHIPPED",
  "PENDING",
  "CONFIRMED",
  "READY",
  "DELIVERED",
  "CANCELLED",
] as const;

/** how the customer paid, or will pay: the order carries it so the screens never guess */
export const PAYMENT_METHOD_LABEL: Record<string, { ar: string; en: string }> = {
  COD: { ar: "كاش عند الاستلام", en: "Cash on delivery" },
  INSTAPAY: { ar: "إنستا باي", en: "InstaPay" },
};

/** the most one product may be bought in a single order */
export const MAX_QTY_PER_PRODUCT = 5;

/**
 * Where an order can go next. The ladder is the payment first, then the parcel:
 * an InstaPay order waits for the admin to confirm the transfer, then ships, then lands.
 * A cash order has no "paid" rung — the money is collected on delivery.
 */
export function nextOrderStatuses(status: string, method: string): string[] {
  if (status === "CANCELLED" || status === "DELIVERED") return [];
  if (status === "AWAITING_PAYMENT") return method === "INSTAPAY" ? ["PAID", "CANCELLED"] : ["CANCELLED"];
  if (status === "PAID" || status === "PENDING" || status === "CONFIRMED" || status === "READY") return ["SHIPPED", "CANCELLED"];
  if (status === "SHIPPED") return ["DELIVERED"];
  return [];
}

export type ShopState = { errors?: Record<string, string>; ok?: boolean };
