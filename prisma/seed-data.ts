/**
 * Seed data: the 10 salons/spas from the screens, the rest of the subscriber
 * base, and the customer book. Anchor day: Friday 11 December 2026.
 */
export type Svc = { name: string; min: number; price: number; cat: "NAILS" | "LASHES" | "HAIR" | "MAKEUP" | "SPA"; popular?: boolean; note?: string };
export type Venue = {
  slug: string; name: string; type: "SALON" | "SPA"; tagline: string; district: string; address: string;
  lat: number; lng: number; km: number; cover: string; logo: string; rating: number; reviews: number;
  gallery: number; openUntil: string; owner: string; ownerPhone: string; whatsapp: string;
  services: Svc[]; staff: { name: string; title: string; rating: number; photo: string }[];
  offers: { title: string; subtitle: string; badge: string }[];
};

export const VENUES: Venue[] = [
  {
    slug: "layla-beauty", name: "صالون ليلى بيوتي", type: "SALON",
    tagline: "صالون نسائي · منيكير ورموش وشعر", district: "المعادي", address: "شارع 9، المعادي",
    lat: 29.9602, lng: 31.2569, km: 1.2, cover: "/photos/salon_int.jpg", logo: "ل",
    rating: 4.8, reviews: 126, gallery: 12, openUntil: "10 م",
    owner: "ليلى منصور", ownerPhone: "01000001001", whatsapp: "201000001001",
    services: [
      { name: "مانيكير كلاسيك", min: 45, price: 150, cat: "NAILS" },
      { name: "مانيكير جل", min: 60, price: 350, cat: "NAILS", popular: true, note: "مع تنظيف الجلد" },
      { name: "باديكير سبا", min: 50, price: 250, cat: "NAILS", note: "مع مساج" },
      { name: "تركيب رموش طبيعي", min: 90, price: 400, cat: "LASHES", popular: true },
      { name: "مكياج سواريه", min: 75, price: 550, cat: "MAKEUP" },
      { name: "قص وتصفيف", min: 45, price: 300, cat: "HAIR" },
      { name: "فيشل وتنظيف", min: 50, price: 250, cat: "SPA" },
    ],
    staff: [
      { name: "ليلى منصور", title: "صاحبة الصالون · منيكير", rating: 4.9, photo: "/photos/team1.jpg" },
      { name: "سارة فتحي", title: "رموش", rating: 4.8, photo: "/photos/team2.jpg" },
      { name: "مي حسن", title: "شعر", rating: 4.9, photo: "/photos/team3.jpg" },
      { name: "هدى كمال", title: "مكياج", rating: 4.7, photo: "/photos/team1.jpg" },
    ],
    offers: [
      { title: "خصم 20% على أول زيارة", subtitle: "على كل خدمات المنيكير", badge: "-20%" },
      { title: "منيكير + باديكير بـ 350 ج.م", subtitle: "بدل 400 ج.م · أي يوم قبل 3 العصر", badge: "توفير 50" },
      { title: "منيكير مجاني في عيد ميلادك", subtitle: "أسبوع قبل أو بعد عيد ميلادك", badge: "هدية" },
    ],
  },
  {
    slug: "glam-room", name: "جلام روم", type: "SALON",
    tagline: "مكياج ورموش · دجلة", district: "دجلة", address: "شارع 231، دجلة",
    lat: 29.9555, lng: 31.2705, km: 2.4, cover: "/photos/makeup_face.jpg", logo: "ج",
    rating: 4.6, reviews: 58, gallery: 8, openUntil: "9 م",
    owner: "هالة سمير", ownerPhone: "01000001002", whatsapp: "201000001002",
    services: [
      { name: "مكياج ناعم", min: 60, price: 450, cat: "MAKEUP", popular: true },
      { name: "مكياج سواريه", min: 90, price: 700, cat: "MAKEUP" },
      { name: "تركيب رموش طبيعي", min: 90, price: 400, cat: "LASHES" },
      { name: "رموش مغناطيس", min: 60, price: 300, cat: "LASHES" },
      { name: "مكياج عروس", min: 120, price: 1500, cat: "MAKEUP" },
    ],
    staff: [
      { name: "هالة سمير", title: "صاحبة المكان · مكياج", rating: 4.7, photo: "/photos/team2.jpg" },
      { name: "نور إبراهيم", title: "رموش", rating: 4.6, photo: "/photos/team3.jpg" },
      { name: "أمينة رشاد", title: "مكياج", rating: 4.5, photo: "/photos/team1.jpg" },
    ],
    offers: [
      { title: "مكياج + رموش بـ 700 ج.م", subtitle: "بدل 750 ج.م · الأحد للتلات", badge: "توفير 50" },
      { title: "خصم 15% على أول زيارة", subtitle: "على المكياج الناعم", badge: "-15%" },
      { title: "رموش مجانية مع مكياج عروس", subtitle: "للعروسة وأهلها", badge: "هدية" },
    ],
  },
  {
    slug: "studio-sara", name: "ستوديو سارة", type: "SALON",
    tagline: "شعر وبروتين · زهراء المعادي", district: "زهراء المعادي", address: "شارع 100، زهراء المعادي",
    lat: 29.9488, lng: 31.2681, km: 3.1, cover: "/photos/hair.jpg", logo: "س",
    rating: 4.9, reviews: 94, gallery: 10, openUntil: "8 م",
    owner: "سارة عبد الله", ownerPhone: "01000001003", whatsapp: "201000001003",
    services: [
      { name: "قص وتصفيف", min: 45, price: 300, cat: "HAIR" },
      { name: "بروتين", min: 120, price: 1200, cat: "HAIR", popular: true },
      { name: "صبغة", min: 90, price: 800, cat: "HAIR" },
      { name: "سشوار", min: 40, price: 250, cat: "HAIR" },
      { name: "حمام كريم", min: 30, price: 350, cat: "HAIR" },
    ],
    staff: [
      { name: "سارة عبد الله", title: "صاحبة المكان · شعر", rating: 4.9, photo: "/photos/team3.jpg" },
      { name: "منى شريف", title: "صبغة", rating: 4.8, photo: "/photos/team1.jpg" },
      { name: "ريهام فوزي", title: "بروتين", rating: 4.9, photo: "/photos/team2.jpg" },
    ],
    offers: [
      { title: "بروتين + حمام كريم بـ 1,400 ج.م", subtitle: "بدل 1,550 ج.م", badge: "توفير 150" },
      { title: "خصم 10% على أول زيارة", subtitle: "على القص والتصفيف", badge: "-10%" },
      { title: "سشوار مجاني مع صبغة", subtitle: "نفس اليوم", badge: "هدية" },
    ],
  },
  {
    slug: "nile-spa", name: "نيل سبا", type: "SPA",
    tagline: "سبا نسائي · مساج وحمام مغربي", district: "دجلة", address: "شارع 15، دجلة",
    lat: 29.9571, lng: 31.2739, km: 2.9, cover: "/photos/spa.jpg", logo: "ن",
    rating: 4.7, reviews: 84, gallery: 9, openUntil: "11 م",
    owner: "نادية فؤاد", ownerPhone: "01000001004", whatsapp: "201000001004",
    services: [
      { name: "مساج استرخاء سويدي", min: 60, price: 550, cat: "SPA", popular: true, note: "معالجة ست" },
      { name: "مساج بالأحجار الساخنة", min: 75, price: 700, cat: "SPA", note: "غرفة خاصة" },
      { name: "حمام مغربي ملكي", min: 90, price: 800, cat: "SPA", note: "غرفة خاصة" },
      { name: "فيشل تنظيف وتنضيف", min: 60, price: 450, cat: "SPA" },
      { name: "باقة الاسترخاء: مساج + حمام", min: 120, price: 1150, cat: "SPA", note: "بدل 1,350" },
    ],
    staff: [
      { name: "مي حسن", title: "مساج", rating: 4.9, photo: "/photos/team3.jpg" },
      { name: "سارة فتحي", title: "بشرة", rating: 4.8, photo: "/photos/team2.jpg" },
      { name: "ليلى منصور", title: "حمام مغربي", rating: 4.9, photo: "/photos/team1.jpg" },
      { name: "نادية فؤاد", title: "مساج", rating: 4.8, photo: "/photos/team2.jpg" },
    ],
    offers: [
      { title: "باقة الاسترخاء بـ 1,150 ج.م", subtitle: "مساج + حمام · بدل 1,350 ج.م", badge: "توفير 200" },
      { title: "خصم 20% على أول زيارة", subtitle: "على المساج", badge: "-20%" },
      { title: "ساونا مجانية مع الحمام الملكي", subtitle: "أيام الأحد والتلات", badge: "هدية" },
    ],
  },
  {
    slug: "lotus-spa", name: "لوتس سبا", type: "SPA",
    tagline: "مساج استرخاء · ستيم روم · ساونا", district: "زهراء المعادي", address: "شارع 77، زهراء المعادي",
    lat: 29.9455, lng: 31.2702, km: 3.4, cover: "/photos/lavender.jpg", logo: "ل",
    rating: 4.6, reviews: 41, gallery: 7, openUntil: "10 م",
    owner: "دعاء صبري", ownerPhone: "01000001005", whatsapp: "201000001005",
    services: [
      { name: "مساج استرخاء", min: 60, price: 500, cat: "SPA", popular: true },
      { name: "مساج تايلاندي", min: 75, price: 650, cat: "SPA" },
      { name: "ستيم روم", min: 30, price: 250, cat: "SPA" },
      { name: "ساونا", min: 30, price: 250, cat: "SPA" },
    ],
    staff: [
      { name: "دعاء سامي", title: "صاحبة المكان · مساج", rating: 4.7, photo: "/photos/team1.jpg" },
      { name: "هند مصطفى", title: "ساونا", rating: 4.6, photo: "/photos/team2.jpg" },
      { name: "سلوى رأفت", title: "مساج", rating: 4.5, photo: "/photos/team3.jpg" },
    ],
    offers: [
      { title: "ستيم + ساونا بـ 400 ج.م", subtitle: "بدل 500 ج.م", badge: "توفير 100" },
      { title: "خصم 15% على أول زيارة", subtitle: "على المساج", badge: "-15%" },
      { title: "مساج 90 دقيقة بسعر 60", subtitle: "أيام الأربع", badge: "عرض" },
    ],
  },
  {
    slug: "orchid-spa", name: "أوركيد سبا", type: "SPA",
    tagline: "فيشل · مساج وجه · عناية بالبشرة", district: "المعادي", address: "شارع 9، المعادي",
    lat: 29.9622, lng: 31.2601, km: 4.1, cover: "/photos/spa2.jpg", logo: "أ",
    rating: 4.5, reviews: 33, gallery: 6, openUntil: "9 م",
    owner: "إيمان صابر", ownerPhone: "01000001006", whatsapp: "201000001006",
    services: [
      { name: "فيشل تنظيف", min: 60, price: 450, cat: "SPA", popular: true },
      { name: "مساج وجه", min: 45, price: 380, cat: "SPA" },
      { name: "عناية بالبشرة", min: 60, price: 500, cat: "SPA" },
    ],
    staff: [
      { name: "إيمان صابر", title: "صاحبة المكان · بشرة", rating: 4.6, photo: "/photos/team2.jpg" },
      { name: "نهى عادل", title: "فيشل", rating: 4.5, photo: "/photos/team3.jpg" },
      { name: "بسمة حمدي", title: "عناية بالبشرة", rating: 4.4, photo: "/photos/team1.jpg" },
    ],
    offers: [
      { title: "فيشل + مساج وجه بـ 750 ج.م", subtitle: "بدل 830 ج.م", badge: "توفير 80" },
      { title: "خصم 20% على أول زيارة", subtitle: "على الفيشل", badge: "-20%" },
      { title: "عناية بالبشرة كل 3 أسابيع", subtitle: "سعر خاص للمتابعة", badge: "باقة" },
    ],
  },
  {
    slug: "siren-spa", name: "سيرين سبا", type: "SPA",
    tagline: "حمام مغربي · مساج بالأحجار", district: "دجلة", address: "شارع 200، دجلة",
    lat: 29.9529, lng: 31.2667, km: 3.8, cover: "/photos/spa3.jpg", logo: "س",
    rating: 4.4, reviews: 27, gallery: 6, openUntil: "10 م",
    owner: "سيرين ماهر", ownerPhone: "01000001007", whatsapp: "201000001007",
    services: [
      { name: "حمام مغربي", min: 90, price: 650, cat: "SPA", popular: true },
      { name: "مساج بالأحجار", min: 75, price: 600, cat: "SPA" },
      { name: "مساج استرخاء", min: 60, price: 500, cat: "SPA" },
    ],
    staff: [
      { name: "سيرين ماهر", title: "صاحبة المكان · حمام مغربي", rating: 4.5, photo: "/photos/team1.jpg" },
      { name: "عزة كمال", title: "مساج", rating: 4.4, photo: "/photos/team2.jpg" },
    ],
    offers: [
      { title: "حمام مغربي + مساج بـ 1,050 ج.م", subtitle: "بدل 1,250 ج.م", badge: "توفير 200" },
      { title: "خصم 10% على أول زيارة", subtitle: "على الحمام المغربي", badge: "-10%" },
      { title: "مساج 30 دقيقة بـ 300 ج.م", subtitle: "قبل 2 العصر", badge: "عرض" },
    ],
  },
  {
    slug: "dalida-beauty", name: "داليدا بيوتي", type: "SALON",
    tagline: "منيكير وبديكير · زهراء المعادي", district: "زهراء المعادي", address: "شارع 45، زهراء المعادي",
    lat: 29.9461, lng: 31.2744, km: 4.4, cover: "/photos/nails.jpg", logo: "د",
    rating: 4.5, reviews: 61, gallery: 9, openUntil: "9 م",
    owner: "داليدا نصر", ownerPhone: "01000001008", whatsapp: "201000001008",
    services: [
      { name: "منيكير كلاسيك", min: 45, price: 180, cat: "NAILS", popular: true },
      { name: "منيكير جل", min: 60, price: 320, cat: "NAILS" },
      { name: "باديكير سبا", min: 50, price: 280, cat: "NAILS" },
      { name: "تركيب أظافر", min: 75, price: 450, cat: "NAILS" },
    ],
    staff: [
      { name: "داليدا نصر", title: "صاحبة المكان · منيكير", rating: 4.6, photo: "/photos/team3.jpg" },
      { name: "شيماء علي", title: "أظافر", rating: 4.5, photo: "/photos/team1.jpg" },
      { name: "رودي مجدي", title: "باديكير", rating: 4.4, photo: "/photos/team2.jpg" },
    ],
    offers: [
      { title: "منيكير + باديكير بـ 400 ج.م", subtitle: "بدل 460 ج.م", badge: "توفير 60" },
      { title: "خصم 20% على أول زيارة", subtitle: "على المنيكير", badge: "-20%" },
      { title: "تركيب أظافر + جل بـ 600 ج.م", subtitle: "بدل 770 ج.م", badge: "توفير 170" },
    ],
  },
  {
    slug: "hair-house", name: "هير هاوس", type: "SALON",
    tagline: "شعر · حدائق المعادي", district: "حدائق المعادي", address: "شارع 150، حدائق المعادي",
    lat: 29.9663, lng: 31.2508, km: 5.2, cover: "/photos/hair.jpg", logo: "ه",
    rating: 4.3, reviews: 38, gallery: 5, openUntil: "8 م",
    owner: "هبة عبد الرحمن", ownerPhone: "01000001009", whatsapp: "201000001009",
    services: [
      { name: "قص وتصفيف", min: 45, price: 220, cat: "HAIR", popular: true },
      { name: "سشوار", min: 40, price: 200, cat: "HAIR" },
      { name: "صبغة", min: 90, price: 700, cat: "HAIR" },
    ],
    staff: [
      { name: "هبة عبد الرحمن", title: "صاحبة المكان · شعر", rating: 4.4, photo: "/photos/team2.jpg" },
      { name: "ولاء سمير", title: "شعر", rating: 4.3, photo: "/photos/team1.jpg" },
    ],
    offers: [
      { title: "قص + سشوار بـ 350 ج.م", subtitle: "بدل 420 ج.م", badge: "توفير 70" },
      { title: "خصم 10% على أول زيارة", subtitle: "على القص", badge: "-10%" },
      { title: "صبغة + حمام كريم بـ 850 ج.م", subtitle: "بدل 1,000 ج.م", badge: "توفير 150" },
    ],
  },
  {
    slug: "rose-spa", name: "روز سبا", type: "SPA",
    tagline: "سبا متكامل · الرحاب", district: "الرحاب", address: "المرحلة الأولى، الرحاب",
    lat: 30.0588, lng: 31.4913, km: 7.4, cover: "/photos/lavender.jpg", logo: "ر",
    rating: 4.8, reviews: 52, gallery: 11, openUntil: "11 م",
    owner: "رنا خالد", ownerPhone: "01000001010", whatsapp: "201000001010",
    services: [
      { name: "مساج استرخاء 90 دقيقة", min: 90, price: 800, cat: "SPA", popular: true },
      { name: "حمام مغربي فاخر", min: 90, price: 900, cat: "SPA" },
      { name: "فيشل فاخر", min: 75, price: 700, cat: "SPA" },
      { name: "باقة العروسة", min: 150, price: 1800, cat: "SPA" },
    ],
    staff: [
      { name: "رنا خالد", title: "صاحبة المكان · مساج", rating: 4.8, photo: "/photos/team1.jpg" },
      { name: "جيهان فؤاد", title: "حمام مغربي", rating: 4.8, photo: "/photos/team2.jpg" },
      { name: "سلمى رشدي", title: "بشرة", rating: 4.7, photo: "/photos/team3.jpg" },
    ],
    offers: [
      { title: "باقة العروسة بـ 1,800 ج.م", subtitle: "مساج + حمام + فيشل", badge: "باقة" },
      { title: "خصم 15% على أول زيارة", subtitle: "على أي خدمة", badge: "-15%" },
      { title: "مساج 90 دقيقة + ساونا", subtitle: "بـ 950 ج.م", badge: "عرض" },
    ],
  },
];

