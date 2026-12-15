/**
 * The booking guard is a database index, not a code path: two customers booking the same
 * stylist at the same instant have to be stopped by Postgres, because a read-then-write check
 * in the app loses that race. This script applies the partial unique index from
 * prisma/sql/booking_slot_unique.sql and fails loudly if it is not there afterwards.
 *
 * It runs on every deploy (see the `vercel-build` script in package.json), so a database
 * created with `prisma db push` — which does not know about an index the schema cannot
 * express — still ends up guarded. Locally, `npm run db:constraints` runs it too.
 *
 * DDL over a transaction pooler is the one thing pgbouncer does not like, so DIRECT_URL
 * wins when the environment sets it.
 */
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

const INDEX = "booking_staff_slot_unique";
const sqlPath = new URL("../prisma/sql/booking_slot_unique.sql", import.meta.url);
const url = process.env.DIRECT_URL || process.env.DATABASE_URL;

if (!url) {
  console.error("ensure-constraints: neither DIRECT_URL nor DATABASE_URL is set, so the booking index was not applied");
  process.exit(1);
}

const source = await readFile(sqlPath, "utf8");
const statements = source
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);

const db = new PrismaClient({ datasourceUrl: url });
try {
  for (const statement of statements) await db.$executeRawUnsafe(statement);

  const rows = await db.$queryRawUnsafe(
    `SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'Booking' AND indexname = '${INDEX}'`,
  );
  if (rows.length === 0) throw new Error(`the index ${INDEX} is still missing after applying it`);

  // it has to be unique and partial, or it does not stop a double booking
  const [def] = await db.$queryRawUnsafe(
    `SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'Booking' AND indexname = '${INDEX}'`,
  );
  if (!/UNIQUE/i.test(def.indexdef) || !/WHERE/i.test(def.indexdef)) {
    throw new Error(`${INDEX} exists but is not a partial unique index: ${def.indexdef}`);
  }
  console.log(`booking guard present: ${INDEX}`);
  console.log(def.indexdef);
} catch (error) {
  console.error(`ensure-constraints failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
