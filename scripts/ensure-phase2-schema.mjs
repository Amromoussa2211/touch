/**
 * Phase two schema, idempotent, run at build time before `next build`.
 *
 *   OrderStatus        + EXPIRED — an InstaPay order nobody paid inside the limit
 *   Salon              orderPayTtlMin, shopCommissionPct, lowStockAt (per-salon settings)
 *   Order              paymentDueAt, cancelledAt/By/Reason, commissionTotal
 *   OrderItem          salonId — which seller the line belongs to
 *   OrderSeller        one row per seller per order: acceptance, shipping, cash, money
 *   OrderEvent         the order timeline, read by the customer, the seller and the admin
 *
 * Every statement is safe to run again on a database that already has it.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const statements = [
  // Postgres will not add an enum value inside a transaction; each statement runs alone
  `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'EXPIRED'`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "orderPayTtlMin" integer NOT NULL DEFAULT 1440`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "shopCommissionPct" integer NOT NULL DEFAULT 0`,
  `ALTER TABLE "Salon" ADD COLUMN IF NOT EXISTS "lowStockAt" integer NOT NULL DEFAULT 3`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentDueAt" timestamp(3)`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cancelledAt" timestamp(3)`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cancelReason" text`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cancelledBy" text`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "commissionTotal" integer NOT NULL DEFAULT 0`,
  `ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "salonId" text`,
  `CREATE INDEX IF NOT EXISTS "OrderItem_salonId_idx" ON "OrderItem" ("salonId")`,
  `CREATE TABLE IF NOT EXISTS "OrderSeller" (
     "id" text PRIMARY KEY,
     "orderId" text NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
     "salonId" text NOT NULL REFERENCES "Salon"("id") ON DELETE CASCADE,
     "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
     "acceptedAt" timestamp(3),
     "declinedAt" timestamp(3),
     "shippedAt" timestamp(3),
     "deliveredAt" timestamp(3),
     "cancelledAt" timestamp(3),
     "cancelReason" text,
     "codCollectedAt" timestamp(3),
     "subtotal" integer NOT NULL DEFAULT 0,
     "commission" integer NOT NULL DEFAULT 0,
     "createdAt" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "OrderSeller_orderId_salonId_key" ON "OrderSeller" ("orderId", "salonId")`,
  `CREATE INDEX IF NOT EXISTS "OrderSeller_salonId_createdAt_idx" ON "OrderSeller" ("salonId", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "OrderEvent" (
     "id" text PRIMARY KEY,
     "orderId" text NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
     "kind" text NOT NULL,
     "actor" text NOT NULL,
     "actorId" text,
     "salonId" text,
     "note" text,
     "at" timestamp(3) NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS "OrderEvent_orderId_at_idx" ON "OrderEvent" ("orderId", "at")`,
  // orders placed before this deploy: their lines get the seller the order already carried,
  // and each one gets the seller row the new screens read
  `UPDATE "OrderItem" i SET "salonId" = o."salonId" FROM "Order" o WHERE i."orderId" = o."id" AND i."salonId" IS NULL AND o."salonId" IS NOT NULL`,
  `INSERT INTO "OrderSeller" ("id", "orderId", "salonId", "status", "subtotal", "createdAt")
     SELECT 'os_' || o."id", o."id", o."salonId", o."status", o."subtotal", o."createdAt"
     FROM "Order" o
     WHERE o."salonId" IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM "OrderSeller" s WHERE s."orderId" = o."id" AND s."salonId" = o."salonId")`,
  `INSERT INTO "OrderEvent" ("id", "orderId", "kind", "actor", "at")
     SELECT 'oe_' || o."id", o."id", 'ORDER_PLACED', 'CUSTOMER', o."createdAt"
     FROM "Order" o
     WHERE NOT EXISTS (SELECT 1 FROM "OrderEvent" e WHERE e."orderId" = o."id")`,
];

for (const sql of statements) {
  try {
    await db.$executeRawUnsafe(sql);
  } catch (e) {
    console.error("[ensure-phase2] failed:", sql.slice(0, 90), "→", e instanceof Error ? e.message : e);
    throw e;
  }
}
await db.$disconnect();
console.log("[ensure-phase2] schema ready");
