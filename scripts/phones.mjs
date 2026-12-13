import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const salons = await db.salon.findMany({ select: { slug: true, phone: true, whatsapp: true } });
for (const s of salons) console.log(s.slug, "|", s.phone, "|", s.whatsapp);
const users = await db.user.findMany({ select: { phone: true } });
const bad = users.filter(u => !/^0100000\d{4}$/.test(u.phone));
console.log("users", users.length, "non-fake", bad.map(b=>b.phone));
await db.$disconnect();
