import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const ind = await db.salon.findMany({ where: { type: "INDIVIDUAL" }, select: { slug: true, photos: true, coverPhoto: true, galleryCount: true } });
for (const s of ind) console.log(s.slug, "photos:", s.photos.length, "distinct:", new Set(s.photos).size, "cover:", s.coverPhoto);
const staff = await db.staffMember.findMany({ select: { photo: true } });
console.log("staff", staff.length, "distinct photos", new Set(staff.map((s) => s.photo)).size, "null", staff.filter((s) => !s.photo).length);
await db.$disconnect();
