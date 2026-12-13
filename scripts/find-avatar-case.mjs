import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const now = new Date();
const b = await db.booking.findFirst({
  where: { startsAt: { gt: now }, status: { in: ["PENDING", "CONFIRMED"] }, salon: { avatarUrl: null } },
  include: { customer: { select: { phone: true, name: true } }, salon: { select: { name: true, nameEn: true, avatarUrl: true } } },
});
console.log(JSON.stringify(b ? { phone: b.customer.phone, customer: b.customer.name, salon: b.salon } : null));
await db.$disconnect();
