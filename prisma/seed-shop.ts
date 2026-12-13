/**
 * Shop fixtures: 25 products across three categories (wigs / nails / skincare),
 * owned by the demo salons or by Touch itself, plus two past orders so the
 * customer's "طلباتي" screen has real rows. Prices are piasters.
 */
import type { PrismaClient, ProductCategory } from "@prisma/client";
import { egp } from "../src/lib/money";

type Row = {
  ar: string; en: string; cat: ProductCategory; pounds: number; stock: number;
  salon?: string; desc: string; descEn: string; image: string; active?: boolean;
};

const IMG: Record<ProductCategory, string> = { WIGS: "/photos/hair.jpg", NAILS: "/photos/nails.jpg", SKINCARE: "/photos/lavender.jpg", LENSES: "/photos/products/lens-01.jpg" };

const PRODUCTS: Row[] = [
  { ar: "بوريه شعر طبيعي 20 بوصة", en: "Human hair wig, 20 inch", cat: "WIGS", pounds: 4200, stock: 3, salon: "layla-beauty", image: "/photos/products/wig-01.jpg",
    desc: "شعر طبيعي 100%، طول 20 بوصة، مع فرق طبيعي وأطراف مخيطة يدوي.", descEn: "100% human hair, 20 inch, natural parting, hand-tied lace front." },
  { ar: "بوريه كلوز لاس 18 بوصة", en: "Closure lace wig, 18 inch", cat: "WIGS", pounds: 3100, stock: 5, salon: "layla-beauty", image: "/photos/products/wig-02.jpg",
    desc: "كلوز لاس شفاف، كثافة 150%، مناسب للاستخدام اليومي.", descEn: "Transparent closure lace, 150% density, made for everyday wear." },
  { ar: "بوريه بوب قصير", en: "Short bob wig", cat: "WIGS", pounds: 1850, stock: 0, salon: "glam-room", image: "/photos/products/wig-03.jpg",
    desc: "بوب قصير مستقيم، شعر صناعي حراري، لونه أسود طبيعي.", descEn: "Short straight bob, heat-friendly synthetic, natural black." },
  { ar: "باروكة كيرلي فوليوم", en: "Curly volume wig", cat: "WIGS", pounds: 2600, stock: 4, salon: "glam-room", image: "/photos/products/wig-04.jpg",
    desc: "كيرلي كثيف بخصلات ناعمة، طول 16 بوصة.", descEn: "Dense curls with soft ringlets, 16 inch." },
  { ar: "وصلات شعر طبيعي 7 قطع", en: "Clip-in hair extensions, 7 pieces", cat: "WIGS", pounds: 1450, stock: 8, salon: "studio-sara", image: "/photos/products/wig-05.jpg",
    desc: "سبع قطع كليب-إن، شعر طبيعي، تتحط وتتشال في دقيقتين.", descEn: "Seven clip-in pieces, real hair, on and off in two minutes." },
  { ar: "بوريه أومبريه بني", en: "Brown ombre wig", cat: "WIGS", pounds: 3600, stock: 2, salon: "studio-sara", image: "/photos/products/wig-06.jpg",
    desc: "أومبريه من الأسود للبني، طول 22 بوصة، كثافة عالية.", descEn: "Black-to-brown ombre, 22 inch, high density." },
  { ar: "بوريه طبيعي 24 بوصة فاخر", en: "Luxury human hair wig, 24 inch", cat: "WIGS", pounds: 5400, stock: 1, image: "/photos/products/wig-07.jpg",
    desc: "شعر طبيعي فاخر 24 بوصة، إنتاج محدود، مع علبة حفظ.", descEn: "Premium 24 inch human hair, limited run, storage box included." },
  { ar: "بوريه صناعي للتدريب", en: "Practice synthetic wig", cat: "WIGS", pounds: 620, stock: 12, image: "/photos/products/wig-08.jpg",
    desc: "باروكة صناعية للتدريب على القص والتصفيف.", descEn: "Synthetic wig for cutting and styling practice." },

  { ar: "طقم أظافر جل كامل", en: "Full gel nail kit", cat: "NAILS", pounds: 480, stock: 10, salon: "layla-beauty", image: "/photos/products/nails-01.jpg",
    desc: "جيل كامل بأربع طبقات، يدوم من 3 لـ4 أسابيع.", descEn: "Four-layer full gel set, lasts three to four weeks." },
  { ar: "مانيكير فرنش كلاسيك", en: "Classic French manicure set", cat: "NAILS", pounds: 320, stock: 6, salon: "layla-beauty", image: "/photos/products/nails-02.jpg",
    desc: "فرنش كلاسيك بأطراف مدببة أو مربعة زي ما تحبي.", descEn: "Classic French tips, square or almond, your pick." },
  { ar: "أظافر أكريليك طويلة", en: "Long acrylic nails", cat: "NAILS", pounds: 560, stock: 0, salon: "glam-room", image: "/photos/products/nails-03.jpg",
    desc: "أكريليك طويل بشكل لوز، مع تصميم لون واحد.", descEn: "Long almond acrylics with a single-colour design." },
  { ar: "طقم أظافر كروم", en: "Chrome nail set", cat: "NAILS", pounds: 640, stock: 4, salon: "glam-room", image: "/photos/products/nails-04.jpg",
    desc: "طبقة كروم لامعة على جيل، بتلمع بشكل قوي في الإضاءة.", descEn: "Glossy chrome over gel, catches the light hard." },
  { ar: "باديكير سبا كامل", en: "Full spa pedicure", cat: "NAILS", pounds: 420, stock: 7, salon: "nile-spa", image: "/photos/products/nails-05.jpg",
    desc: "باديكير مع نقع وملح وسكراب ومساج للقدم.", descEn: "Pedicure with soak, salt scrub and a foot massage." },
  { ar: "أظافر جل بالتصميم", en: "Gel nails with nail art", cat: "NAILS", pounds: 700, stock: 3, salon: "studio-sara", image: "/photos/products/nails-06.jpg",
    desc: "جل مع رسم يدوي على إصبعين، تصميم تختاريه من الكتالوج.", descEn: "Gel with hand-painted art on two nails, design from the catalogue." },
  { ar: "مزيل جل احترافي 100 مل", en: "Professional gel remover 100ml", cat: "NAILS", pounds: 180, stock: 15, image: "/photos/products/nails-07.jpg",
    desc: "مزيل جل احترافي، 100 مل، آمن على الأظافر الطبيعية.", descEn: "Professional gel remover, 100ml, safe on natural nails." },
  { ar: "طقم أدوات مانيكير", en: "Manicure tool set", cat: "NAILS", pounds: 260, stock: 9, image: "/photos/products/nails-08.jpg",
    desc: "ست أدوات ستانلس في جراب جلد.", descEn: "Six stainless tools in a leather case." },

  { ar: "سيرم فيتامين سي", en: "Vitamin C serum", cat: "SKINCARE", pounds: 450, stock: 11, salon: "nile-spa", image: "/photos/products/skin-01.jpg",
    desc: "سيرم 15% فيتامين سي، 30 مل، للاستخدام الصباحي.", descEn: "15% vitamin C serum, 30ml, for morning use." },
  { ar: "كريم ترطيب بالهيالورونيك", en: "Hyaluronic moisturiser", cat: "SKINCARE", pounds: 380, stock: 14, salon: "nile-spa", image: "/photos/products/skin-02.jpg",
    desc: "كريم ترطيب خفيف بالهيالورونيك، مناسب للبشرة الدهنية.", descEn: "Light hyaluronic moisturiser, suits oily skin." },
  { ar: "ماسك طين البحر الميت", en: "Dead Sea clay mask", cat: "SKINCARE", pounds: 290, stock: 0, salon: "lotus-spa", image: "/photos/products/skin-03.jpg",
    desc: "ماسك طين طبيعي، 150 جم، للتنظيف العميق مرة في الأسبوع.", descEn: "Natural clay mask, 150g, deep clean once a week." },
  { ar: "زيت مساج باللافندر", en: "Lavender massage oil", cat: "SKINCARE", pounds: 340, stock: 8, salon: "lotus-spa", image: "/photos/products/skin-04.jpg",
    desc: "زيت مساج باللافندر، 250 مل، مخصص للمساج الاسترخائي.", descEn: "Lavender massage oil, 250ml, made for relaxation massage." },
  { ar: "سكراب جسم بالقهوة", en: "Coffee body scrub", cat: "SKINCARE", pounds: 260, stock: 12, salon: "orchid-spa", image: "/photos/products/skin-05.jpg",
    desc: "سكراب قهوة وزيت جوز هند، 200 جم.", descEn: "Coffee and coconut oil scrub, 200g." },
  { ar: "واقي شمس SPF 50", en: "Sunscreen SPF 50", cat: "SKINCARE", pounds: 520, stock: 6, salon: "orchid-spa", image: "/photos/products/skin-06.jpg",
    desc: "واقي شمس خفيف SPF 50، مفيش أثر أبيض على البشرة.", descEn: "Light SPF 50, no white cast." },
  { ar: "طقم عناية بالبشرة 4 قطع", en: "Four-piece skincare set", cat: "SKINCARE", pounds: 980, stock: 2, image: "/photos/products/skin-07.jpg",
    desc: "غسول + تونر + سيرم + كريم، في علبة هدية.", descEn: "Cleanser, toner, serum and cream in a gift box." },
  { ar: "أمبولات كولاجين 7 أيام", en: "Seven-day collagen ampoules", cat: "SKINCARE", pounds: 610, stock: 5, salon: "siren-spa", image: "/photos/products/skin-08.jpg",
    desc: "سبع أمبولات كولاجين لسبع ليالي متتالية.", descEn: "Seven collagen ampoules for seven nights." },
  { ar: "مرطب شفايف بالشيا", en: "Shea lip balm", cat: "SKINCARE", pounds: 120, stock: 20, image: "/photos/products/skin-09.jpg",
    desc: "مرطب شفايف بزبدة الشيا، 15 جم.", descEn: "Shea butter lip balm, 15g." },
];

