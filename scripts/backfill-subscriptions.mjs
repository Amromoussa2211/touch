/**
 * Every approved salon gets a subscription row: active, on trial, or late.
 *
 * Approval creates the row (approveStylist, the admin's new-salon form, the admin's new
 * stylist form), but salons that arrived another way never got one: the imported directory
 * rows, and anything created by a script before the rule existed. Those salons take bookings
 * with nobody chasing them, and the platform's MRR cannot see them at all. This gives each
 * one the trial the platform already promises: 14 days from today, at the price for its own
 * type (499 for a salon or a spa, 0 for a freelance stylist, who pays no subscription).
 *
 * It only ever ADDS a missing row. A salon that already has one is not touched, so running
 * it twice is the same as running it once.
 *
 * Usage:
 *   node scripts/backfill-subscriptions.mjs           # dry run: what it would create
 *   node scripts/backfill-subscriptions.mjs --sql     # the SQL, for the Supabase SQL editor
 *   BACKFILL_CONFIRM=start-trials node scripts/backfill-subscriptions.mjs --apply
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
const apply = process.argv.includes("--apply");
const printSql = process.argv.includes("--sql");

/** the same numbers as src/lib/config.ts, read from the same variables */
const salonPrice = Number(process.env.SALON_SUB_PRICE ?? 49900);
const individualPrice = Number(process.env.INDIVIDUAL_SUB_PRICE ?? 0);
const TRIAL_DAYS = 14;

/** one statement, idempotent: a salon that already has a row is skipped by the NOT EXISTS */
const SQL = `INSERT INTO "SalonSubscription" (id, "salonId", plan, price, status, "startedAt", "renewsAt", method)
SELECT 'sub_trial_' || s.id, s.id,
       CASE WHEN s.type = 'INDIVIDUAL' THEN 'كوافيرة حرة' ELSE 'باقة النمو' END,
       CASE WHEN s.type = 'INDIVIDUAL' THEN ${individualPrice} ELSE ${salonPrice} END,
       'ACTIVE', now(), now() + interval '${TRIAL_DAYS} days', 'فودافون كاش'
FROM "Salon" s
WHERE s.status = 'APPROVED'
  AND NOT EXISTS (SELECT 1 FROM "SalonSubscription" x WHERE x."salonId" = s.id);`;

if (printSql) {
  console.log(SQL);
  process.exit(0);
}

if (!url) {
  console.error("backfill-subscriptions: neither DIRECT_URL nor DATABASE_URL is set");
  process.exit(1);
}

const db = new PrismaClient({ datasourceUrl: url });
try {
  const before = await db.salon.count({ where: { status: "APPROVED" } });
  const rows = await db.salonSubscription.count();
  const missing = await db.salon.findMany({
    where: { status: "APPROVED", subscription: { is: null } },
    select: { id: true, name: true, type: true, ownerId: true },
    orderBy: { name: "asc" },
  });
  const owned = missing.filter((s) => s.ownerId).length;

  console.log(`approved salons: ${before}`);
  console.log(`subscription rows now: ${rows}`);
  console.log(`approved salons with no row: ${missing.length} (${owned} with an owner, ${missing.length - owned} imported directory rows)`);
  const paying = missing.filter((s) => s.type !== "INDIVIDUAL").length;
  console.log(`would start a ${TRIAL_DAYS}-day trial on ${paying} at ${salonPrice / 100} EGP and ${missing.length - paying} at ${individualPrice / 100} EGP`);

  if (!apply) {
    console.log("\ndry run: nothing written. --sql prints the statement, --apply writes it.");
    if (missing.length) {
      for (const s of missing.slice(0, 10)) console.log(`  · ${s.name} (${s.type}${s.ownerId ? "" : ", no owner"})`);
      if (missing.length > 10) console.log(`  · … and ${missing.length - 10} more`);
    }
  } else {
    if (process.env.BACKFILL_CONFIRM !== "start-trials") {
      console.error("\nrefused: set BACKFILL_CONFIRM=start-trials to write");
      process.exit(1);
    }
    const result = await db.$executeRawUnsafe(SQL);
    const after = await db.salonSubscription.count();
    console.log(`\nwritten: ${result} rows, ${rows} -> ${after}`);
  }
} finally {
  await db.$disconnect();
}
