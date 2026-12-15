/**
 * Where each area on the app's list sits, so a pin can be labelled as the area rather than
 * as the shop's own door.
 *
 * These are district centres, not street addresses. Nothing in this file invents or moves a
 * salon's coordinates: `lat`/`lng` always come from the salon's own row, and a salon with no
 * usable coordinates simply has no pin. What this table is used for is the label:
 * `isApproximate` compares a salon's own pin with its area's centre and, when they match to
 * four decimal places, the salon page says the pin is the area, not the door.
 *
 * A handful of names exist in more than one city (الروضة is in Riyadh and in Jeddah,
 * الحمراء in Abu Dhabi and in Sharjah). Each of those carries the market it belongs to,
 * and the pair is the key, so a lookup can say which one it used.
 */
export type Centre = { lat: number; lng: number };

/** the areas of the Egyptian market, which is the one the demo data sits in */
const EG: Record<string, Centre> = {
  "المعادي": { lat: 29.9602, lng: 31.2569 },
  "زهراء المعادي": { lat: 29.955, lng: 31.276 },
  "دجلة": { lat: 29.956, lng: 31.262 },
  "حدائق المعادي": { lat: 29.972, lng: 31.263 },
  "الرحاب": { lat: 30.062, lng: 31.49 },
  "مدينتي": { lat: 30.07, lng: 31.54 },
};

/** Riyadh and Jeddah */
const SA: Record<string, Centre> = {
  "العليا": { lat: 24.691, lng: 46.685 },
  "الملقا": { lat: 24.79, lng: 46.61 },
  "الروضة": { lat: 24.73, lng: 46.73 }, // Riyadh's الروضة, not Jeddah's
  "الشاطئ": { lat: 21.645, lng: 39.105 },
};

/** Dubai and Abu Dhabi */
const AE: Record<string, Centre> = {
  "الخالدية": { lat: 24.47, lng: 54.35 },
  "الحمراء": { lat: 24.49, lng: 54.37 }, // Abu Dhabi's الحمراء, not Sharjah's
  "الخليج التجاري": { lat: 25.263, lng: 55.32 },
  "جزيرة الريم": { lat: 25.075, lng: 55.135 },
  "جميرا": { lat: 25.204, lng: 55.24 },
  "دبي مارينا": { lat: 25.08, lng: 55.14 },
};

/** Nicosia and Limassol */
const CY: Record<string, Centre> = {
  "أوكلا": { lat: 35.15, lng: 33.37 },
  "جيرماسويا": { lat: 35.13, lng: 33.35 },
  "سترافولوس": { lat: 35.12, lng: 33.33 },
  "لاكاثيا": { lat: 35.16, lng: 33.33 },
};

const BY_MARKET: Record<string, Record<string, Centre>> = { EG, SA, AE, CY };

/** the middle of an area, or null when the name is not on the list */
export function centreOf(district: string | null | undefined, country?: string | null): Centre | null {
  const name = (district ?? "").trim();
  if (!name) return null;
  return BY_MARKET[(country ?? "EG").toUpperCase()]?.[name] ?? null;
}

/** a pin that sits exactly on its area's centre is the area, not the shop */
export function isApproximate(lat: number, lng: number, district: string | null | undefined, country?: string | null): boolean {
  const c = centreOf(district, country);
  if (!c) return false;
  return Math.abs(c.lat - lat) < 1e-4 && Math.abs(c.lng - lng) < 1e-4;
}

/** true when the coordinates cannot be drawn: missing, zero, or outside the country's box */
export function hasUsablePin(lat: number | null | undefined, lng: number | null | undefined): boolean {
  if (lat == null || lng == null) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  return true;
}
