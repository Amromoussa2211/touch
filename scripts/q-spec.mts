import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const rows = await db.salon.findMany({
  where: { type: "INDIVIDUAL" },
  select: { slug: true, specialties: true, services: { select: { name: true, category: true } } },
});
for (const r of rows) console.log(r.slug, "|", r.specialties.join(","), "|", r.services.map((s) => s.category + ":" + s.name).join(" / "));
await db.$disconnect();
