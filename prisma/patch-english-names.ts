/**
 * Idempotent, targeted patch: fills the English columns on a live demo database
 * that must never be re-seeded. Arabic columns are never touched, no rows are
 * created or deleted, and a second run changes nothing.
 *
 *   npx tsx prisma/patch-english-names.ts --dry-run
 *   npx tsx prisma/patch-english-names.ts
 *
 * Salon:   nameEn, taglineEn, districtEn, areaEn, cityEn, addressEn, bioEn, specialtiesEn
 * Staff:   nameEn, titleEn
 * Service: nameEn, noteEn
 *
 * Only rows where the English column is empty and a translation exists in
 * prisma/seed-en.ts are written. Anything the map does not know is left as is.
 */
import { PrismaClient } from "@prisma/client";
import { enBio, enNote, enPerson, enPlace, enSalon, enService, enSpecialty, enTagline, enTitle } from "./seed-en";

const dry = process.argv.includes("--dry-run");
const db = new PrismaClient();
const counts: Record<string, number> = {};

function bump(k: string) { counts[k] = (counts[k] ?? 0) + 1; }

/** a value counts as missing when it is empty or still carries Arabic letters */
const missing = (v?: string | null) => !v || /[\u0600-\u06FF]/.test(v);

async function main() {
  const salons = await db.salon.findMany({
    select: { id: true, name: true, nameEn: true, tagline: true, taglineEn: true, district: true, districtEn: true, area: true, areaEn: true, city: true, cityEn: true, address: true, addressEn: true, bio: true, bioEn: true, specialties: true, specialtiesEn: true },
  });
  for (const s of salons) {
    const data: Record<string, unknown> = {};
    if (missing(s.nameEn)) { const v = enSalon(s.name); if (v) { data.nameEn = v; bump("salon.nameEn"); } }
    if (missing(s.taglineEn)) {
      // a tagline is often the salon's specialties joined with "·", so translate
      // each segment and only use the result when every segment is known
      const whole = enTagline(s.tagline);
      const parts = s.tagline.split("·").map((x) => x.trim()).filter(Boolean);
      const mapped = parts.map((x) => enTitle(x) ?? enService(x) ?? null);
      const joined = parts.length > 0 && mapped.every(Boolean) ? mapped.join(" · ") : null;
      const v = whole ?? joined;
      if (v) { data.taglineEn = v; bump("salon.taglineEn"); }
    }
    if (missing(s.districtEn)) { const v = enPlace(s.district); if (v) { data.districtEn = v; bump("salon.districtEn"); } }
    if (missing(s.areaEn)) { const v = enPlace(s.area); if (v) { data.areaEn = v; bump("salon.areaEn"); } }
    if (missing(s.cityEn)) { const v = enPlace(s.city); if (v) { data.cityEn = v; bump("salon.cityEn"); } }
    if (missing(s.addressEn)) {
      // addresses are "<street>, <district>" strings; translate the parts when the
      // whole string is not in the map ("شارع 45، زهراء المعادي" -> "45 Street, Zahraa El Maadi")
      const whole = enPlace(s.address);
      const parts = s.address.split("،").map((x) => x.trim()).filter(Boolean);
      const mapped = parts.map((p) => {
        const direct = enPlace(p);
        if (direct) return direct;
        const street = p.match(/^شارع\s*(\d+)$/);
        if (street) return `${street[1]} Street`;
        return null;
      });
      const composed = parts.length > 0 && mapped.every(Boolean) ? mapped.join(", ") : null;
      const v = whole ?? composed;
      if (v) { data.addressEn = v; bump("salon.addressEn"); }
    }
    if (missing(s.bioEn) && s.bio) { const v = enBio(s.bio); if (v) { data.bioEn = v; bump("salon.bioEn"); } }
    if (Array.isArray(s.specialties) && s.specialties.length) {
      const mapped = s.specialties.map((x) => enSpecialty(x) ?? "");
      const changed = mapped.some((v, i) => v && v !== (s.specialtiesEn[i] ?? ""));
      if (changed) { data.specialtiesEn = mapped.map((v, i) => v || s.specialtiesEn[i] || ""); bump("salon.specialtiesEn"); }
    }
    if (Object.keys(data).length && !dry) await db.salon.update({ where: { id: s.id }, data });
  }

  const staff = await db.staffMember.findMany({ select: { id: true, name: true, nameEn: true, title: true, titleEn: true } });
  for (const st of staff) {
    const data: Record<string, string> = {};
    if (missing(st.nameEn)) { const v = enPerson(st.name); if (v) { data.nameEn = v; bump("staff.nameEn"); } }
    if (missing(st.titleEn)) { const v = enTitle(st.title); if (v) { data.titleEn = v; bump("staff.titleEn"); } }
    if (Object.keys(data).length && !dry) await db.staffMember.update({ where: { id: st.id }, data });
  }

  const services = await db.service.findMany({ select: { id: true, name: true, nameEn: true, note: true, noteEn: true } });
  for (const sv of services) {
    const data: Record<string, string> = {};
    if (missing(sv.nameEn)) { const v = enService(sv.name); if (v) { data.nameEn = v; bump("service.nameEn"); } }
    if (missing(sv.noteEn) && sv.note) { const v = enNote(sv.note); if (v) { data.noteEn = v; bump("service.noteEn"); } }
    if (Object.keys(data).length && !dry) await db.service.update({ where: { id: sv.id }, data });
  }

  console.log(JSON.stringify({ dryRun: dry, salons: salons.length, staff: staff.length, services: services.length, updated: counts }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
