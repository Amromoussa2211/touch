/**
 * Fictional salons in Saudi Arabia, the UAE and Cyprus so the map and the search
 * have more than one country. Real cities, real districts, real coordinates,
 * invented names, prices and phone numbers.
 * Money is stored in the minor unit of the salon's currency (halalas, fils, cents).
 */
export type IntlVenue = {
  slug: string;
  name: string;
  country: "SA" | "AE" | "CY";
  city: string;
  area: string;
  currency: "SAR" | "AED" | "EUR";
  lat: number;
  lng: number;
  type: "SALON" | "SPA";
  rating: number;
  reviews: number;
  cover: string;
  logo: string;
  services: { name: string; min: number; price: number; cat: "NAILS" | "LASHES" | "HAIR" | "MAKEUP" | "SPA"; popular?: boolean }[];
};

const COVERS = ["/photos/salon_int.jpg", "/photos/salon2.jpg", "/photos/salon3.jpg", "/photos/spa.jpg"];

function svc(
  base: number,
  cat: "NAILS" | "LASHES" | "HAIR" | "MAKEUP" | "SPA",
  name: string,
  min: number,
  popular = false,
) {
  return { name, min, price: Math.round(base * 100), cat, popular };
}

/** price levels per market, in the local currency, before the minor-unit conversion */
function servicesFor(country: "SA" | "AE" | "CY", shift = 0) {
  const p =
    country === "SA"
      ? { mani: 120, gel: 200, pedi: 150, lashes: 250, hair: 190, makeup: 450, spa: 320 }
      : country === "AE"
        ? { mani: 130, gel: 220, pedi: 160, lashes: 280, hair: 200, makeup: 500, spa: 360 }
        : { mani: 35, gel: 55, pedi: 40, lashes: 65, hair: 45, makeup: 120, spa: 85 };
  return [
    svc(p.mani + shift, "NAILS", "مانيكير كلاسيك", 45),
    svc(p.gel + shift, "NAILS", "مانيكير جل", 60, true),
    svc(p.pedi + shift, "NAILS", "باديكير سبا", 50),
    svc(p.lashes + shift, "LASHES", "تركيب رموش", 90, true),
    svc(p.hair + shift, "HAIR", "قص وتصفيف", 45),
    svc(p.makeup + shift, "MAKEUP", "مكياج مناسبات", 75),
    svc(p.spa + shift, "SPA", "فيشل وتنظيف", 50),
  ];
}

export const INTL: IntlVenue[] = [
  // ---- Saudi Arabia ----
  { slug: "lamsa-riyadh", name: "صالون لمسة العليا", country: "SA", city: "الرياض", area: "العليا", currency: "SAR", lat: 24.6934, lng: 46.6859, type: "SALON", rating: 4.7, reviews: 96, cover: COVERS[0], logo: "ل", services: servicesFor("SA") },
  { slug: "najd-beauty", name: "صالون نجد بيوتي", country: "SA", city: "الرياض", area: "الملقا", currency: "SAR", lat: 24.7933, lng: 46.6006, type: "SALON", rating: 4.6, reviews: 61, cover: COVERS[1], logo: "ن", services: servicesFor("SA", 10) },
  { slug: "rose-jeddah", name: "صالون روز جدة", country: "SA", city: "جدة", area: "الروضة", currency: "SAR", lat: 21.577, lng: 39.1666, type: "SALON", rating: 4.8, reviews: 118, cover: COVERS[2], logo: "ر", services: servicesFor("SA", 15) },
  { slug: "lavender-jeddah", name: "صالون لافندر", country: "SA", city: "جدة", area: "الشاطئ", currency: "SAR", lat: 21.644, lng: 39.1045, type: "SPA", rating: 4.5, reviews: 44, cover: COVERS[3], logo: "ف", services: servicesFor("SA", 25) },
  { slug: "amal-salon", name: "صالون أمل الحمراء", country: "SA", city: "جدة", area: "الحمراء", currency: "SAR", lat: 21.575, lng: 39.147, type: "SALON", rating: 4.4, reviews: 33, cover: COVERS[0], logo: "أ", services: servicesFor("SA", -10) },
  // ---- UAE ----
  { slug: "jamila-dubai", name: "صالون جميلة دبي", country: "AE", city: "دبي", area: "جميرا", currency: "AED", lat: 25.2138, lng: 55.2636, type: "SALON", rating: 4.8, reviews: 142, cover: COVERS[1], logo: "ج", services: servicesFor("AE") },
  { slug: "lamsa-marina", name: "صالون لمسة مارينا", country: "AE", city: "دبي", area: "دبي مارينا", currency: "AED", lat: 25.0805, lng: 55.1403, type: "SALON", rating: 4.6, reviews: 88, cover: COVERS[2], logo: "م", services: servicesFor("AE", 20) },
  { slug: "zahra-business-bay", name: "صالون زهرة الخليج", country: "AE", city: "دبي", area: "الخليج التجاري", currency: "AED", lat: 25.1885, lng: 55.267, type: "SPA", rating: 4.5, reviews: 57, cover: COVERS[3], logo: "ز", services: servicesFor("AE", 30) },
  { slug: "abu-dhabi-beauty", name: "صالون أبوظبي بيوتي", country: "AE", city: "أبوظبي", area: "الخالدية", currency: "AED", lat: 24.471, lng: 54.365, type: "SALON", rating: 4.7, reviews: 73, cover: COVERS[0], logo: "ب", services: servicesFor("AE", -15) },
  { slug: "reem-island-spa", name: "سبا جزيرة الريم", country: "AE", city: "أبوظبي", area: "جزيرة الريم", currency: "AED", lat: 24.497, lng: 54.399, type: "SPA", rating: 4.9, reviews: 51, cover: COVERS[3], logo: "س", services: servicesFor("AE", 40) },
  // ---- Cyprus ----
  { slug: "elegance-nicosia", name: "صالون إليغانس", country: "CY", city: "نيقوسيا", area: "لاكاثيا", currency: "EUR", lat: 35.1667, lng: 33.3667, type: "SALON", rating: 4.6, reviews: 39, cover: COVERS[1], logo: "إ", services: servicesFor("CY") },
  { slug: "venus-nicosia", name: "صالون فينوس", country: "CY", city: "نيقوسيا", area: "سترافولوس", currency: "EUR", lat: 35.1333, lng: 33.3333, type: "SALON", rating: 4.4, reviews: 22, cover: COVERS[2], logo: "ف", services: servicesFor("CY", 5) },
  { slug: "aphrodite-limassol", name: "صالون أفروديت", country: "CY", city: "ليماسول", area: "أوكلا", currency: "EUR", lat: 34.6833, lng: 33.0333, type: "SPA", rating: 4.7, reviews: 31, cover: COVERS[3], logo: "أ", services: servicesFor("CY", 10) },
  { slug: "ladies-germasogeia", name: "صالون ليديز جيرماسويا", country: "CY", city: "ليماسول", area: "جيرماسويا", currency: "EUR", lat: 34.6833, lng: 33.05, type: "SALON", rating: 4.5, reviews: 18, cover: COVERS[0], logo: "ل", services: servicesFor("CY", -5) },
];
