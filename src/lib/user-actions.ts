"use server";

/**
 * Super-admin staff lifecycle: add a person, deactivate her, bring her back.
 * The per-user flag is the one that governs access. A salon's own إيقاف/إظهار
 * switch keeps working exactly as it does today, on top of this.
 */

import { revalidatePath } from "./revalidate";
import { redirect } from "next/navigation";
import { db } from "./db";
import { currentUser } from "./session";
import { asLocalPhone } from "./admin-validate";
import { getMoney, monthlyPriceFor, trialPeriodFor } from "./money-settings";
import type { FormState } from "./admin-crud";

async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const EG_PHONE = /^01[0125]\d{8}$/;

/**
 * The address her page lives at. It must never carry her phone: the slug is in
 * every link she shares. A readable base from the name (Latin letters when the
 * name has any, otherwise "stylist") plus a short random tail, the same shape the
 * public signup flow uses.
 */
async function stylistSlug(name: string): Promise<string> {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "stylist";
  for (;;) {
    const slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
    const clash = await db.salon.findUnique({ where: { slug }, select: { id: true } });
    if (!clash) return slug;
  }
}

export async function createPlatformUser(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = txt(fd, "name");
  const phone = asLocalPhone(txt(fd, "phone"));
  const role = txt(fd, "role");
  const errors: Record<string, string> = {};
  if (name.length < 3) errors.name = "الاسم ٣ حروف على الأقل";
  if (!EG_PHONE.test(phone)) errors.phone = "رقم مصري صحيح (١١ رقم ويبدأ بـ 01)";
  if (!["CUSTOMER", "SALON_OWNER", "INDIVIDUAL"].includes(role)) errors.role = "اختاري النوع";
  if (Object.keys(errors).length) return { errors };

  const clash = await db.user.findUnique({ where: { phone } });
  if (clash) return { errors: { phone: "الرقم ده متسجل بالفعل" } };

  if (role === "INDIVIDUAL") {
    // a freelance stylist is an account plus her own one-woman page: without the page
    // she could sign in and have nowhere to work, so both are created together. She
    // starts hidden, because a page with no services is not worth showing yet.
    const user = await db.user.create({
      data: { phone, name, role: "SALON_OWNER", district: "المعادي", clientRating: 4.8 },
    });
    const page = await db.salon.create({
      data: {
        slug: await stylistSlug(name),
        name: `${name} · كوافيرة`,
        type: "INDIVIDUAL",
        status: "APPROVED",
        tagline: "كوافيرة حرة",
        district: "المعادي",
        districtEn: "Maadi",
        address: "المعادي، القاهرة",
        lat: 29.9602,
        lng: 31.2569,
        distanceKm: 1,
        coverPhoto: "/photos/hair.jpg",
        logoLetter: name.trim().slice(0, 1),
        priceFrom: 0,
        servicePlace: "CUSTOMER_PLACE",
        whatsapp: `20${phone.slice(1)}`,
        phone,
        ownerId: user.id,
        verified: true,
        hiddenFromSearch: true,
        isSuspended: false,
      },
      select: { id: true },
    });
    // she is approved the moment she is created here, so her subscription row has to exist
    // from the same second: a salon approved without one is exactly the limbo this closes
    const money = await getMoney();
    const trial = trialPeriodFor(money);
    await db.salonSubscription.create({
      data: { salonId: page.id, price: monthlyPriceFor(money, "INDIVIDUAL"), status: "ACTIVE", startedAt: trial.startedAt, renewsAt: trial.renewsAt },
    });
  } else {
    await db.user.create({ data: { phone, name, role: role as "CUSTOMER" | "SALON_OWNER" } });
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin/salons");
  revalidatePath("/search");
  return { ok: true };
}

/** deactivate or reactivate an account: sign-in, search and booking follow this flag */
export async function setUserActive(fd: FormData) {
  const admin = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const active = String(fd.get("active") ?? "") === "1";
  const target = await db.user.findUnique({ where: { id }, select: { id: true } });
  // never lock the admin out of her own platform
  if (!target || target.id === admin.id) redirect("/admin/users");
  await db.user.update({ where: { id }, data: { isActive: active } });
  revalidatePath("/admin/users");
  revalidatePath("/admin/salons");
  revalidatePath("/search");
  revalidatePath("/");
  redirect(`/admin/users?done=${active ? "active" : "blocked"}`);
}
