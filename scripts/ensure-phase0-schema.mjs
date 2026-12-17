/**
 * Phase zero schema, idempotent, run at build time before `next build`.
 *
 * Nothing in this pipeline runs `prisma db push`, so a column that the new code
 * needs must be created here or the deploy lands against an older table.
 *
 *   Notification.claimedAt / claimToken  the dispatcher claims a row before it
 *                                        sends it, so two clocks firing at the
 *                                        same moment cannot double-send
 *   RateLimit                            the fixed-window counters behind the
 *                                        sign-in and booking limits
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "claimedAt" timestamp(3)`,
  `ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "claimToken" text`,
  `CREATE TABLE IF NOT EXISTS "RateLimit" (
     "key" text PRIMARY KEY,
     "count" integer NOT NULL DEFAULT 0,
     "windowStart" timestamp(3) NOT NULL DEFAULT now()
   )`,
];

async function main() {
  for (const sql of statements) {
    await db.$executeRawUnsafe(sql);
    console.log("[phase0] ok:", sql.split("\n")[0].slice(0, 90));
  }
}

main()
  .catch((e) => {
    console.error("[phase0] failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
