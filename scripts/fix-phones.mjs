import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
// salons that never had a phone in the seed keep none
const noPhone = ["lamsa-riyadh","najd-beauty","rose-jeddah","lavender-jeddah","jamila-dubai","lamsa-marina","zahra-business-bay","ladies-germasogeia","abu-dhabi-beauty","amal-salon","elegance-nicosia","venus-nicosia","reem-island-spa","aphrodite-limassol"];
const r = await db.salon.updateMany({ where: { slug: { in: noPhone } }, data: { phone: null } });
console.log("cleared", r.count);
const after = await db.salon.findMany({ select: { slug: true, phone: true } });
console.log("with phone", after.filter(s=>s.phone).length, "of", after.length);
console.log("bad", after.filter(s => s.phone && !/^0100000\d{4}$/.test(s.phone)));
console.log(after.filter(s => ["nour-freelance","mona-hair","lamsa-riyadh","amal-salon"].includes(s.slug)));
await db.$disconnect();
