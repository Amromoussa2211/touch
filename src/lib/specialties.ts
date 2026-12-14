/**
 * The specialty chips a free stylist shows on her page.
 *
 * The salon row keeps two arrays, `specialties` and `specialtiesEn`, read side by
 * side on the English page. Both are written from this one list, so the two
 * languages can never drift out of order.
 */
export const SPECIALTIES: { ar: string; en: string }[] = [
  { ar: "شعر", en: "Hair" },
  { ar: "مكياج", en: "Makeup" },
  { ar: "رموش", en: "Lashes" },
  { ar: "أظافر", en: "Nails" },
  { ar: "حواجب", en: "Brows" },
  { ar: "عروس", en: "Bridal" },
  { ar: "صبغة", en: "Colour" },
  { ar: "استشوار", en: "Blow-dry" },
  { ar: "كيراتين", en: "Keratin" },
];
