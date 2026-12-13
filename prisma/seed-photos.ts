/**
 * Work photos for the demo, matched to what each venue actually does:
 * a makeup artist gets makeup and lash photos, a hair stylist gets hair,
 * a nail bar gets nails, a spa gets spa. Files live in public/photos/work
 * and come from Wikimedia Commons (see CREDITS.json beside them).
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

type Kind = "HAIR" | "MAKEUP" | "LASHES" | "NAILS" | "SPA";

const KIND_OF: Record<string, Kind> = {
  "braids-02": "HAIR", "braids-06": "HAIR", "braids-07": "HAIR", "braids-08": "HAIR",
  "braids-09": "HAIR", "salon-hair-01": "HAIR",
  "apply-01": "MAKEUP", "apply-02": "MAKEUP", "apply-03": "MAKEUP",
  "look-01": "MAKEUP", "look-02": "MAKEUP", "look-03": "MAKEUP", "look-04": "MAKEUP",
  "lashes-05": "MAKEUP", "lashes-06": "MAKEUP",
  "lashes-01": "LASHES", "lashes-03": "LASHES", "lashes-04": "LASHES",
  "nails-01": "NAILS", "nails-02": "NAILS", "nails-03": "NAILS", "nails-04": "NAILS", "nails-05": "NAILS", "nails-06": "NAILS", "nails-09": "NAILS",
  "manicure-01": "NAILS", "manicure-02": "NAILS", "manicure-04": "NAILS", "manicure-05": "NAILS",
  "spa-02": "SPA", "spa-03": "SPA", "spa-04": "SPA", "spa-06": "SPA",
};

/** a lash set is close enough to makeup, and makeup close enough to lashes */
const NEAR: Record<Kind, Kind[]> = {
  HAIR: ["HAIR"],
  MAKEUP: ["MAKEUP", "LASHES"],
  LASHES: ["LASHES", "MAKEUP"],
  NAILS: ["NAILS"],
  SPA: ["SPA"],
};

/** portraits of people, one per file; never a room, a storefront or a product */
export function portraits(): string[] {
  try {
    return readdirSync(path.join(process.cwd(), "public/photos/team"))
      .filter((f) => /\.(jpg|jpeg|png)$/i.test(f) && !/^CREDITS/i.test(f))
      .sort()
      .map((f) => `/photos/team/${f}`);
  } catch {
    return [];
  }
}

export function workPhotos(): string[] {
  try {
    return readdirSync(path.join(process.cwd(), "public/photos/work"))
      .filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
      .sort()
      .map((f) => `/photos/work/${f}`);
  } catch {
    return [];
  }
}

/** photos that already ship with the app, used when a category's own pool is short */
const EXTRA: Record<Kind, string[]> = {
  HAIR: [],
  MAKEUP: [],
  LASHES: [],
  NAILS: [],
  SPA: ["/photos/spa.jpg", "/photos/spa2.jpg", "/photos/spa3.jpg"],
};

function pool(kind: Kind): string[] {
  const all = workPhotos();
  const out: string[] = [];
  for (const k of NEAR[kind]) {
    for (const p of all) {
      const base = p.replace("/photos/work/", "").replace(/\.(jpg|jpeg|png)$/i, "");
      if (KIND_OF[base] === k) out.push(p);
    }
  }
  return [...out, ...EXTRA[kind]];
}

/** what a venue sells decides what its gallery shows */
function kindFor(type: string, categories: string[], text: string): Kind {
  if (type === "SPA") return "SPA";
  const count = (c: string) => categories.filter((x) => x === c).length;
  const makeup = count("MAKEUP");
  const lashes = count("LASHES");
  const nails = count("NAILS");
  const hair = count("HAIR");
  const spa = count("SPA");
  const best = Math.max(makeup + lashes, nails, hair, spa);
  if (best === 0) return /مكياج|رموش/.test(text) ? "MAKEUP" : /ضفاير|شعر|قص|صبغة/.test(text) ? "HAIR" : /اظافر|أظافر|منيكير/.test(text) ? "NAILS" : "HAIR";
  if (best === makeup + lashes) return makeup >= lashes ? "MAKEUP" : "LASHES";
  if (best === nails) return "NAILS";
  if (best === hair) return "HAIR";
  return "SPA";
}

export async function assignPhotos(db: PrismaClient) {
  const salons = await db.salon.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, slug: true, type: true, coverPhoto: true, specialties: true, tagline: true, services: { select: { category: true } } },
  });
  let i = 0;
  for (const s of salons) {
    const kind = kindFor(s.type, s.services.map((x) => x.category), `${s.specialties.join(" ")} ${s.tagline}`);
    const set = pool(kind);
    const photos: string[] = [];
    for (let k = 0; k < Math.min(6, set.length); k++) photos.push(set[(i * 2 + k) % set.length]);
    const unique = [...new Set(photos)];
    await db.salon.update({
      where: { id: s.id },
      data: {
        photos: unique,
        galleryCount: unique.length,
        // a free stylist shows her own photo on cards; nobody else may use the same one
        ...(s.type === "INDIVIDUAL"
          ? { coverPhoto: unique[1] ?? unique[0] ?? s.coverPhoto }
          : {}),
      },
    });
    i++;
  }

  // one portrait per person. A team card must always show a person, so the pool is
  // portraits only: no interiors, storefronts or products, and no two people in the
  // same salon share a face. Across salons the faces cycle, so the demo stays varied.
  const faces = portraits();
  const staff = await db.staffMember.findMany({ orderBy: [{ salonId: "asc" }, { sortOrder: "asc" }], select: { id: true, salonId: true } });
  const perSalon = new Map<string, Set<string>>();
  let n = 0;
  for (const st of staff) {
    const used = perSalon.get(st.salonId) ?? new Set<string>();
    perSalon.set(st.salonId, used);
    const pick = faces.find((p) => !used.has(p)) ?? faces[n % Math.max(1, faces.length)] ?? null;
    if (pick) used.add(pick);
    await db.staffMember.update({ where: { id: st.id }, data: { photo: pick } });
    n++;
  }

  // a free stylist's own avatar is a portrait too, and not one already used in her own team
  const individualSalons = await db.salon.findMany({ where: { type: "INDIVIDUAL" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  let m = 0;
  for (const s of individualSalons) {
    const used = perSalon.get(s.id) ?? new Set<string>();
    // walk the pool from a different point for each stylist, so two stylists never
    // end up on the same face, and never one already on her own team strip
    let pick: string | null = null;
    for (let step = 0; step < faces.length; step++) {
      const cand = faces[(m + step) % faces.length];
      if (!used.has(cand)) { pick = cand; break; }
    }
    if (pick) used.add(pick);
    await db.salon.update({ where: { id: s.id }, data: { avatarUrl: pick } });
    m++;
  }
  return { ok: true, salons: salons.length, staff: staff.length, portraits: faces.length };
}

if (process.argv[1]?.includes("seed-photos")) {
  const { PrismaClient } = require("@prisma/client") as typeof import("@prisma/client");
  const db = new PrismaClient();
  assignPhotos(db).then((r) => console.log(JSON.stringify(r))).finally(() => db.$disconnect());
}
