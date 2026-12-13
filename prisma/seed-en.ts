/**
 * English copy for the demo fixtures. Hand-written names, not a literal
 * transliteration: "صالون ليلى بيوتي" is "Layla Beauty Salon", "ستوديو سارة"
 * is "Sara Studio". Anything missing stays null and the UI falls back to Arabic.
 */

const SALON: Record<string, string> = {
  "صالون ليلى بيوتي": "Layla Beauty Salon",
  "جلام روم": "Glam Room",
  "ستوديو سارة": "Sara Studio",
  "نيل سبا": "Nile Spa",
  "لوتس سبا": "Lotus Spa",
  "أوركيد سبا": "Orchid Spa",
  "سيرين سبا": "Sirene Spa",
  "داليدا بيوتي": "Dalida Beauty",
  "هير هاوس": "Hair House",
  "روز سبا": "Rose Spa",
  "صالون مروة": "Marwa Salon",
  "بيوتي لاب": "Beauty Lab",
  "صالون ياسمين": "Yasmine Salon",
  "لمسة أنيقة": "Elegant Touch",
  "صالون نون": "Noon Salon",
  "ذا ستايل روم": "The Style Room",
  "صالون ريتا": "Rita Salon",
  "جلو بيوتي": "Glow Beauty",
  "صالون فاطمة": "Fatma Salon",
  "إيلاف بيوتي": "Elaf Beauty",
  "صالون دودو": "Dodo Salon",
  "لاكشري هير": "Luxury Hair",
  "صالون سلمى": "Salma Salon",
  "رويال بيوتي": "Royal Beauty",
  "صالون هنا": "Hana Salon",
  "ستايل هب": "Style Hub",
  "سبا الأمل": "Al Amal Spa",
  "بلو سبا": "Blue Spa",
  "سبا سكاي": "Sky Spa",
  "أورينت سبا": "Orient Spa",
  "ريلاكس زون": "Relax Zone",
  "هيلينج سبا": "Healing Spa",
  "مساج هاوس": "Massage House",
  "سبا نسمة": "Nisma Spa",
  "ذا سبا كايرو": "The Spa Cairo",
  "صالون جوليا": "Julia Salon",
  "صالون أمل": "Amal Salon",
  "ستوديو نيل": "Nile Studio",
  "بيوتي كورنر": "Beauty Corner",
  "سبا الياسمين": "Jasmine Spa",
  "صالون نور": "Nour Salon",
  "نور الهدى": "Nour El Hoda",
  "سبا جزيرة الريم": "Al Reem Island Spa",
  "سماح نبيل · كوافيرة": "Samah Nabil · Stylist",
  "شيماء علي · كوافيرة": "Shaimaa Ali · Stylist",
  "منى شريف · كوافيرة": "Mona Sherif · Stylist",
  "نور الهدى · كوافيرة": "Nour El Hoda · Stylist",
  "صالون أبوظبي بيوتي": "Abu Dhabi Beauty Salon",
  "صالون أفروديت": "Aphrodite Salon",
  "صالون أمل الحمراء": "Amal Al Hamra Salon",
  "صالون إليغانس": "Elegance Salon",
  "صالون جميلة دبي": "Jameela Dubai Salon",
  "صالون روز جدة": "Rose Jeddah Salon",
  "صالون زهرة الخليج": "Zahrat Al Khaleej Salon",
  "صالون فينوس": "Venus Salon",
  "صالون لافندر": "Lavender Salon",
  "صالون لمسة العليا": "Lamsat Al Olaya Salon",
  "صالون لمسة مارينا": "Lamsa Marina Salon",
  "صالون ليديز جيرماسويا": "Ladies Germasogeia Salon",
  "صالون نجد بيوتي": "Najd Beauty Salon",
  "ماس سبا": "Maas Spa",
};


