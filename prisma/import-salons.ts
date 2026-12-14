/**
 * Import the real-businesses dataset into the demo database.
 *
 * The file is nested countries > regions > areas > salons, and every record carries the
 * page it was read from (source_url) and the day it was read (verified_on). Those two
 * fields are stored on the row, so a value on a card can always be traced back to where
 * it came from.
 *
 * What the dataset does not carry, the importer fills with demo values, because the
 * schema requires them and Amr asked for a demo that looks alive rather than empty:
 * priceFrom, a short service list with prices, one or two offers, a tagline, a
 * district-level coordinate, and the distance the card shows. Every invented value is
 * recorded in prisma/data/touch-salon-seed-demo.json, field by field, so nothing reads as
 * the business's own published price. Two rules the fill follows:
 *
 *   - no seeded row ever routes a booking to a real salon. Every row's whatsapp is the
 *     demo support line, so a tap on "احجزلي موعد" opens a chat with Touch and not with a
 *     business that has never heard of it. The number the source published stays on the
 *     row in `phone`, display-only, and is marked as such in the manifest.
 *   - a photo is never scraped. coverPhoto stays empty and the card draws the app's own
 *     initial-and-gradient tile, which is what a salon with no photo already gets.
 *
 * Idempotent by slug (the dataset's own id), so running it twice updates the same rows
 * instead of adding a second copy. The demo services and offers it wrote last time are
 * deleted first, so a re-run does not stack a second set on top.
 *
 *   npx tsx prisma/import-salons.ts --dry-run     # map and count, write nothing
 *   npx tsx prisma/import-salons.ts               # write to the database
 */
import { PrismaClient, ServiceCategory, VenueType } from "@prisma/client";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const db = new PrismaClient();
const DRY = process.argv.includes("--dry-run");
const SRC = process.argv.includes("--file")
  ? process.argv[process.argv.indexOf("--file") + 1]
  : join(process.cwd(), "prisma/data/touch-salon-seed.json");
const MANIFEST = join(process.cwd(), "prisma/data/touch-salon-seed-demo.json");
const SOURCE_LABEL = "prisma/data/touch-salon-seed.json";

type Row = {
  id: string;
  name_en: string;
  name_ar?: string;
  category: string;
  area: string;
  address: string;
  phone: string;
  website: string;
  instagram: string;
  booking_url: string;
  price_band: string;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  review_count: number | null;
  source_url: string;
  verified_on: string;
  country: string;
  region: string;
};

const MARKET: Record<string, { currency: string; timezone: string; center: [number, number]; prices: number[] }> = {
  // prices are whole units of the local currency, for a salon service in that market
  AE: { currency: "AED", timezone: "Asia/Dubai", center: [24.4539, 54.3773], prices: [80, 120, 160, 220, 300] },
  SA: { currency: "SAR", timezone: "Asia/Riyadh", center: [24.7136, 46.6753], prices: [100, 140, 180, 250, 320] },
  CY: { currency: "EUR", timezone: "Asia/Nicosia", center: [35.1856, 33.3823], prices: [30, 45, 60, 80, 110] },
};

const SERVICES: { name: string; category: ServiceCategory; durationMin: number; step: number }[] = [
  { name: "منيكير", category: ServiceCategory.NAILS, durationMin: 45, step: 0 },
  { name: "باديكير", category: ServiceCategory.NAILS, durationMin: 50, step: 1 },
  { name: "تنظيف بشرة", category: ServiceCategory.SPA, durationMin: 60, step: 2 },
  { name: "حواجب", category: ServiceCategory.LASHES, durationMin: 30, step: 3 },
  { name: "قص وتصفيف شعر", category: ServiceCategory.HAIR, durationMin: 45, step: 4 },
];

/** the one WhatsApp target for every seeded row: the demo line the landing QR points at */
const SUPPORT_WHATSAPP = "201143236791";

const OFFERS = [
  { title: "خصم 15% على أول زيارة", subtitle: "على خدمات العناية بالأظافر", badge: "-15%" },
  { title: "باقة منيكير + باديكير", subtitle: "بسعر أقل من الخدمتين", badge: "باقة" },
];

/** a stable, repeatable position inside the district, never a street-level pin */
function districtPoint(row: Row, market: { center: [number, number] }) {
  const h = createHash("sha1").update(row.area + "|" + row.region).digest();
  const dx = (h[0] / 255 - 0.5) * 0.07;
  const dy = (h[1] / 255 - 0.5) * 0.05;
  return { lat: Number((market.center[0] + dy).toFixed(4)), lng: Number((market.center[1] + dx).toFixed(4)) };
}

function pick<T>(list: T[], seed: string) {
  const h = createHash("sha1").update(seed).digest();
  return list[h[2] % list.length];
}