/** 32 more subscribers so the platform reads 42 salons (42 × 499 = 20,958 MRR). */
export const FILLER: { name: string; type: "SALON" | "SPA"; district: string; cover: string; letter: string; rating: number; reviews: number }[] = [
  { name: "صالون مروة", type: "SALON", district: "المعادي", cover: "/photos/salon_int.jpg", letter: "م", rating: 4.2, reviews: 22 },
  { name: "بيوتي لاب", type: "SALON", district: "دجلة", cover: "/photos/nails.jpg", letter: "ب", rating: 4.1, reviews: 17 },
  { name: "صالون ياسمين", type: "SALON", district: "زهراء المعادي", cover: "/photos/hair.jpg", letter: "ي", rating: 4.3, reviews: 31 },
  { name: "لمسة أنيقة", type: "SALON", district: "حدائق المعادي", cover: "/photos/makeup_face.jpg", letter: "ل", rating: 4.0, reviews: 12 },
  { name: "صالون نون", type: "SALON", district: "المعادي", cover: "/photos/lashes.jpg", letter: "ن", rating: 4.2, reviews: 26 },
  { name: "ذا ستايل روم", type: "SALON", district: "الرحاب", cover: "/photos/hair.jpg", letter: "ذ", rating: 4.1, reviews: 19 },
  { name: "صالون ريتا", type: "SALON", district: "مدينتي", cover: "/photos/salon_int.jpg", letter: "ر", rating: 4.0, reviews: 14 },
  { name: "جلو بيوتي", type: "SALON", district: "دجلة", cover: "/photos/nails.jpg", letter: "ج", rating: 4.3, reviews: 28 },
  { name: "صالون فاطمة", type: "SALON", district: "المعادي", cover: "/photos/makeup_face.jpg", letter: "ف", rating: 4.2, reviews: 23 },
  { name: "إيلاف بيوتي", type: "SALON", district: "زهراء المعادي", cover: "/photos/lashes.jpg", letter: "إ", rating: 4.1, reviews: 16 },
  { name: "صالون دودو", type: "SALON", district: "حدائق المعادي", cover: "/photos/nails.jpg", letter: "د", rating: 4.0, reviews: 11 },
  { name: "لاكشري هير", type: "SALON", district: "الرحاب", cover: "/photos/hair.jpg", letter: "ل", rating: 4.2, reviews: 20 },
  { name: "صالون سلمى", type: "SALON", district: "مدينتي", cover: "/photos/salon_int.jpg", letter: "س", rating: 4.1, reviews: 15 },
  { name: "رويال بيوتي", type: "SALON", district: "المعادي", cover: "/photos/makeup_face.jpg", letter: "ر", rating: 4.3, reviews: 24 },
  { name: "صالون هنا", type: "SALON", district: "دجلة", cover: "/photos/nails.jpg", letter: "ه", rating: 4.0, reviews: 13 },
  { name: "ستايل هب", type: "SALON", district: "زهراء المعادي", cover: "/photos/hair.jpg", letter: "س", rating: 4.2, reviews: 18 },
  { name: "سبا الأمل", type: "SPA", district: "المعادي", cover: "/photos/spa2.jpg", letter: "أ", rating: 4.1, reviews: 21 },
  { name: "بلو سبا", type: "SPA", district: "دجلة", cover: "/photos/spa3.jpg", letter: "ب", rating: 4.0, reviews: 12 },
  { name: "سبا سكاي", type: "SPA", district: "الرحاب", cover: "/photos/spa.jpg", letter: "س", rating: 4.3, reviews: 25 },
  { name: "أورينت سبا", type: "SPA", district: "مدينتي", cover: "/photos/lavender.jpg", letter: "أ", rating: 4.1, reviews: 17 },
  { name: "ريلاكس زون", type: "SPA", district: "زهراء المعادي", cover: "/photos/spa2.jpg", letter: "ر", rating: 4.2, reviews: 19 },
  { name: "هيلينج سبا", type: "SPA", district: "حدائق المعادي", cover: "/photos/spa3.jpg", letter: "ه", rating: 4.0, reviews: 10 },
  { name: "مساج هاوس", type: "SPA", district: "المعادي", cover: "/photos/spa.jpg", letter: "م", rating: 4.1, reviews: 14 },
  { name: "سبا نسمة", type: "SPA", district: "دجلة", cover: "/photos/lavender.jpg", letter: "ن", rating: 4.2, reviews: 16 },
  { name: "ذا سبا كايرو", type: "SPA", district: "الرحاب", cover: "/photos/spa2.jpg", letter: "ذ", rating: 4.3, reviews: 22 },
  { name: "صالون جوليا", type: "SALON", district: "مدينتي", cover: "/photos/salon_int.jpg", letter: "ج", rating: 4.2, reviews: 27 },
  { name: "صالون أمل", type: "SALON", district: "المعادي", cover: "/photos/nails.jpg", letter: "أ", rating: 4.1, reviews: 18 },
  { name: "ستوديو نيل", type: "SALON", district: "دجلة", cover: "/photos/hair.jpg", letter: "ن", rating: 4.0, reviews: 9 },
  { name: "بيوتي كورنر", type: "SALON", district: "زهراء المعادي", cover: "/photos/lashes.jpg", letter: "ب", rating: 4.2, reviews: 20 },
  { name: "سبا الياسمين", type: "SPA", district: "حدائق المعادي", cover: "/photos/spa3.jpg", letter: "ي", rating: 4.1, reviews: 13 },
  { name: "صالون نور", type: "SALON", district: "الرحاب", cover: "/photos/makeup_face.jpg", letter: "ن", rating: 4.3, reviews: 29 },
  { name: "ماس سبا", type: "SPA", district: "مدينتي", cover: "/photos/spa.jpg", letter: "م", rating: 4.0, reviews: 11 },
];