const PERSON: Record<string, string> = {
  "ليلى منصور": "Layla Mansour",
  "سارة فتحي": "Sara Fathy",
  "مي حسن": "Mai Hassan",
  "هدى كمال": "Hoda Kamal",
  "هالة سمير": "Hala Samir",
  "نور إبراهيم": "Nour Ibrahim",
  "أمينة رشاد": "Amina Rashad",
  "سارة عبد الله": "Sara Abdallah",
  "منى شريف": "Mona Sherif",
  "ريهام فوزي": "Reham Fawzy",
  "نادية فؤاد": "Nadia Fouad",
  "دعاء سامي": "Doaa Samy",
  "هند مصطفى": "Hend Mostafa",
  "سلوى رأفت": "Salwa Raafat",
  "إيمان صابر": "Eman Saber",
  "نهى عادل": "Noha Adel",
  "بسمة حمدي": "Basma Hamdy",
  "سيرين ماهر": "Sirene Maher",
  "عزة كمال": "Azza Kamal",
  "داليدا نصر": "Dalida Nasr",
  "شيماء علي": "Shaimaa Ali",
  "رودي مجدي": "Rody Magdy",
  "هبة عبد الرحمن": "Heba Abdelrahman",
  "ولاء سمير": "Walaa Samir",
  "رنا خالد": "Rana Khaled",
  "جيهان فؤاد": "Gehan Fouad",
  "سلمى رشدي": "Salma Roshdy",
  "نور الهدى": "Nour El Hoda",
  "هاجر مصطفي": "Hager Mostafa",
  "سلمى حسن": "Salma Hassan",
  "آية محمود": "Aya Mahmoud",
  "أميرة حمدي": "Amira Hamdy",
  "إيمان سليمان": "Eman Soliman",
  "بسمة رمضان": "Basma Ramadan",
  "تالية منصور": "Talia Mansour",
  "جميلة عادل": "Gamila Adel",
  "حنان فؤاد": "Hanan Fouad",
  "خديجة سمير": "Khadija Samir",
  "دعاء مجدي": "Doaa Magdy",
  "رحاب نبيل": "Rehab Nabil",
  "ريهام فتحي": "Reham Fathy",
  "زينب طلعت": "Zeinab Talaat",
  "سماح نبيل": "Samah Nabil",
  "سمر وجدي": "Samar Wagdy",
  "شروق عادل": "Shorouk Adel",
  "شيماء جابر": "Shaimaa Gaber",
  "صفاء حسين": "Safaa Hussein",
  "عبير سامي": "Abeer Samy",
  "علا سامي": "Ola Samy",
  "غادة رفعت": "Ghada Refaat",
  "فرح أنور": "Farah Anwar",
  "كريمة سالم": "Karima Salem",
  "لمياء راضي": "Lamia Rady",
  "مروة شعبان": "Marwa Shaaban",
  "نرمين صابر": "Nermin Saber",
  "نهال عاطف": "Nahal Atef",
  "هالة زكي": "Hala Zaki",
  "وفاء سمير": "Wafaa Samir",
  "يسرا كامل": "Yousra Kamel",
};


const TITLE: Record<string, string> = {
  "صاحبة الصالون · منيكير": "Salon owner · manicure",
  "صاحبة المكان · مكياج": "Owner · makeup",
  "صاحبة المكان · شعر": "Owner · hair",
  "صاحبة المكان · مساج": "Owner · massage",
  "صاحبة المكان · بشرة": "Owner · skincare",
  "صاحبة المكان · حمام مغربي": "Owner · Moroccan bath",
  "صاحبة المكان · منيكير": "Owner · manicure",
  "كوافيرة مستقلة": "Independent stylist",
  "منيكير": "Manicurist",
  "سكين كير": "Skincare specialist",
  "رموش": "Lashes",
  "شعر": "Hair",
  "مكياج": "Makeup",
  "صبغة": "Colour",
  "بروتين": "Keratin",
  "مساج": "Massage",
  "بشرة": "Skincare",
  "ساونا": "Sauna",
  "فيشل": "Facial",
  "فيشل ": "Facial",
  "عناية بالبشرة": "Skincare",
  "حمام مغربي": "Moroccan bath",
  "أظافر": "Nails",
  "باديكير": "Pedicure",
  "مكياج مناسبات": "Occasion makeup",
  "منيكير · باديكير · أظافر": "Manicure · pedicure · nails",
  "قص وتصفيف · بروتين · صبغة": "Cut & style · keratin · colour",
  "مكياج عروس · مكياج سواريه · رموش": "Bridal makeup · evening makeup · lashes",
  "سبا نسائي · مساج وعناية": "Women's spa · massage & care",
  "سبا نسائي": "Women's spa",
  "صالون نسائي": "Women's salon",
};

