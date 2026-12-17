/**
 * Phase five schema, idempotent, run at build time before `next build`.
 *
 *   Review       status, hiddenReason, moderatedAt/By — a hidden review keeps its row
 *   MediaFlag    an image the platform hid, and why
 *   AuditLog     every action that changes money, visibility or an account
 *   AppError     an error the app caught, for the admin to see
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "status" text NOT NULL DEFAULT 'VISIBLE'`,
  `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "hiddenReason" text`,
  `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "moderatedAt" timestamp(3)`,
  `ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "moderatedBy" text`,
  `CREATE TABLE IF NOT EXISTS "MediaFlag" (
     "id" text PRIMARY KEY,
     "targetType" text NOT NULL,
     "targetId" text NOT NULL,
     "image" text NOT NULL,
     "reason" text NOT NULL,
     "flaggedBy" text,
     "flaggedAt" timestamp(3) NOT NULL DEFAULT now(),
     "clearedAt" timestamp(3),
     "clearedBy" text
   )`,
  `CREATE INDEX IF NOT EXISTS "MediaFlag_targetType_targetId_idx" ON "MediaFlag" ("targetType", "targetId")`,
  `CREATE INDEX IF NOT EXISTS "MediaFlag_clearedAt_idx" ON "MediaFlag" ("clearedAt")`,
  `CREATE TABLE IF NOT EXISTS "AuditLog" (
     "id" text PRIMARY KEY,
     "actorId" text,
     "actorName" text,
     "actorRole" text,
     "action" text NOT NULL,
     "targetType" text,
     "targetId" text,
     "detail" text,
     "at" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS "AuditLog_at_idx" ON "AuditLog" ("at")`,
  `CREATE INDEX IF NOT EXISTS "AuditLog_action_at_idx" ON "AuditLog" ("action", "at")`,
  `CREATE TABLE IF NOT EXISTS "AppError" (
     "id" text PRIMARY KEY,
     "message" text NOT NULL,
     "digest" text,
     "path" text,
     "userId" text,
     "role" text,
     "userAgent" text,
     "at" timestamp(3) NOT NULL DEFAULT now(),
     "seenAt" timestamp(3)
   )`,
  `CREATE INDEX IF NOT EXISTS "AppError_at_idx" ON "AppError" ("at")`,
];

for (const sql of statements) {
  try {
    await db.$executeRawUnsafe(sql);
  } catch (e) {
    console.error("[ensure-phase5] failed:", sql.slice(0, 90), "→", e instanceof Error ? e.message : e);
    throw e;
  }
}
await db.$disconnect();
console.log("[ensure-phase5] schema ready");
