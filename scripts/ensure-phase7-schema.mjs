/**
 * Phase seven schema, idempotent, run at build time before `next build`.
 *
 *   OrderSeller.salonId        nullable  — a part whose seller is Touch itself
 *   OrderSeller_platform_part_key         — at most one such part per order
 *
 * A shop order is one order with one part per seller. A Touch product has no salon, so
 * before this its order had no part at all: nothing could accept it, and its money was
 * read from parts, so it never reached the platform's own figures. The platform is now a
 * seller like any other, and the column that names the seller has to allow "nobody but
 * Touch". The partial unique index is what stops a second click, or a second request,
 * from creating a second platform part on the same order.
 *
 * Nothing is rewritten here: existing rows keep their salon, and the column only stops
 * being required. Postgres has no `ALTER TABLE ... IF` for a column's nullability, so the
 * statement is guarded by a catalog read and is safe to run on every deploy.
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("ensure-phase7-schema: neither DIRECT_URL nor DATABASE_URL is set, so the platform seller column was not applied");
  process.exit(1);
}

const db = new PrismaClient({ datasourceUrl: url });

const statements = [
  // one part per order may belong to Touch itself
  `CREATE UNIQUE INDEX IF NOT EXISTS "OrderSeller_platform_part_key" ON "OrderSeller" ("orderId") WHERE "salonId" IS NULL`,
];

try {
  const [column] = await db.$queryRawUnsafe(
    `SELECT is_nullable FROM information_schema.columns WHERE table_name = 'OrderSeller' AND column_name = 'salonId'`,
  );
  if (!column) throw new Error("OrderSeller.salonId is missing entirely");
  if (column.is_nullable !== "YES") {
    await db.$executeRawUnsafe(`ALTER TABLE "OrderSeller" ALTER COLUMN "salonId" DROP NOT NULL`);
  }

  for (const sql of statements) {
    await db.$executeRawUnsafe(sql);
  }

  const [after] = await db.$queryRawUnsafe(
    `SELECT is_nullable FROM information_schema.columns WHERE table_name = 'OrderSeller' AND column_name = 'salonId'`,
  );
  if (after?.is_nullable !== "YES") throw new Error("OrderSeller.salonId is still NOT NULL");
  const [index] = await db.$queryRawUnsafe(`SELECT indexname FROM pg_indexes WHERE indexname = 'OrderSeller_platform_part_key'`);
  if (!index) throw new Error("OrderSeller_platform_part_key was not created");

  console.log("phase seven schema present: OrderSeller.salonId nullable, one platform part per order");
} catch (error) {
  console.error(`ensure-phase7-schema failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
