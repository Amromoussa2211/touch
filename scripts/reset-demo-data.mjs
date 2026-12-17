/**
 * The demo data, out — in one transaction, with a before/after count report.
 *
 * What it clears: every record a person created while the platform was being shown —
 * bookings, payments, the ledger, invoices, orders with their items/sellers/events,
 * transfers, notifications, reminders, loyalty, notes, favourites, carts, OTP codes,
 * the demo customers themselves, the demo time off, and the subscription rows (so a
 * fresh subscribe cycle starts from nothing).
 *
 * What it keeps, exactly as it is: salons, services, staff, opening hours, offers,
 * settings, the admin account and the salon owners' logins.
 *
 * Two numbers are reset rather than deleted, because they are counters that the demo
 * moved: Salon.rating/reviewCount go to 0, and every product's stock goes back to
 * STOCK_AFTER_RESET (20). Nothing else is touched.
 *
 * Usage:
 *   node scripts/reset-demo-data.mjs             # dry run: report only, changes nothing
 *   node scripts/reset-demo-data.mjs --sql       # print the SQL, for the Supabase editor
 *   RESET_CONFIRM=wipe-demo-data node scripts/reset-demo-data.mjs --apply
 */
import { PrismaClient } from "@prisma/client";

const STOCK_AFTER_RESET = 20;
const apply = process.argv.includes("--apply");
const printSql = process.argv.includes("--sql");

/** every table that holds something a person created while the demo ran */
const WIPE = [
  "ledgerEntry",
  "orderEvent",
  "orderItem",
  "orderSeller",
  "order",
  "salonTransfer",
  "payment",
  "reminder",
  "review",
  "mediaFlag",
  "auditLog",
  "appError",
  "loyaltyRedemption",
  "loyaltyCard",
  "customerNote",
  "favorite",
  "cartItem",
  "cart",
  "invoice",
  "notification",
  "otpCode",
  "rateLimit",
  "phoneChangeRequest",
  "consent",
];

/** kept: the page, its services, its team, its settings, and the accounts that own it */
const KEEP = ["salon", "service", "staffMember", "salonHours", "offer", "salonSubscription"];

const SQL = [
  `-- the demo data, out (including the phase-five moderation, audit and error rows). Run in the Supabase SQL editor inside one transaction.`,
  `BEGIN;`,
  `DELETE FROM "LedgerEntry";`,
  `DELETE FROM "OrderEvent";`,
  `DELETE FROM "OrderItem";`,
  `DELETE FROM "OrderSeller";`,
  `DELETE FROM "Order";`,
  `DELETE FROM "SalonTransfer";`,
  `DELETE FROM "Payment";`,
  `DELETE FROM "Reminder";`,
  `DELETE FROM "Review";`,
  `DELETE FROM "MediaFlag";`,
  `DELETE FROM "AuditLog";`,
  `DELETE FROM "AppError";`,
  `DELETE FROM "LoyaltyRedemption";`,
  `DELETE FROM "LoyaltyCard";`,
  `DELETE FROM "CustomerNote";`,
  `DELETE FROM "Favorite";`,
  `DELETE FROM "CartItem";`,
  `DELETE FROM "Cart";`,
  `DELETE FROM "Invoice";`,
  `DELETE FROM "Notification";`,
  `DELETE FROM "OtpCode";`,
  `DELETE FROM "RateLimit";`,
  `DELETE FROM "PhoneChangeRequest";`,
  `DELETE FROM "Consent";`,
  `DELETE FROM "SalonTimeOff";`,
  `DELETE FROM "User" WHERE "role" = 'CUSTOMER';`,
  `DELETE FROM "SalonSubscription";`,
  `UPDATE "Salon" SET "rating" = 0, "reviewCount" = 0;`,
  `UPDATE "Product" SET "stock" = ${STOCK_AFTER_RESET};`,
  `COMMIT;`,
];

if (printSql) {
  console.log(SQL.join("\n"));
  process.exit(0);
}

const db = new PrismaClient();

async function counts(client) {
  const out = {};
  for (const model of [...WIPE, "user", "salon", "service", "staffMember", "salonHours", "salonTimeOff", "product", ...KEEP]) {
    try {
      out[model] = await client[model].count();
    } catch {
      out[model] = null;
    }
  }
  return out;
}

const before = await counts(db);

if (!apply) {
  console.log("DRY RUN — nothing was changed.\n");
  console.log("would be deleted:");
  for (const m of WIPE) console.log(`  ${m.padEnd(20)} ${before[m] ?? 0}`);
  console.log(`  ${"user (CUSTOMER)".padEnd(20)} ${await db.user.count({ where: { role: "CUSTOMER" } })}`);
  console.log(`  ${"salonTimeOff".padEnd(20)} ${before.salonTimeOff ?? 0}`);
  console.log(`  ${"salonSubscription".padEnd(20)} ${before.salonSubscription ?? 0}`);
  console.log("\nwould be reset:");
  console.log(`  Salon.rating / reviewCount → 0`);
  console.log(`  Product.stock → ${STOCK_AFTER_RESET} (${before.product ?? 0} products)`);
  console.log("\nkept untouched:");
  for (const m of ["user", "salon", "service", "staffMember", "salonHours", "offer", "product"]) console.log(`  ${m.padEnd(20)} ${before[m] ?? 0}`);
  console.log("\nrun with --apply (and RESET_CONFIRM=wipe-demo-data) to do it.");
  await db.$disconnect();
  process.exit(0);
}

if (process.env.RESET_CONFIRM !== "wipe-demo-data") {
  console.error("refusing to run: set RESET_CONFIRM=wipe-demo-data to confirm this wipes the demo records.");
  await db.$disconnect();
  process.exit(1);
}

// one transaction: either every demo record goes, or nothing does
await db.$transaction(
  async (tx) => {
    for (const model of WIPE) await tx[model].deleteMany();
    await tx.salonTimeOff.deleteMany();
    await tx.user.deleteMany({ where: { role: "CUSTOMER" } });
    await tx.salonSubscription.deleteMany();
    await tx.salon.updateMany({ data: { rating: 0, reviewCount: 0 } });
    await tx.product.updateMany({ data: { stock: STOCK_AFTER_RESET } });
  },
  { timeout: 120_000, maxWait: 20_000 }
);

const after = await counts(db);
console.log("RESET DONE\n");
console.log(`${"table".padEnd(20)} ${"before".padStart(8)} ${"after".padStart(8)}`);
for (const m of [...WIPE, "user", "salonTimeOff", "salonSubscription", "salon", "service", "staffMember", "salonHours", "offer", "product"]) {
  console.log(`${m.padEnd(20)} ${String(before[m] ?? 0).padStart(8)} ${String(after[m] ?? 0).padStart(8)}`);
}
await db.$disconnect();