const MORE_PRODUCTS: Row[] = [
  // more of a beauty shop: lenses, masks and creams
  { ar: "عدسات لاصقة شهرية", en: "Monthly contact lenses", cat: "LENSES", pounds: 450, stock: 14, image: "/photos/products/lens-01.jpg",
    desc: "عدسات لاصقة شهرية شفافة، راحة طول اليوم مع عدسة تنفّس.", descEn: "Clear monthly contact lenses, comfortable all day." },
  { ar: "عدسات ملونة بني عسلي", en: "Honey brown colored lenses", cat: "LENSES", pounds: 620, stock: 9, image: "/photos/products/lens-02.jpg",
    desc: "عدسات ملونة بني عسلي، تغيّر لون العين بشكل طبيعي.", descEn: "Honey brown colored lenses for a natural eye change." },
  { ar: "طقم عدسات + محلول", en: "Lens kit with solution", cat: "LENSES", pounds: 780, stock: 6, image: "/photos/products/lens-03.jpg",
    desc: "علبة عدسات + محلول 360 مل + قطّارة للعين.", descEn: "Lens case, 360 ml solution and eye drops." },
  { ar: "كريم مرطب ليلي", en: "Night moisturizer", cat: "SKINCARE", pounds: 460, stock: 12, image: "/photos/products/cream-01.jpg",
    desc: "كريم ليلي غني بالمرطبات، للبشرة الجافة.", descEn: "Rich night cream for dry skin." },
  { ar: "كريم ترطيب بزبدة الشيا", en: "Shea butter cream", cat: "SKINCARE", pounds: 390, stock: 15, image: "/photos/products/cream-02.jpg",
    desc: "كريم جسم بزبدة الشيا، مناسب بعد الحمام الساخن.", descEn: "Body cream with shea butter, great after a hot bath." },
  { ar: "كريم حماية من الشمس SPF 30", en: "SPF 30 face cream", cat: "SKINCARE", pounds: 540, stock: 8, image: "/photos/products/cream-03.jpg",
    desc: "كريم نهاري بحماية SPF 30، خفيف على البشرة.", descEn: "Light day cream with SPF 30." },
];