const SERVICE: Record<string, string> = {
  "مانيكير كلاسيك": "Classic manicure",
  "مانيكير جل": "Gel manicure",
  "باديكير سبا": "Spa pedicure",
  "تركيب رموش طبيعي": "Classic lash extensions",
  "مكياج سواريه": "Evening makeup",
  "قص وتصفيف": "Cut & style",
  "فيشل وتنظيف": "Facial & cleanse",
  "مكياج ناعم": "Soft glam makeup",
  "رموش مغناطيس": "Magnetic lashes",
  "مكياج عروس": "Bridal makeup",
  "بروتين": "Protein treatment",
  "صبغة": "Hair colour",
  "سشوار": "Blow-dry",
  "حمام كريم": "Deep conditioning",
  "مساج استرخاء سويدي": "Swedish relaxation massage",
  "مساج بالأحجار الساخنة": "Hot stone massage",
  "حمام مغربي ملكي": "Royal Moroccan bath",
  "فيشل تنظيف وتنضيف": "Deep-cleansing facial",
  "باقة الاسترخاء: مساج + حمام": "Relax package: massage + bath",
  "مساج استرخاء": "Relaxation massage",
  "مساج تايلاندي": "Thai massage",
  "ستيم روم": "Steam room",
  "ساونا": "Sauna",
  "فيشل تنظيف": "Cleansing facial",
  "مساج وجه": "Face massage",
  "عناية بالبشرة": "Skincare session",
  "حمام مغربي": "Moroccan bath",
  "مساج بالأحجار": "Stone massage",
  "تركيب أظافر": "Nail extensions",
  "مساج استرخاء 90 دقيقة": "90-minute relaxation massage",
  "حمام مغربي فاخر": "Luxury Moroccan bath",
  "فيشل فاخر": "Luxury facial",
  "باقة العروسة": "Bridal package",
  "تركيب رموش": "Lash extensions",
  "مع تنظيف الجلد": "with cuticle care",
  "مع مساج": "with massage",
  "فيشل": "Facial",
  "منيكير جل": "Gel manicure",
  "منيكير كلاسيك": "Classic manicure",
  "مكياج مناسبات": "Occasion makeup",
};

const TAGLINE: Record<string, string> = {
  "صالون نسائي · منيكير ورموش وشعر": "Women's salon · nails, lashes & hair",
  "مكياج ورموش · دجلة": "Makeup & lashes · Degla",
  "شعر وبروتين · زهراء المعادي": "Hair & keratin · Zahraa El Maadi",
  "سبا نسائي · مساج وحمام مغربي": "Women's spa · massage & Moroccan bath",
  "مساج استرخاء · ستيم روم · ساونا": "Relaxation massage · steam · sauna",
  "فيشل · مساج وجه · عناية بالبشرة": "Facials · face massage · skincare",
  "حمام مغربي · مساج بالأحجار": "Moroccan bath · hot stone massage",
  "منيكير وبديكير · زهراء المعادي": "Manicure & pedicure · Zahraa El Maadi",
  "شعر · حدائق المعادي": "Hair · Hadayek El Maadi",
  "سبا متكامل · الرحاب": "Full-service spa · Rehab",
};

const PLACE: Record<string, string> = {
  المعادي: "Maadi",
  دجلة: "Degla",
  "زهراء المعادي": "Zahraa El Maadi",
  "حدائق المعادي": "Hadayek El Maadi",
  الرحاب: "Rehab",
  مدينتي: "Madinaty",
  القاهرة: "Cairo",
  الجيزة: "Giza",
  "شارع 9، المعادي": "9 Street, Maadi",
  "شارع 231، دجلة": "231 Street, Degla",
  العليا: "Al Olaya",
  الرياض: "Riyadh",
  جدة: "Jeddah",
  دبي: "Dubai",
  "أبوظبي": "Abu Dhabi",
  نيقوسيا: "Nicosia",
  ليماسول: "Limassol",
  جيرماسويا: "Germasogeia",
  الخالدية: "Al Khalidiyah",
  الحمراء: "Al Hamra",
  "جزيرة الريم": "Al Reem Island",
  الشاطئ: "Al Shati",
  الملقا: "Al Malqa",
  الروضة: "Al Rawdah",
  جميرا: "Jumeirah",
  "دبي مارينا": "Dubai Marina",
  "الخليج التجاري": "Business Bay",
  لاكاثيا: "Lakatamia",
  سترافولوس: "Strovolos",
  أوكلا: "Oukla",
  "المرحلة الأولى": "Phase 1",
};

