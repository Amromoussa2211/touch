import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const rows = await db.salon.findMany({ where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false }, select: { country: true, type: true } });
const byCountry: Record<string, number> = {};
for (const r of rows) byCountry[r.country] = (byCountry[r.country] ?? 0) + 1;
console.log(JSON.stringify({ providers: rows.length, countries: Object.keys(byCountry).length, byCountry }));
await db.$disconnect();
