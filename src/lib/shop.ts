/** shop vocabulary shared by the server actions and the screens (no "use server" here) */
import { egp } from "./money";

/** charged once per order, and it is the platform's line: no seller is paid it */
export const DELIVERY_FEE = egp(40);

export const PRODUCT_CATEGORIES = ["WIGS", "NAILS", "SKINCARE", "LENSES"] as const;
export type ProductCategoryName = (typeof PRODUCT_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ProductCategoryName, { ar: string; en: string }> = {
  WIGS: { ar: "بواريك", en: "Wigs" },
  NAILS: { ar: "أظافر", en: "Nails" },
  SKINCARE: { ar: "عناية بالبشرة", en: "Skincare" },
  LENSES: { ar: "عدسات", en: "Contact lenses" },
};

/**
 * The shop's own states, in the shop's own words.
 *
 * These are order states, not booking states: nothing here says "confirmed
 * appointment" or "no-show". PENDING is the vendor acceptance step — an order
 * waits for the seller to say yes before anything is prepared.
 */
export const ORDER_STATUS_LABEL: Record<string, { ar: string; en: string }> = {
  AWAITING_PAYMENT: { ar: "مستني الدفع", en: "Awaiting payment" },
  PENDING: { ar: "مستني قبول البائع", en: "Waiting for the seller" },
  PAID: { ar: "اتدفع · مستني القبول", en: "Paid · waiting for the seller" },
  CONFIRMED: { ar: "قيد التجهيز", en: "Being prepared" },
  READY: { ar: "جاهز", en: "Ready" },
  SHIPPED: { ar: "اتشحن", en: "Shipped" },
  DELIVERED: { ar: "اتسلّم", en: "Delivered" },
  CANCELLED: { ar: "اتلغى", en: "Cancelled" },
  EXPIRED: { ar: "انتهت مدة الدفع", en: "Payment expired" },
};

/** the filter row on the shop orders screens, in the order the ladder runs */
export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PENDING",
  "PAID",
  "CONFIRMED",
  "READY",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "EXPIRED",
] as const;

/**
 * Touch is a seller too.
 *
 * The central shop's products have no salon behind them: the platform ships them from
 * admin. So a part of an order can belong to Touch itself, and the screens say Touch
 * instead of a salon name, and "being prepared" instead of "waiting for the seller" —
 * a customer must never be told her order is waiting for someone who does not exist.
 */
export const TOUCH_SELLER = { ar: "Touch · المنصة", en: "Touch" };

/** true when no salon sells anything in this order: it is Touch's own order */
export function isTouchOrder(parts: { salonId: string | null }[], hasPlatformLines: boolean): boolean {
  return hasPlatformLines && parts.every((p) => !p.salonId);
}

/** the status as the reader should hear it, given who the seller is */
export function shopStatusLabel(status: string, touch: boolean): { ar: string; en: string } {
  const base = ORDER_STATUS_LABEL[status] ?? { ar: status, en: status };
  if (!touch) return base;
  // nothing is waiting for a salon's approval on a Touch order: it is waiting for Touch
  if (status === "PENDING") return { ar: "مستني التجهيز", en: "Waiting to be prepared" };
  if (status === "PAID") return { ar: "اتدفع · مستني التجهيز", en: "Paid · waiting to be prepared" };
  return base;
}

/** the states a seller can be in, and where each one may go next */
export const SELLER_NEXT: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  PAID: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["READY", "SHIPPED", "CANCELLED"],
  READY: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  EXPIRED: [],
};

/** she can still stop the order herself until it leaves the seller's hands */
export const CUSTOMER_CANCELABLE = ["AWAITING_PAYMENT", "PENDING", "PAID", "CONFIRMED", "READY"];

/** how the customer paid, or will pay: the order carries it so the screens never guess */
export const PAYMENT_METHOD_LABEL: Record<string, { ar: string; en: string }> = {
  COD: { ar: "كاش عند الاستلام", en: "Cash on delivery" },
  INSTAPAY: { ar: "إنستا باي", en: "InstaPay" },
};

/** the most one product may be bought in a single order */
export const MAX_QTY_PER_PRODUCT = 5;

/** a product at or below the salon's own lowStockAt is "about to run out" */
export const LOW_STOCK_AT = 3;

/** what the platform keeps on a seller's line total, in piasters */
export function commissionFor(subtotal: number, pct: number): number {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return Math.round((subtotal * p) / 100);
}

/** the seller's own money: their lines, minus the platform's cut */
export function sellerNet(subtotal: number, commission: number): number {
  return Math.max(0, subtotal - commission);
}

/**
 * The order status the customer sees, derived from the sellers' own rows.
 *
 * One order can be half shipped and half still with the seller, so the order-level
 * state is a summary of the parts, never a separate thing someone sets by hand.
 */
export function deriveOrderStatus(
  current: string,
  parts: { status: string }[]
): string {
  if (current === "CANCELLED" || current === "EXPIRED") return current;
  if (current === "AWAITING_PAYMENT") return "AWAITING_PAYMENT";
  const active = parts.filter((p) => p.status !== "CANCELLED");
  if (!parts.length) return current;
  if (!active.length) return "CANCELLED";
  if (active.every((p) => p.status === "DELIVERED") && active.length === parts.length) return "DELIVERED";
  if (active.some((p) => p.status === "SHIPPED" || p.status === "DELIVERED")) return "SHIPPED";
  if (active.every((p) => p.status === "CONFIRMED" || p.status === "READY" || p.status === "SHIPPED" || p.status === "DELIVERED")) {
    return active.some((p) => p.status === "READY") ? "READY" : "CONFIRMED";
  }
  return "PENDING";
}

/** one line of the order timeline */
export const EVENT_LABEL: Record<string, { ar: string; en: string }> = {
  ORDER_PLACED: { ar: "الطلب اتسجل", en: "Order placed" },
  PAYMENT_CONFIRMED: { ar: "التحويل اتأكد", en: "Transfer confirmed" },
  PLATFORM_STARTED: { ar: "Touch بدأت تجهيز الطلب", en: "Touch started preparing" },
  SELLER_ACCEPTED: { ar: "الصالون قبل الطلب", en: "Seller accepted" },
  SELLER_DECLINED: { ar: "الصالون اعتذر عن الطلب", en: "Seller declined" },
  READY: { ar: "الطلب جاهز", en: "Ready" },
  SHIPPED: { ar: "الطلب اتشحن", en: "Shipped" },
  DELIVERED: { ar: "الطلب اتسلّم", en: "Delivered" },
  CANCELLED_CUSTOMER: { ar: "العميلة لغت الطلب", en: "Cancelled by the customer" },
  CANCELLED_SELLER: { ar: "الصالون لغى الطلب", en: "Cancelled by the seller" },
  CANCELLED_ADMIN: { ar: "المنصة لغت الطلب", en: "Cancelled by Touch" },
  EXPIRED: { ar: "انتهت مدة الدفع — الطلب اتقفل", en: "Payment expired — order closed" },
  COD_COLLECTED: { ar: "اتحصل الكاش", en: "Cash collected" },
};

export const ACTOR_LABEL: Record<string, { ar: string; en: string }> = {
  CUSTOMER: { ar: "العميلة", en: "Customer" },
  SELLER: { ar: "الصالون", en: "Seller" },
  ADMIN: { ar: "المنصة", en: "Touch" },
  SYSTEM: { ar: "النظام", en: "System" },
};

export type ShopState = { errors?: Record<string, string>; ok?: boolean };
