/**
 * Phase six schema, idempotent, run at build time before `next build`.
 *
 *   BookingStatus.UNRESOLVED   the neutral end of a confirmed appointment whose time
 *                              passed with nobody saying whether the client came
 *
 * The column is a Postgres enum on the databases `prisma db push` created, so a new
 * value has to be added to the type itself. On a database where the column is plain
 * text the block does nothing and the value is written as text, which is the same row.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `DO $$
   BEGIN
     IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'BookingStatus') THEN
       ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'UNRESOLVED';
     END IF;
   END $$`,
];

for (const sql of statements) {
  try {
    await db.$executeRawUnsafe(sql);
  } catch (e) {
    console.error("[ensure-phase6] failed:", sql.slice(0, 90), "→", e instanceof Error ? e.message : e);
    throw e;
  }
}
await db.$disconnect();
console.log("[ensure-phase6] schema ready");
