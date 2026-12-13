import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const s = await db.salon.findUnique({ where: { slug: "lamsa-riyadh" }, select: { name:true,nameEn:true,district:true,districtEn:true,city:true,cityEn:true,area:true,areaEn:true,address:true,addressEn:true,phone:true } });
console.log(JSON.stringify(s, null, 1));
await db.$disconnect();
