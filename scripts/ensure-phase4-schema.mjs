/**
 * Phase four schema, idempotent, run at build time before `next build`.
 *
 *   User.deletedAt        a soft delete: the row stays, the account cannot sign in
 *   Consent               which terms/privacy version an account accepted, and when
 *   PhoneChangeRequest    a change of login number, approved by the platform by hand
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedAt" timestamp(3)`,
  `CREATE TABLE IF NOT EXISTS "Consent" (
     "id" text PRIMARY KEY,
     "userId" text NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
     "kind" text NOT NULL,
     "version" text NOT NULL,
     "acceptedAt" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Consent_userId_kind_version_key" ON "Consent" ("userId", "kind", "version")`,
  `CREATE INDEX IF NOT EXISTS "Consent_userId_idx" ON "Consent" ("userId")`,
  `CREATE TABLE IF NOT EXISTS "PhoneChangeRequest" (
     "id" text PRIMARY KEY,
     "userId" text NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
     "currentPhone" text NOT NULL,
     "newPhone" text NOT NULL,
     "status" text NOT NULL DEFAULT 'PENDING',
     "note" text,
     "createdAt" timestamp(3) NOT NULL DEFAULT now(),
     "decidedAt" timestamp(3),
     "decidedBy" text
   )`,
  `CREATE INDEX IF NOT EXISTS "PhoneChangeRequest_status_createdAt_idx" ON "PhoneChangeRequest" ("status", "createdAt")`,
];

for (const sql of statements) {
  try {
    await db.$executeRawUnsafe(sql);
  } catch (e) {
    console.error("[ensure-phase4] failed:", sql.slice(0, 90), "→", e instanceof Error ? e.message : e);
    throw e;
  }
}
await db.$disconnect();
console.log("[ensure-phase4] schema ready");
