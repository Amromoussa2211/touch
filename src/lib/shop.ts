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
  PENDING: { ar: "تم الإرسال", en: "Sent" },
  CONFIRMED: { ar: "اتأكد", en: "Confirmed" },
  READY: { ar: "جاهز", en: "Ready" },
  DELIVERED: { ar: "اتسلّم", en: "Delivered" },
  CANCELLED: { ar: "اتلغى", en: "Cancelled" },
};

export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "READY", "DELIVERED", "CANCELLED"] as const;

export type ShopState = { errors?: Record<string, string>; ok?: boolean };
