/** the markets the demo covers: one currency each, one dial code each, one set of common searches */
export const COUNTRIES = [
  {
    code: "EG",
    label: "مصر",
    labelEn: "Egypt",
    city: "القاهرة",
    cityEn: "Cairo",
    dial: "20",
    currency: "EGP",
    center: [30.0444, 31.2357] as [number, number],
    zoom: 11,
    popular: ["حمام مغربي", "مساج استرخاء", "فيشل", "ساونا"],
  },
  {
    code: "SA",
    label: "السعودية",
    labelEn: "Saudi Arabia",
    city: "الرياض · جدة",
    cityEn: "Riyadh · Jeddah",
    dial: "966",
    currency: "SAR",
    center: [24.7136, 46.6753] as [number, number],
    zoom: 5,
    popular: ["مكياج مناسبات", "فيشل وتنظيف", "قص وتصفيف", "مانيكير جل", "باديكير سبا"],
  },
  {
    code: "AE",
    label: "الإمارات",
    labelEn: "UAE",
    city: "دبي · أبوظبي",
    cityEn: "Dubai · Abu Dhabi",
    dial: "971",
    currency: "AED",
    center: [25.2048, 55.2708] as [number, number],
    zoom: 8,
    popular: ["مكياج مناسبات", "فيشل وتنظيف", "قص وتصفيف", "مانيكير جل", "باديكير سبا"],
  },
  {
    code: "CY",
    label: "قبرص",
    labelEn: "Cyprus",
    city: "نيقوسيا · ليماسول",
    cityEn: "Nicosia · Limassol",
    dial: "357",
    currency: "EUR",
    center: [35.1264, 33.4299] as [number, number],
    zoom: 8,
    popular: ["فيشل وتنظيف", "قص وتصفيف", "مانيكير جل", "باديكير سبا"],
  },
] as const;

/** the clock each market books on: the same four timezones the seeded venues carry */
export const COUNTRY_TZ: Record<string, string> = {
  EG: "Africa/Cairo",
  SA: "Asia/Riyadh",
  AE: "Asia/Dubai",
  CY: "Asia/Nicosia",
};

/** the timezone a market books on; Egypt is the fallback, the way the app defaults to it */
export function timezoneOf(code?: string | null): string {
  return COUNTRY_TZ[(code ?? "EG").toUpperCase()] ?? COUNTRY_TZ.EG;
}

export function countryOf(code?: string | null) {
  return COUNTRIES.find((c) => c.code === (code ?? "EG")) ?? COUNTRIES[0];
}
