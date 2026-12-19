/**
 * Phase eight schema, idempotent, run at build time before `next build`.
 *
 *   PhotoReview    a photo waiting for approval, or a decision already taken on one
 *   indexes        status (the queue), image (the public hide), salonId (the owner's own)
 *
 * A photo an owner uploads is written on her record as before, and one row here is what
 * keeps it off every public screen until an admin approves it. Nothing is rewritten:
 * existing photos have no row, so they stay published exactly as they are today.
 *
 * `CREATE TABLE IF NOT EXISTS` plus `CREATE INDEX IF NOT EXISTS` makes this safe to run on
 * every deploy, including against a database that already has the table.
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("ensure-phase8-schema: neither DIRECT_URL nor DATABASE_URL is set, so the photo review queue was not applied");
  process.exit(1);
}

const db = new PrismaClient({ datasourceUrl: url });

const statements = [
  `CREATE TABLE IF NOT EXISTS "PhotoReview" (
     "id"          text NOT NULL,
     "targetType"  text NOT NULL,
     "targetId"    text NOT NULL,
     "salonId"     text,
     "image"       text NOT NULL,
     "status"      text NOT NULL DEFAULT 'PENDING',
     "reason"      text,
     "submittedBy" text,
     "submittedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     "reviewedAt"  timestamp(3),
     "reviewedBy"  text,
     CONSTRAINT "PhotoReview_pkey" PRIMARY KEY ("id")
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "PhotoReview_targetType_targetId_image_key" ON "PhotoReview" ("targetType", "targetId", "image")`,
  `CREATE INDEX IF NOT EXISTS "PhotoReview_status_idx" ON "PhotoReview" ("status")`,
  `CREATE INDEX IF NOT EXISTS "PhotoReview_image_idx" ON "PhotoReview" ("image")`,
  `CREATE INDEX IF NOT EXISTS "PhotoReview_salonId_idx" ON "PhotoReview" ("salonId")`,
];

try {
  for (const sql of statements) {
    await db.$executeRawUnsafe(sql);
  }

  const [table] = await db.$queryRawUnsafe(
    `SELECT table_name FROM information_schema.tables WHERE table_name = 'PhotoReview'`,
  );
  if (!table) throw new Error("PhotoReview was not created");
  const indexes = await db.$queryRawUnsafe(
    `SELECT indexname FROM pg_indexes WHERE tablename = 'PhotoReview'`,
  );
  const names = new Set(indexes.map((r) => r.indexname));
  for (const want of ["PhotoReview_status_idx", "PhotoReview_image_idx", "PhotoReview_salonId_idx"]) {
    if (!names.has(want)) throw new Error(`${want} was not created`);
  }

  console.log("phase eight schema present: PhotoReview queue and its indexes");
} catch (error) {
  console.error(`ensure-phase8-schema failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
