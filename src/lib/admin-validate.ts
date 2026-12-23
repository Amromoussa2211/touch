/** Shared form rules for the admin CRUD screens: the form shows them, the action enforces them. */
import { toAsciiDigits } from "./phone";

export const EG_PHONE = /^01[0125]\d{8}$/;

/** 20100… and 0100… are the same number; the forms accept both */
// the digits first: an Arabic keyboard types ٠١٠…, which is not \d, and every check
// below would then refuse a number that is perfectly correct
export const asLocalPhone = (v: string) => {
  const digits = toAsciiDigits(v).replace(/\D/g, "");
  return /^20\d{10}$/.test(digits) ? "0" + digits.slice(2) : digits;
};

/**
 * A field the form posts back exactly as it was stored is not an edit, so a rule only judges
 * what she actually changed. Rows that predate a rule stay editable: 60 seeded salons carry no
 * english name and 745 services the importer left without one, and neither may be locked out
 * of its own form by a field nobody touched.
 */
export const unchanged = (posted: string, stored?: string | null) => posted.trim() === (stored ?? "").trim();

export const CATEGORIES = ["NAILS", "LASHES", "HAIR", "MAKEUP", "SPA"] as const;

export function validateSalon(v: Record<string, string>, mode: "create" | "update" = "create") {
  const e: Record<string, string> = {};
  if (v.name.length < 2) e.name = "اسم الصالون مطلوب (حرفين على الأقل)";

  if (mode === "update") {
    // an existing salon (60 seeded ones have no english name or phone yet) must stay editable:
    // the extra fields only have to be valid *when they are filled in*
    if (v.nameEn && v.nameEn.length < 2) e.nameEn = "الاسم بالإنجليزي قصير جدًا";
    if (v.phone && !EG_PHONE.test(asLocalPhone(v.phone))) e.phone = "رقم مصري صحيح (١١ رقم ويبدأ بـ 01)";
    if (v.tagline && v.tagline.length < 6) e.tagline = "الوصف قصير جدًا";
    if (v.district && v.district.length < 2) e.district = "المنطقة قصيرة جدًا";
    if (v.address && v.address.length < 6) e.address = "العنوان قصير جدًا";
    const lat = Number(v.lat);
    const lng = Number(v.lng);
    if ((v.lat || v.lng) && (!Number.isFinite(lat) || !Number.isFinite(lng))) e.pin = "الإحداثيات مش صحيحة";
    return e;
  }

  if (v.nameEn.length < 2) e.nameEn = "الاسم بالإنجليزي مطلوب";
  if (!["SALON", "SPA", "INDIVIDUAL"].includes(v.type)) e.type = "اختاري النوع";
  if (v.district.length < 2) e.district = "المنطقة مطلوبة";
  if (v.address.length < 6) e.address = "العنوان مطلوب (٦ حروف على الأقل)";
  if (!EG_PHONE.test(asLocalPhone(v.phone))) e.phone = "رقم مصري صحيح (١١ رقم ويبدأ بـ 01)";
  if (v.tagline.length < 6) e.tagline = "وصف قصير مطلوب (٦ حروف على الأقل)";
  if (!v.coverPhoto) e.coverPhoto = "اختاري صورة الغلاف";
  const lat = Number(v.lat);
  const lng = Number(v.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) e.pin = "حددي موقع الصالون على الخريطة";
  return e;
}

export function validateStaff(v: Record<string, string>) {
  const e: Record<string, string> = {};
  if (v.name.length < 2) e.staffName = "اسم الكوافيرة مطلوب";
  if (v.nameEn.length < 2) e.staffNameEn = "الاسم بالإنجليزي مطلوب";
  if (v.title.length < 2) e.staffTitle = "التخصص مطلوب";
  if (!v.photo) e.staffPhoto = "اختاري صورة";
  return e;
}

export function validateService(
  v: Record<string, string>,
  price: number,
  duration: number,
  /** the row being edited: a name she left alone is kept, however it was stored */
  stored?: { svcName?: string | null; svcNameEn?: string | null },
) {
  const e: Record<string, string> = {};
  if (v.svcName.length < 2 && !unchanged(v.svcName, stored?.svcName)) e.svcName = "اسم الخدمة مطلوب";
  if (v.svcNameEn.length < 2 && !unchanged(v.svcNameEn, stored?.svcNameEn)) e.svcNameEn = "اسم الخدمة بالإنجليزي مطلوب";
  if (!Number.isFinite(price) || price <= 0) e.svcPrice = "السعر لازم يكون رقم أكبر من صفر";
  if (price > 100000) e.svcPrice = "السعر كبير جدًا";
  if (!Number.isFinite(duration) || duration < 15 || duration > 480) e.svcMin = "المدة من ١٥ لـ٤٨٠ دقيقة";
  if (!CATEGORIES.includes(v.svcCat as any)) e.svcCat = "اختاري القسم";
  return e;
}
