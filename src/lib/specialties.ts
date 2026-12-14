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

/**
 * The service category a free stylist's rows are filed under.
 *
 * A stylist picks her specialties, not categories, so her services take the
 * category of her first specialty: a makeup stylist is filed under makeup, and
 * the card she shows in search agrees with the category filter that finds her.
 * A specialty the five categories do not name falls back to hair, the old
 * behaviour.
 */
const CATEGORY_OF: Record<string, "HAIR" | "MAKEUP" | "LASHES" | "NAILS" | "SPA"> = {
  "شعر": "HAIR",
  "صبغة": "HAIR",
  "استشوار": "HAIR",
  "كيراتين": "HAIR",
  "مكياج": "MAKEUP",
  "حواجب": "MAKEUP",
  "عروس": "MAKEUP",
  "رموش": "LASHES",
  "أظافر": "NAILS",
};

export function categoryFor(specialties: string[]): "HAIR" | "MAKEUP" | "LASHES" | "NAILS" | "SPA" {
  const first = (specialties[0] ?? "").trim();
  return CATEGORY_OF[first] ?? "HAIR";
}
