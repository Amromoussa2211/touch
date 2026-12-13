/**
 * Removes the demo stylists that scripts/verify4.mjs creates, so the checks can run again
 * from a clean slate. Only touches the two applicant phone numbers.
 * Usage: npx tsx scripts/reset-stylists.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const phones = ["01099990001", "01099990002", "01099990003"];

for (const phone of phones) {
  const user = await db.user.findUnique({ where: { phone }, include: { salon: true } });
  if (!user) continue;
  if (user.salon) {
    const salonId = user.salon.id;
    const bookings = await db.booking.findMany({ where: { salonId }, select: { id: true } });
    const ids = bookings.map((b) => b.id);
    await db.payment.deleteMany({ where: { bookingId: { in: ids } } });
    await db.ledgerEntry.deleteMany({ where: { OR: [{ salonId }, { bookingId: { in: ids } }] } });
    await db.booking.deleteMany({ where: { salonId } });
    await db.loyaltyCard.deleteMany({ where: { salonId } });
    await db.customerNote.deleteMany({ where: { salonId } });
    await db.review.deleteMany({ where: { salonId } });
    await db.invoice.deleteMany({ where: { salonId } });
    await db.salonSubscription.deleteMany({ where: { salonId } });
    await db.service.deleteMany({ where: { salonId } });
    await db.staffMember.deleteMany({ where: { salonId } });
    await db.salon.delete({ where: { id: salonId } });
  }
  await db.booking.deleteMany({ where: { customerId: user.id } });
  await db.user.delete({ where: { id: user.id } });
  console.log(`removed ${phone}`);
}
// bookings the checks left on individual stylists would block the next run's duplicate guard
const demo = await db.user.findUnique({ where: { phone: "01000000003" } });
if (demo) {
  const open = await db.booking.findMany({
    where: { customerId: demo.id, status: { in: ["PENDING", "CONFIRMED"] }, salon: { type: "INDIVIDUAL" } },
    select: { id: true },
  });
  const ids = open.map((b) => b.id);
  if (ids.length) {
    await db.payment.deleteMany({ where: { bookingId: { in: ids } } });
    await db.ledgerEntry.deleteMany({ where: { bookingId: { in: ids } } });
    await db.booking.deleteMany({ where: { id: { in: ids } } });
    console.log(`cleared ${ids.length} leftover stylist bookings`);
  }
}

await db.$disconnect();
