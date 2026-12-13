import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const s = await db.salon.findMany({ select: { slug:true, district:true, districtEn:true, area:true, areaEn:true, city:true, cityEn:true, address:true, addressEn:true } });
for (const k of ["district","area","city","address"]) {
  const miss = s.filter(x => !x[k+"En"]).map(x => x[k]);
  console.log(k, "missing", miss.length, ":", [...new Set(miss)].slice(0,20).join(" | "));
}
await db.$disconnect();
