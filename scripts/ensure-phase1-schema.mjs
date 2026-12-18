/**
 * Phase one schema, idempotent, run at build time before `next build`.
 *
 *   SalonHours    the salon's week, one row per weekday, minutes from midnight
 *   SalonTimeOff  a day off / holiday / week away
 *   Booking       cancelReason, cancelledBy, cancelledAt, cancelledLate — who ended
 *                 it, why, and whether it was inside 24 hours of the appointment
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `CREATE TABLE IF NOT EXISTS "SalonHours" (
     "id" text PRIMARY KEY,
     "salonId" text NOT NULL REFERENCES "Salon"("id") ON DELETE CASCADE,
     "weekday" integer NOT NULL,
     "openMin" integer NOT NULL DEFAULT 600,
     "closeMin" integer NOT NULL DEFAULT 1320,
     "closed" boolean NOT NULL DEFAULT false
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "SalonHours_salonId_weekday_key" ON "SalonHours" ("salonId", "weekday")`,
  `CREATE TABLE IF NOT EXISTS "SalonTimeOff" (
     "id" text PRIMARY KEY,
     "salonId" text NOT NULL REFERENCES "Salon"("id") ON DELETE CASCADE,
     "startsAt" timestamp(3) NOT NULL,
     "endsAt" timestamp(3) NOT NULL,
     "reason" text,
     "createdAt" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS "SalonTimeOff_salonId_startsAt_idx" ON "SalonTimeOff" ("salonId", "startsAt")`,
  `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "cancelReason" text`,
  `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "cancelledBy" text`,
  `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "cancelledAt" timestamp(3)`,
  `ALTER TABLE "Booking" ADD COLUMN IF NOT EXISTS "cancelledLate" boolean NOT NULL DEFAULT false`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "pendingTtlMin" integer NOT NULL DEFAULT 720`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "pendingCloseBeforeMin" integer NOT NULL DEFAULT 120`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "rescheduleWindowMin" integer NOT NULL DEFAULT 120`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "cancelLateMin" integer NOT NULL DEFAULT 1440`,
];

async function main() {
  for (const sql of statements) {
    await db.$executeRawUnsafe(sql);
    console.log("[phase1] ok:", sql.split("\n")[0].slice(0, 80));
  }
}

main()
  .catch((e) => {
    console.error("[phase1] failed:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
