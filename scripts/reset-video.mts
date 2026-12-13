/** clears the throwaway signup used by the video so it always starts from a clean slate */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
for (const phone of ["01098765432", "01099990010"]) {
  const u = await db.user.findUnique({ where: { phone } });
  if (!u) continue;
  const bookings = await db.booking.findMany({ where: { customerId: u.id }, select: { id: true } });
  const ids = bookings.map((b) => b.id);
  await db.payment.deleteMany({ where: { bookingId: { in: ids } } });
  await db.ledgerEntry.deleteMany({ where: { bookingId: { in: ids } } });
  await db.booking.deleteMany({ where: { customerId: u.id } });
  await db.loyaltyCard.deleteMany({ where: { customerId: u.id } });
  await db.loyaltyRedemption.deleteMany({ where: { customerId: u.id } });
  await db.user.delete({ where: { id: u.id } });
  console.log("removed", phone);
}
await db.$disconnect();
