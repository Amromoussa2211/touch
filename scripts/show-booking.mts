import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const id = process.argv[2];
const b = await db.booking.findUnique({
  where: { id },
  include: { staff: true, salon: true, service: true, customer: true },
});
console.log(
  JSON.stringify(
    {
      id: b?.id,
      salon: b?.salon.name,
      customer: b?.customer.name,
      service: b?.service.name,
      staffName: b?.staff?.name ?? null,
      staffId: b?.staffId ?? null,
      startsAt: b?.startsAt,
      status: b?.status,
    },
    null,
    0,
  ),
);
console.log("whatsapp:", JSON.stringify(b?.whatsappText));
await db.$disconnect();