/** individual stylists: three approved for discovery, one waiting for review */
export const STYLISTS: {
  slug: string; name: string; district: string; bio: string; specialties: string[];
  photos: string[]; cover: string; rating: number; reviews: number; km: number;
  owner: string; ownerPhone: string; whatsapp: string;
  status: "APPROVED" | "PENDING"; rejection?: string;
  services: { name: string; min: number; price: number; cat: "NAILS" | "LASHES" | "HAIR" | "MAKEUP" | "SPA" }[];
}[] = [
  {
    slug: "nour-freelance", name: "نور الهدى · كوافيرة", district: "المعادي", km: 1.6,
    bio: "كوافيرة مستقلة، شغالة من ٧ سنين في المكياج والعرايس. بشتغل في بيتي وبطلع للعميلة.",
    specialties: ["مكياج عروس", "مكياج سواريه", "رموش"],
    photos: ["/photos/makeup_face.jpg", "/photos/lashes.jpg", "/photos/team2.jpg"],
    cover: "/photos/makeup_face.jpg", rating: 4.9, reviews: 47,
    owner: "نور الهدى", ownerPhone: "01000001011", whatsapp: "201000001011", status: "APPROVED",
    services: [
      { name: "مكياج ناعم", min: 60, price: 400, cat: "MAKEUP" },
      { name: "مكياج سواريه", min: 90, price: 650, cat: "MAKEUP" },
      { name: "تركيب رموش", min: 90, price: 350, cat: "LASHES" },
    ],
  },
  {
    slug: "mona-hair", name: "منى شريف · كوافيرة", district: "زهراء المعادي", km: 3.2,
    bio: "متخصصة في القص والبروتين، وبشتغل في صالون صغير خاص بيا.",
    specialties: ["قص وتصفيف", "بروتين", "صبغة"],
    photos: ["/photos/hair.jpg", "/photos/team1.jpg", "/photos/salon_int.jpg"],
    cover: "/photos/hair.jpg", rating: 4.7, reviews: 31,
    owner: "منى شريف", ownerPhone: "01000001012", whatsapp: "201000001012", status: "APPROVED",
    services: [
      { name: "قص وتصفيف", min: 45, price: 250, cat: "HAIR" },
      { name: "بروتين", min: 120, price: 1100, cat: "HAIR" },
      { name: "سشوار", min: 40, price: 200, cat: "HAIR" },
    ],
  },
  {
    slug: "shaimaa-nails", name: "شيماء علي · كوافيرة", district: "دجلة", km: 2.7,
    bio: "منيكير وبديكير وأظافر، وبحب الشغل الهادي والنضيف.",
    specialties: ["منيكير", "باديكير", "أظافر"],
    photos: ["/photos/nails.jpg", "/photos/team3.jpg", "/photos/salon_int.jpg"],
    cover: "/photos/nails.jpg", rating: 4.6, reviews: 22,
    owner: "شيماء علي", ownerPhone: "01000001013", whatsapp: "201000001013", status: "APPROVED",
    services: [
      { name: "منيكير جل", min: 60, price: 300, cat: "NAILS" },
      { name: "باديكير سبا", min: 50, price: 260, cat: "NAILS" },
    ],
  },
  {
    slug: "hager-makeup", name: "سماح نبيل · كوافيرة", district: "حدائق المعادي", km: 4.9,
    bio: "مكياج وعرايس، لسه بادية وطالبة الانضمام للمنصة.",
    specialties: ["مكياج"],
    photos: ["/photos/lashes.jpg", "/photos/team2.jpg"],
    cover: "/photos/lashes.jpg", rating: 0, reviews: 0,
    owner: "سماح نبيل", ownerPhone: "01000001014", whatsapp: "201000001014", status: "PENDING",
    services: [{ name: "مكياج ناعم", min: 60, price: 350, cat: "MAKEUP" }],
  },
];

