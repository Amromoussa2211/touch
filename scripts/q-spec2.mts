import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
for (const slug of ["nour-freelance", "mona-hair", "shaimaa-nails", "hager-makeup"]) {
  const s = await db.salon.findUnique({ where: { slug }, select: { photos: true, services: { select: { category: true } } } });
  console.log(slug, "->", s?.photos.map((p) => p.split("/").pop()).join(", "));
}
await db.$disconnect();
