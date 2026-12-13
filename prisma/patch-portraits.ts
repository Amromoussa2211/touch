/**
 * Idempotent, targeted patch for a live demo database that must never be re-seeded.
 *
 * It only ever writes two columns, on rows it picks by primary key:
 *   - StaffMember.photo   -> a portrait from public/photos/team
 *   - Salon.avatarUrl     -> a portrait, for INDIVIDUAL (free stylist) salons only
 *
 * Nothing is deleted or created. Running it twice changes nothing the second time.
 * Portraits are assigned deterministically from the DB's own ordering, and no two
 * people in the same salon share a face.
 *
 *   npx tsx prisma/patch-portraits.ts --dry-run   # report what would change
 *   npx tsx prisma/patch-portraits.ts             # apply
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const dry = process.argv.includes("--dry-run");
const db = new PrismaClient();

function portraits(): string[] {
  return readdirSync(path.join(process.cwd(), "public/photos/team"))
    .filter((f) => /\.(jpg|jpeg|png)$/i.test(f) && !/^CREDITS/i.test(f))
    .sort()
    .map((f) => `/photos/team/${f}`);
}

async function main() {
  const faces = portraits();
  if (!faces.length) throw new Error("no portraits found in public/photos/team");

  const salons = await db.salon.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, type: true, avatarUrl: true } });
  const staff = await db.staffMember.findMany({
    orderBy: [{ salonId: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, salonId: true, photo: true },
  });

  const perSalon = new Map<string, Set<string>>();
  let staffChanged = 0;
  let n = 0;
  for (const st of staff) {
    const used = perSalon.get(st.salonId) ?? new Set<string>();
    perSalon.set(st.salonId, used);
    const pick = faces.find((f) => !used.has(f)) ?? faces[n % faces.length];
    used.add(pick);
    if (st.photo !== pick) {
      staffChanged++;
      if (!dry) await db.staffMember.update({ where: { id: st.id }, data: { photo: pick } });
    }
    n++;
  }

  let avatarsChanged = 0;
  let m = 0;
  for (const s of salons) {
    if (s.type !== "INDIVIDUAL") continue;
    const used = perSalon.get(s.id) ?? new Set<string>();
    let pick: string | null = null;
    for (let step = 0; step < faces.length; step++) {
      const cand = faces[(m + step) % faces.length];
      if (!used.has(cand)) { pick = cand; break; }
    }
    if (pick) used.add(pick);
    if (pick && s.avatarUrl !== pick) {
      avatarsChanged++;
      if (!dry) await db.salon.update({ where: { id: s.id }, data: { avatarUrl: pick } });
    }
    m++;
  }

  console.log(JSON.stringify({
    dryRun: dry, portraits: faces.length, staffRows: staff.length, staffPhotosUpdated: staffChanged,
    individualSalons: m, avatarsUpdated: avatarsChanged,
  }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
