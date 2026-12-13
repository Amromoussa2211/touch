/** the markets the demo covers: one currency each */
export const COUNTRIES = [
  { code: "EG", label: "مصر", labelEn: "Egypt", city: "القاهرة", cityEn: "Cairo", currency: "EGP", center: [30.0444, 31.2357] as [number, number], zoom: 11 },
  { code: "SA", label: "السعودية", labelEn: "Saudi Arabia", city: "الرياض · جدة", cityEn: "Riyadh · Jeddah", currency: "SAR", center: [24.7136, 46.6753] as [number, number], zoom: 5 },
  { code: "AE", label: "الإمارات", labelEn: "UAE", city: "دبي · أبوظبي", cityEn: "Dubai · Abu Dhabi", currency: "AED", center: [25.2048, 55.2708] as [number, number], zoom: 8 },
  { code: "CY", label: "قبرص", labelEn: "Cyprus", city: "نيقوسيا · ليماسول", cityEn: "Nicosia · Limassol", currency: "EUR", center: [35.1264, 33.4299] as [number, number], zoom: 8 },
] as const;

export function countryOf(code?: string | null) {
  return COUNTRIES.find((c) => c.code === (code ?? "EG")) ?? COUNTRIES[0];
}
