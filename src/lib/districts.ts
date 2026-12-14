/**
 * The areas the app offers, per market, in the Arabic the customer sees.
 *
 * This is the one list. The signup area step, her profile screen and the search
 * filter's area picker all end up reading it: the filter joins it with the counts the
 * salons in that market actually have, and still appends a district an admin typed in
 * by hand, so the data can add an area but never hide one of these.
 *
 * The English copy of every name lives in src/lib/dictionary.ts under the same key,
 * which is how the rest of the app translates a place name.
 */
export const DISTRICTS: Record<string, string[]> = {
  // Cairo: the districts the Egyptian salons sit in
  EG: ["المعادي", "زهراء المعادي", "دجلة", "حدائق المعادي", "الرحاب", "مدينتي"],
  // Riyadh and Jeddah
  SA: ["العليا", "الملقا", "الروضة", "الشاطئ"],
  // Dubai and Abu Dhabi
  AE: ["الخالدية", "الحمراء", "الخليج التجاري", "جزيرة الريم", "جميرا", "دبي مارينا"],
  // Nicosia and Limassol
  CY: ["أوكلا", "جيرماسويا", "سترافولوس", "لاكاثيا"],
};

/** the areas one market offers; Egypt is the fallback, the same way the app defaults to it */
export function districtsForCountry(code?: string | null): string[] {
  return DISTRICTS[(code ?? "EG").toUpperCase()] ?? DISTRICTS.EG;
}

/** every area in every market: what a saved area is checked against */
export const DISTRICT_NAMES: string[] = Object.values(DISTRICTS).flat();
