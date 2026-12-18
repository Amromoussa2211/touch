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
  // Egypt
  EG: [
    "المعادي", "زهراء المعادي", "دجلة",
    "حدائق المعادي", "الرحاب", "مدينتي",
    "زايد", "أكتوبر", "فيصل",
    "المقطم", "الهرم", "الزمالك",
  ],
  // Saudi Arabia
  SA: [
    "العليا", "الملقا", "الروضة",
    "الشاطئ", "Ad Difa", "Al Shoqiyah",
    "Al Aqrabiyah", "Mudhainib", "Al Nuzha",
    "Al Munsiyah", "Ar Rabwah", "Al Mohammadiyyah",
    "Abhur Al Junoobiyah", "Al Safa", "Ar Rawdah",
    "Al Aziziyah", "Al Aqool", "Al Waha",
    "Sayyid Al Shuhada", "Al Rawabi", "An Numan",
    "Al Aarid", "The View Mall", "Al Yarmuk",
    "Al Khobar", "Ash Shati Al Gharbi", "Riyadh Gate",
    "Al Jamiah", "An Nawwariyyah", "As Sahafah",
    "Al Maather", "An Nuzhah", "Al Aridh",
    "Al Muraikabat", "Qurtubah", "Taibah",
    "An Narjis", "Ibrahim Al Jufaili", "Al Falah",
    "Al Wurud", "Al Fayhaa", "Al Khobar Al Shamalia",
    "Ash Shifa", "Al Naeem", "Bir Uthman",
    "الحمراء", "Al Yarmouk", "Al Sheraa",
    "Qurtoba", "Al Zahra", "Al Yamamah",
    "An Nazil", "Muraikh", "Al Utaybiyyah",
    "Al Hujun", "Batha Quraish", "Obhur Al Shamaliyah",
    "Umm Al Arad", "Al Ruwais", "Al Quds",
    "An Nada", "Wali Al Ahd", "Al Ranuna",
    "Al Harazat", "Bahrah",
  ],
  // the UAE
  AE: [
    "الخالدية", "الحمراء", "الخليج التجاري",
    "جزيرة الريم", "جميرا", "دبي مارينا",
    "Dubai (home visits)", "Al Zahiyah", "Al Bateen",
    "Al Barsha 1", "Khuzam", "Downtown Dubai",
    "Dafan Al Khor", "Al Faseel", "Al Rashidiya 3",
    "Al Hamidiya", "Deira", "Dubai Media City",
    "DIFC", "Al Rawda 2", "Al Nahyan",
    "Umm Al Quwain City", "Al Karama", "Al Taawun",
    "Jumeirah Lake Towers", "Muweilah Commercial", "Al Ain",
    "Jumeirah Beach Residence", "Khalifa City A", "Abu Dhabi",
    "Al Manara", "Al Nahda", "Al Rawdah",
    "Al Qulai'aah / Al Sharq", "Buhaira Corniche", "Oud Metha",
    "Baniyas", "Creative Tower", "Al Rifaa",
    "Al Falaj", "Al Majaz 3", "Sakamkam",
    "Mirbih", "Mina Al Arab", "Al Bustan",
    "Khalifa City", "Al Riffa", "Al Raas",
    "Al Nahda 2", "Umm Suqeim 1", "Yas Island",
    "Mussafah", "Al Qusais 1", "Barsha Heights",
    "Al Muroor", "Discovery Gardens", "Al Jurf",
    "Al Saadiyat Island", "Fujairah city", "Motor City",
    "Al Qulayaa / Corniche", "Mirdif", "Al Thuoob",
    "Mohamed Bin Zayed City", "Al Sharyah", "Al Muwaii",
    "The Palm Jumeirah", "Al Shuwaiheen", "Al Maqta",
    "Al Khan", "Al Dhait North", "Al Butain",
    "Umm Suqeim 3",
  ],
  // Cyprus
  CY: [
    "أوكلا", "جيرماسويا", "سترافولوس",
    "لاكاثيا", "Paphos", "Larnaca",
    "Limassol", "Nicosia", "Kato Paphos",
    "Egkomi", "Trypiotis", "Mesa Geitonia",
    "Dasoupolis", "Lycavitos", "Anavargos",
    "Zakaki", "Latsia", "Kato Polemidia",
    "من 30 €",
  ],
};

/** the areas one market offers; Egypt is the fallback, the same way the app defaults to it */
export function districtsForCountry(code?: string | null): string[] {
  return DISTRICTS[(code ?? "EG").toUpperCase()] ?? DISTRICTS.EG;
}

/** every area in every market: what a saved area is checked against */
export const DISTRICT_NAMES: string[] = Object.values(DISTRICTS).flat();

/**
 * The same area written the other way round. A salon that typed its district in English is the
 * same place as the seeded Arabic one, so both spellings are collapsed here instead of being
 * offered as two areas. Anything that is not an exact match or one of these stays untouched.
 */
export const DISTRICT_ALIASES: Record<string, string> = {
  "Business Bay": "الخليج التجاري",
  "Dubai Marina": "دبي مارينا",
  "Jumeirah 1": "جميرا",
  "Jumeirah 2": "جميرا",
  "Jumeirah 3": "جميرا",
  "Al Khalidiyah": "الخالدية",
  "Al Khalidiyyah": "الخالدية",
  "Ash Shati": "الشاطئ",
  "Al Malqa": "الملقا",
  "Germasogeia": "جيرماسويا",
  "Strovolos": "سترافولوس",
};

/** the area as the market's own list spells it, or the value unchanged when it maps to nothing */
export function canonicalDistrict(raw: string, country?: string | null): string {
  const value = raw.trim();
  if (!value) return value;
  const list = districtsForCountry(country);
  const exact = list.find((a) => a === value) ?? list.find((a) => a.toLowerCase() === value.toLowerCase());
  if (exact) return exact;
  return DISTRICT_ALIASES[value] ?? value;
}