export const CUSTOMERS = [
  { name: "سلمى حسن", phone: "01000002001", visits: 12, rating: 5.0, vip: true, joined: [2025, 3, 4] },
  { name: "شيرين عادل", phone: "01000002002", visits: 18, rating: 5.0, vip: true, joined: [2025, 5, 12] },
  { name: "نسرين عبد الله", phone: "01000002003", visits: 9, rating: 4.9, vip: false, joined: [2025, 8, 3] },
  { name: "ياسمين فؤاد", phone: "01000002004", visits: 4, rating: 4.9, vip: false, joined: [2026, 9, 21] },
  { name: "هبة عبد الرحمن", phone: "01000002005", visits: 6, rating: 4.8, vip: false, joined: [2026, 2, 15] },
  { name: "فاطمة السيد", phone: "01000002006", visits: 7, rating: 4.8, vip: false, joined: [2026, 1, 9] },
  { name: "مريم طارق", phone: "01000002007", visits: 15, rating: 4.7, vip: true, joined: [2025, 4, 18] },
  { name: "دينا سمير", phone: "01000002008", visits: 21, rating: 4.6, vip: false, joined: [2025, 2, 1] },
  { name: "رنا خالد", phone: "01000002009", visits: 2, rating: 4.5, vip: false, joined: [2026, 10, 2] },
  { name: "مي عبد الرحمن", phone: "01000002010", visits: 3, rating: 4.4, vip: false, joined: [2026, 8, 14] },
];

export const REVIEW_TEXTS = [
  "أحسن منيكير جربته في المعادي، والمكان نضيف جداً.",
  "الاستقبال حلو والمواعيد مظبوطة، مفيش انتظار.",
  "الخدمة ممتازة بس الأسعار شوية عالية.",
  "سارة شاطرة جداً في الرموش، طلعوا طبيعي زي ما طلبت.",
  "المكان هادي ومريح، هرجع تاني أكيد.",
  "النتيجة أحلى من الصور، شكراً ليكم.",
  "اتأخرت المواعيد نص ساعة بس اعتذروا وعوضوني.",
  "نضافة عالية وأدوات معقمة، ده اللي يهمني.",
  "أحلى حمام مغربي، وخرجت حاسة إني اتولدت من جديد.",
  "الفريق محترم وبيسأل على التفاصيل قبل ما يبدأ.",
  "الأسعار مكتوبة واضحة ومفيش مفاجآت في الآخر.",
  "حجزت من التطبيق على واتساب وردوا عليّ في ٥ دقايق.",
];

export const SALMA_NOTE = "بتحب الدرجات الهادية · عندها حساسية من الأسيتون · بتحجز عادةً بعد الشغل";