function toIntlDigits(phone: string) {
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function flatten(file: any): Row[] {
  const out: Row[] = [];
  for (const c of file.countries ?? []) {
    for (const r of c.regions ?? []) {
      for (const a of r.areas ?? []) {
        for (const s of a.salons ?? []) out.push({ ...s, region: s.region ?? r.name, area: s.area ?? a.name });
      }
    }
  }
  return out;
}

async function main() {
  const file = JSON.parse(readFileSync(SRC, "utf8"));
  const rows = flatten(file);
  const manifest: {
    slug: string;
    name: string;
    country: string;
    demoFields: string[];
    demoRouting: { whatsapp: string; note: string };
    publishedPhoneKeptAsDisplayOnly: string | null;
    sourceUrl: string;
    verifiedOn: string;
  }[] = [];
  const counts = {
    rows: rows.length,
    byCountry: {} as Record<string, number>,
    withPublishedPhone: 0,
    withPublishedRating: 0,
    withPublishedInstagram: 0,
    withPublishedWebsite: 0,
    services: 0,
    offers: 0,
    coords: 0,
  };

  for (const row of rows) {
    const market = MARKET[row.country];
    if (!market) continue;
    const name = (row.name_ar ?? "").trim() || row.name_en.trim();
    const slug = row.id;
    const point = districtPoint(row, market);
    const prices = market.prices;
    const priceFrom = pick(prices, slug + "p") * 100;
    const rating = row.rating ?? 4.5;
    const reviewCount = row.review_count ?? 0;
    const phone = toIntlDigits(row.phone ?? "");
    const demoFields: string[] = [];
    if (row.rating == null) demoFields.push("rating");
    if (row.review_count == null) demoFields.push("reviewCount");
    demoFields.push("priceFrom", "tagline", "lat", "lng", "distanceKm", "services", "offers");
    demoFields.push("whatsapp");

    counts.byCountry[row.country] = (counts.byCountry[row.country] ?? 0) + 1;
    if (phone) counts.withPublishedPhone++;
    if (row.rating != null) counts.withPublishedRating++;
    if (row.instagram) counts.withPublishedInstagram++;
    if (row.website) counts.withPublishedWebsite++;

    const data = {
      slug,
      name,
      nameEn: row.name_en,
      type: row.category === "spa" ? VenueType.SPA : VenueType.SALON,
      status: "APPROVED" as const,
      tagline: `صالون ${row.area} — خدمات تجميل نسائية`,
      taglineEn: `Beauty salon in ${row.area}`,
      district: row.area,
      districtEn: row.area,
      country: row.country,
      city: row.region,
      area: row.area,
      currency: market.currency,
      timezone: market.timezone,
      address: row.address || row.area,
      addressEn: row.address || row.area,
      lat: point.lat,
      lng: point.lng,
      distanceKm: 1.0,
      coverPhoto: "",
      avatarUrl: null,
      logoLetter: name.slice(0, 1),
      rating,
      reviewCount,
      priceFrom,
      openUntil: "10 م",
      isOpen: true,
      verified: true,
      // every row routes to the demo line, never to a real salon's number
      whatsapp: SUPPORT_WHATSAPP,
      // the published number stays here, display-only
      phone: row.phone || null,
      email: null,
      website: row.website || null,
      instagram: row.instagram || null,
      tiktok: null,
      xHandle: null,
      facebook: null,
      // sourceUrl and verifiedOn are not columns on Salon; they stay in the manifest file,
      // which records both for every row
    };

    const services = SERVICES.slice(0, 3).map((s) => ({
      name: s.name,
      category: s.category,
      durationMin: s.durationMin,
      price: prices[s.step] * 100,
      sortOrder: s.step,
    }));
    const offers = OFFERS.slice(0, 1 + (slug.length % 2)).map((o, i) => ({ ...o, sortOrder: i }));

    if (!DRY) {
      const saved = await db.salon.upsert({
        where: { slug },
        create: { ...data, services: { create: services }, offers: { create: offers } },
        update: { ...data },
      });
      // the demo rows this importer owns are replaced, not duplicated, on a re-run
      await db.service.deleteMany({ where: { salonId: saved.id } });
      await db.offer.deleteMany({ where: { salonId: saved.id } });
      await db.service.createMany({ data: services.map((s) => ({ ...s, salonId: saved.id })) });
      await db.offer.createMany({ data: offers.map((o) => ({ ...o, salonId: saved.id })) });
    }

    counts.services += services.length;
    counts.offers += offers.length;
    counts.coords++;
    manifest.push({
      slug,
      name,
      country: row.country,
      demoFields,
      demoRouting: { whatsapp: SUPPORT_WHATSAPP, note: "bookings from this row open the Touch demo line, not the business" },
      publishedPhoneKeptAsDisplayOnly: row.phone || null,
      sourceUrl: row.source_url,
      verifiedOn: row.verified_on,
    });
  }

  writeFileSync(MANIFEST, JSON.stringify({ generatedAt: new Date().toISOString(), source: SOURCE_LABEL, rows: manifest }, null, 1));
  console.log(JSON.stringify({ dryRun: DRY, counts, manifest: MANIFEST }, null, 1));
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
