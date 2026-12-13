/**
 * Idempotent, targeted patch: every salon gets its own fake phone number in the
 * 0100 000 8### block, so nothing on the demo reads as a real Egyptian mobile.
 * The value does not depend on the WhatsApp number and is unique per salon.
 * Only Salon.phone is written, only where the value differs, and a second run
 * changes nothing. No rows are created or deleted.
 *
 *   npx tsx prisma/patch-phone-numbers.ts --dry-run
 *   npx tsx prisma/patch-phone-numbers.ts
 */
import { PrismaClient } from "@prisma/client";

const dry = process.argv.includes("--dry-run");
const db = new PrismaClient();

/** 0100 000 8000, 0100 000 8001, ... in a stable order */
function fakeFor(index: number) {
  return `0100000${String(8000 + index).padStart(4, "0")}`;
}

async function main() {
  const salons = await db.salon.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, slug: true, phone: true },
  });
  const seen = new Set<string>();
  let changed = 0;
  let index = 0;
  for (const s of salons) {
    let next = fakeFor(index++);
    while (seen.has(next)) next = fakeFor(index++);
    seen.add(next);
    if (s.phone === next) continue;
    changed++;
    if (!dry) await db.salon.update({ where: { id: s.id }, data: { phone: next } });
  }
  console.log(JSON.stringify({ dryRun: dry, salons: salons.length, phonesUpdated: changed, sample: fakeFor(0) + ".." + fakeFor(salons.length - 1) }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