const REVIEW: Record<string, string> = {
  "أحسن منيكير جربته في المعادي، والمكان نضيف جداً.": "Best manicure I've had in Maadi, and the place is spotless.",
  "الاستقبال حلو والمواعيد مظبوطة، مفيش انتظار.": "Lovely welcome and the timing was exact, no waiting.",
  "الخدمة ممتازة بس الأسعار شوية عالية.": "Great service, though the prices are a little high.",
  "سارة شاطرة جداً في الرموش، طلعوا طبيعي زي ما طلبت.": "Sara is brilliant with lashes, they came out exactly as natural as I asked.",
  "المكان هادي ومريح، هرجع تاني أكيد.": "Quiet and comfortable, I'll definitely come back.",
  "النتيجة أحلى من الصور، شكراً ليكم.": "The result is better than the photos. Thank you.",
  "اتأخرت المواعيد نص ساعة بس اعتذروا وعوضوني.": "They ran half an hour late but apologised and made it up to me.",
  "نضافة عالية وأدوات معقمة، ده اللي يهمني.": "Very clean and the tools are sterilised, which is what matters to me.",
  "أحلى حمام مغربي، وخرجت حاسة إني اتولدت من جديد.": "The best Moroccan bath, I came out feeling brand new.",
  "الفريق محترم وبيسأل على التفاصيل قبل ما يبدأ.": "The team is respectful and asks about the details before starting.",
  "الأسعار مكتوبة واضحة ومفيش مفاجآت في الآخر.": "Prices are clearly listed, no surprises at the end.",
  "حجزت من التطبيق على واتساب وردوا عليّ في ٥ دقايق.": "I booked from the app on WhatsApp and they replied in five minutes.",
};

const norm = (v: string) =>
  v
    .replace(/\u0640/g, "")
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064a")
    .replace(/\u0629/g, "\u0647")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const index = (map: Record<string, string>) => {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) out[norm(k)] = v;
  return out;
};

const SALON_N = index(SALON);
const PERSON_N = index(PERSON);
const TITLE_N = index(TITLE);
const SERVICE_N = index(SERVICE);
const TAGLINE_N = index(TAGLINE);
const PLACE_N = index(PLACE);
const REVIEW_N = index(REVIEW);

const pick = (map: Record<string, string>, key: string | null | undefined) => (key ? (map[norm(key)] ?? null) : null);

export const enSalon = (v?: string | null) => pick(SALON_N, v);
export const enPerson = (v?: string | null) => pick(PERSON_N, v);
export const enTitle = (v?: string | null) => pick(TITLE_N, v);
export const enService = (v?: string | null) => pick(SERVICE_N, v);
export const enTagline = (v?: string | null) => pick(TAGLINE_N, v);
export const enPlace = (v?: string | null) => pick(PLACE_N, v);
export const enReview = (v?: string | null) => pick(REVIEW_N, v);

/** specialty chips, as a category word rather than a job title */
const SPECIALTY: Record<string, string> = {
  مكياج: "Makeup",
  "مكياج عروس": "Bridal makeup",
  "مكياج سواريه": "Evening makeup",
  رموش: "Lashes",
  منيكير: "Manicure",
  باديكير: "Pedicure",
  "أظافر": "Nails",
  "قص وتصفيف": "Cut & style",
  بروتين: "Protein treatment",
  صبغة: "Colour",
  شعر: "Hair",
  سبا: "Spa",
  مساج: "Massage",
  بشرة: "Skincare",
};

/** stylist bios, written rather than transliterated */
const BIO: Record<string, string> = {
  "مكياج وعرايس، لسه بادية وطالبة الانضمام للمنصة.":
    "Makeup and bridal work. Just starting out and applying to join the platform.",
  "منيكير وبديكير وأظافر، وبحب الشغل الهادي والنضيف.":
    "Manicures, pedicures and nails. I like calm, clean work.",
  "كوافيرة مستقلة، شغالة من ٧ سنين في المكياج والعرايس. بشتغل في بيتي وبطلع للعميلة.":
    "An independent stylist, seven years in makeup and bridal work. I work from my place and travel to the client.",
  "متخصصة في القص والبروتين، وبشتغل في صالون صغير خاص بيا.":
    "Cuts and protein treatments, in my own small salon.",
};

/** service notes */
const NOTE: Record<string, string> = {
  "بدل 1,350": "Was 1,350",
  "مع تنظيف الجلد": "with skin cleansing",
  "مع مساج": "with massage",
  "معالجة ست": "Six-session treatment",
  "غرفة خاصة": "Private room",
};

const SPECIALTY_N = index(SPECIALTY);
const BIO_N = index(BIO);
const NOTE_N = index(NOTE);
export const enSpecialty = (v?: string | null) => pick(SPECIALTY_N, v);
export const enBio = (v?: string | null) => pick(BIO_N, v);
export const enNote = (v?: string | null) => pick(NOTE_N, v);
