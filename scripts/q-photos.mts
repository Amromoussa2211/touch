import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const rows = await db.salon.findMany({ where: { type: "INDIVIDUAL" }, select: { slug: true, name: true, photos: true, galleryCount: true } });
for (const r of rows) console.log(r.slug, "|", r.name, "| photos:", r.photos.length, "| distinct:", new Set(r.photos).size, "| gallery:", r.galleryCount);
const all = await db.salon.findMany({ select: { slug: true, photos: true, type: true } });
console.log("salons", all.length, "| with<6 photos:", all.filter((s) => s.photos.length < 6).length);
console.log("sample", JSON.stringify(all[0].photos.slice(0, 4)));
await db.$disconnect();
