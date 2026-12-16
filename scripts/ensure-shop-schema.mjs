/**
 * The shop's own database objects, applied on every deploy.
 *
 * Prisma's schema carries them (OrderPaymentMethod, the two new Order columns and the
 * three new order states), but nothing in this pipeline runs `prisma db push` against
 * production: the schema is applied by hand. So the deploy applies the few statements a
 * running shop cannot start without, in the same place and the same way the booking guard
 * already does it — see scripts/ensure-constraints.mjs.
 *
 * Every statement is idempotent and each one is sent on its own, because Postgres refuses
 * `ALTER TYPE ... ADD VALUE` inside a multi-statement string. The script fails loudly when
 * the result is not what the app needs, so a broken deploy never reaches customers.
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("ensure-shop-schema: neither DIRECT_URL nor DATABASE_URL is set, so the shop columns were not applied");
  process.exit(1);
}

/** one statement at a time; an object that already exists is the normal case, not an error */
const STATEMENTS = [
  `CREATE TYPE "OrderPaymentMethod" AS ENUM ('COD', 'INSTAPAY')`,
  `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'AWAITING_PAYMENT'`,
  `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PAID'`,
  `ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'SHIPPED'`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentMethod" "OrderPaymentMethod" NOT NULL DEFAULT 'COD'`,
  `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3)`,
];

const ALREADY_THERE = new Set(["42710", "42P07", "42701"]); // duplicate object/table/column

const db = new PrismaClient({ datasourceUrl: url });
try {
  for (const sql of STATEMENTS) {
    try {
      await db.$executeRawUnsafe(sql);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      const message = error instanceof Error ? error.message : String(error);
      if (ALREADY_THERE.has(code) || /already exists/i.test(message)) continue;
      throw error;
    }
  }

  const labels = await db.$queryRawUnsafe(
    `SELECT e.enumlabel AS label FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = 'OrderStatus'`,
  );
  const have = new Set(labels.map((r) => r.label));
  for (const need of ["AWAITING_PAYMENT", "PAID", "SHIPPED"]) {
    if (!have.has(need)) throw new Error(`OrderStatus is still missing ${need}`);
  }

  const columns = await db.$queryRawUnsafe(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'Order' AND column_name IN ('paymentMethod', 'paidAt')`,
  );
  const cols = new Set(columns.map((r) => r.column_name));
  for (const need of ["paymentMethod", "paidAt"]) {
    if (!cols.has(need)) throw new Error(`Order is still missing the ${need} column`);
  }

  console.log("shop schema present: OrderPaymentMethod, AWAITING_PAYMENT/PAID/SHIPPED, Order.paymentMethod, Order.paidAt");
} catch (error) {
  console.error(`ensure-shop-schema failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