export async function seedShop(db: PrismaClient) {
  const salons = await db.salon.findMany({ select: { id: true, slug: true, currency: true } });
  const bySlug = new Map(salons.map((s) => [s.slug, s.id]));
  let made = 0;
  const perCat: Record<string, number> = {};
  for (const p of [...PRODUCTS, ...MORE_PRODUCTS]) {
    const i = made;
    const n = (perCat[p.cat] = (perCat[p.cat] ?? 0) + 1);
    // every row carries its own photo path, so a re-seed always keeps 31 distinct images
    const image = p.image;
    await db.product.create({
      data: {
        salonId: p.salon ? bySlug.get(p.salon) ?? null : null,
        name: p.ar, nameEn: p.en, description: p.desc, descriptionEn: p.descEn,
        price: egp(p.pounds), image, stock: p.stock,
        isActive: p.active ?? true, category: p.cat, sortOrder: i,
      },
    });
    made++;
  }

  // two orders for the first customer so "طلباتي" is not an empty screen
  const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
  if (customer) {
    const first = await db.product.findFirst({ where: { stock: { gt: 0 } }, orderBy: { sortOrder: "asc" } });
    const second = await db.product.findFirst({ where: { category: "SKINCARE", stock: { gt: 0 } }, orderBy: { sortOrder: "asc" } });
    if (first && second) {
      const mk = async (status: "DELIVERED" | "PENDING", daysAgo: number, fulfillment: "DELIVERY" | "PICKUP", items: { id: string; name: string; price: number; qty: number }[]) => {
        const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
        const deliveryFee = fulfillment === "DELIVERY" ? egp(40) : 0;
        const createdAt = new Date(Date.now() - daysAgo * 86400000);
        await db.order.create({
          data: {
            number: `TC-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}-${String(1000 + Math.floor(Math.random() * 8999))}`,
            customerId: customer.id, status, fulfillment, subtotal, deliveryFee, total: subtotal + deliveryFee,
            address: fulfillment === "DELIVERY" ? "12 شارع 9، المعادي" : null,
            addressEn: fulfillment === "DELIVERY" ? "12 Street 9, Maadi" : null,
            phone: customer.phone, createdAt, updatedAt: createdAt,
            items: { create: items.map((i) => ({ productId: i.id, name: i.name, price: i.price, qty: i.qty })) },
          },
        });
      };
      await mk("DELIVERED", 9, "DELIVERY", [{ id: first.id, name: first.name, price: first.price, qty: 1 }]);
      await mk("PENDING", 1, "PICKUP", [{ id: second.id, name: second.name, price: second.price, qty: 2 }]);

      // salon orders, so a seller's own orders screen is not empty
      const salonProducts = await db.product.findMany({ where: { salonId: { not: null }, stock: { gt: 0 } }, orderBy: { sortOrder: "asc" }, take: 2 });
      if (salonProducts.length) {
        const salonId = salonProducts[0].salonId!;
        for (let n = 0; n < salonProducts.length; n++) {
          const p = salonProducts[n];
          const subtotal = p.price * (n + 1);
          const createdAt = new Date(Date.now() - (n + 2) * 86400000);
          await db.order.create({
            data: {
              number: `TC-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}-${String(2000 + Math.floor(Math.random() * 7999))}`,
              customerId: customer.id, salonId, status: n === 0 ? "CONFIRMED" : "PENDING", fulfillment: "DELIVERY",
              subtotal, deliveryFee: egp(40), total: subtotal + egp(40),
              address: "8 شارع 100، المعادي", addressEn: "8 Street 100, Maadi", phone: customer.phone, note: n === 1 ? "لو ينفع بعد الضهر" : null,
              createdAt, updatedAt: createdAt,
              items: { create: [{ productId: p.id, name: p.name, price: p.price, qty: n + 1 }] },
            },
          });
        }
      }
    }
  }
  console.log(`shop products=${made} orders=${await db.order.count()}`);
}

if (process.argv[1]?.includes("seed-shop")) {
  const { PrismaClient } = require("@prisma/client") as typeof import("@prisma/client");
  const db = new PrismaClient();
  seedShop(db).finally(() => db.$disconnect());
}
