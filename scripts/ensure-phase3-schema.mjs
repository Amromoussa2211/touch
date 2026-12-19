/**
 * Phase three schema, idempotent, run at build time before `next build`.
 *
 *   LedgerKind      + SHOP_SALE, SHOP_COMMISSION, SHOP_DELIVERY, COD_COLLECTED, TRANSFER
 *   LedgerEntry     salonId becomes nullable (a platform-only line, such as a delivery
 *                   fee, belongs to no salon), and gains orderId / transferId
 *   SalonTransfer   a transfer the platform made to a salon, recorded by hand
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  `ALTER TYPE "LedgerKind" ADD VALUE IF NOT EXISTS 'SHOP_SALE'`,
  `ALTER TYPE "LedgerKind" ADD VALUE IF NOT EXISTS 'SHOP_COMMISSION'`,
  `ALTER TYPE "LedgerKind" ADD VALUE IF NOT EXISTS 'SHOP_DELIVERY'`,
  `ALTER TYPE "LedgerKind" ADD VALUE IF NOT EXISTS 'COD_COLLECTED'`,
  `ALTER TYPE "LedgerKind" ADD VALUE IF NOT EXISTS 'TRANSFER'`,
  `ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "orderId" text`,
  `ALTER TABLE "LedgerEntry" ADD COLUMN IF NOT EXISTS "transferId" text`,
  `ALTER TABLE "LedgerEntry" ALTER COLUMN "salonId" DROP NOT NULL`,
  `CREATE INDEX IF NOT EXISTS "LedgerEntry_orderId_idx" ON "LedgerEntry" ("orderId")`,
  `CREATE TABLE IF NOT EXISTS "SalonTransfer" (
     "id" text PRIMARY KEY,
     "salonId" text NOT NULL REFERENCES "Salon"("id") ON DELETE CASCADE,
     "period" text NOT NULL,
     "amount" integer NOT NULL,
     "method" text NOT NULL DEFAULT 'فودافون كاش',
     "reference" text,
     "note" text,
     "recordedBy" text,
     "recordedAt" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS "SalonTransfer_salonId_period_idx" ON "SalonTransfer" ("salonId", "period")`,
  `CREATE INDEX IF NOT EXISTS "SalonTransfer_recordedAt_idx" ON "SalonTransfer" ("recordedAt")`,
  // orders placed before the ledger existed still have to sit in it: one line per
  // seller for the sale, one for the platform's cut, one for the delivery fee.
  // The NOT EXISTS guards keep this a one-time backfill, safe to run on every build.
  //
  // A part with no salon is Touch's own, and it is skipped here on purpose. Its sale line
  // is written when the order is placed, and this backfill could not see it anyway:
  // `l."salonId" = s."salonId"` is never true when both are null, so the guard would pass
  // and the id below, 'le_sale_' || orderId || '_' || salonId, would come out null.
  `INSERT INTO "LedgerEntry" ("id", "salonId", "kind", "amount", "orderId", "description", "occurredAt")
     SELECT 'le_sale_' || s."orderId" || '_' || s."salonId", s."salonId", 'SHOP_SALE', s."subtotal", s."orderId",
            'مبيعات متجر · طلب ' || o."number", o."createdAt"
     FROM "OrderSeller" s JOIN "Order" o ON o."id" = s."orderId"
     WHERE s."status" NOT IN ('CANCELLED','EXPIRED') AND s."subtotal" > 0
       AND s."salonId" IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM "LedgerEntry" l WHERE l."orderId" = s."orderId" AND l."salonId" = s."salonId" AND l."kind" = 'SHOP_SALE')`,
  `INSERT INTO "LedgerEntry" ("id", "salonId", "kind", "amount", "orderId", "description", "occurredAt")
     SELECT 'le_shopcom_' || s."orderId" || '_' || s."salonId", s."salonId", 'SHOP_COMMISSION', s."commission", s."orderId",
            'عمولة متجر · طلب ' || o."number", o."createdAt"
     FROM "OrderSeller" s JOIN "Order" o ON o."id" = s."orderId"
     WHERE s."status" NOT IN ('CANCELLED','EXPIRED') AND s."commission" > 0
       AND s."salonId" IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM "LedgerEntry" l WHERE l."orderId" = s."orderId" AND l."kind" = 'SHOP_COMMISSION')`,
  `INSERT INTO "LedgerEntry" ("id", "salonId", "kind", "amount", "orderId", "description", "occurredAt")
     SELECT 'le_del_' || o."id", NULL, 'SHOP_DELIVERY', o."deliveryFee", o."id",
            'توصيل · طلب ' || o."number", o."createdAt"
     FROM "Order" o
     WHERE o."deliveryFee" > 0 AND o."status" NOT IN ('CANCELLED','EXPIRED')
       AND NOT EXISTS (SELECT 1 FROM "LedgerEntry" l WHERE l."orderId" = o."id" AND l."kind" = 'SHOP_DELIVERY')`,
];

for (const sql of statements) {
  try {
    await db.$executeRawUnsafe(sql);
  } catch (e) {
    console.error("[ensure-phase3] failed:", sql.slice(0, 90), "→", e instanceof Error ? e.message : e);
    throw e;
  }
}
await db.$disconnect();
console.log("[ensure-phase3] schema ready");
