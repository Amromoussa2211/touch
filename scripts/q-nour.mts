import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const s = await db.salon.findUnique({ where: { slug: "nour-freelance" }, select: { photos: true } });
console.log(JSON.stringify(s?.photos, null, 1));
await db.$disconnect();
