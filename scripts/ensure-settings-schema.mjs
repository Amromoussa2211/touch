/**
 * The money settings table, idempotent, run at build time before `next build`.
 *
 *   Setting   one row per money number that was changed from its default
 *
 * The defaults live in src/lib/money-settings.ts; this table only holds what an admin
 * changed, so an empty table means "the platform is running on the defaults". Every write
 * goes through the settings action, which also writes the audit log row that says who
 * changed it and when.
 *
 * `CREATE TABLE IF NOT EXISTS` makes this safe to run on every deploy, including against
 * a database that already has the table.
 */
import { PrismaClient } from "@prisma/client";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("ensure-settings-schema: neither DIRECT_URL nor DATABASE_URL is set, so the money settings table was not applied");
  process.exit(1);
}

const db = new PrismaClient({ datasourceUrl: url });

const statements = [
  `CREATE TABLE IF NOT EXISTS "Setting" (
     "key"           text NOT NULL,
     "value"         text NOT NULL,
     "updatedAt"     timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     "updatedById"   text,
     "updatedByName" text,
     CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
   )`,
];

async function main() {
  for (const sql of statements) await db.$executeRawUnsafe(sql);
  console.log("ensure-settings-schema: Setting is in place");
}

main()
  .catch((e) => {
    console.error("ensure-settings-schema:", e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
