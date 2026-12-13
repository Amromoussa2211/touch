"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";

export type OfferState = { errors?: Record<string, string>; ok?: boolean };

/** the salon an owner is allowed to touch; a super admin passes the salon in the form */
async function salonFor(formSalonId?: string) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (user.role === "SUPER_ADMIN") {
    if (!formSalonId) return null;
    return db.salon.findUnique({ where: { id: formSalonId }, select: { id: true } });
  }
  if (user.role !== "SALON_OWNER") return null;
  return db.salon.findFirst({ where: { ownerId: user.id }, select: { id: true } });
}

function txt(fd: FormData, k: string) {
  return String(fd.get(k) ?? "").trim();
}

function revalidateOffers(slug?: string | null) {
  revalidatePath("/owner/offers");
  revalidatePath("/owner/card");
  if (slug) revalidatePath(`/salon/${slug}`);
}

/** create or update one of the salon's offers */
export async function saveOffer(_prev: OfferState, fd: FormData): Promise<OfferState> {
  const salon = await salonFor(txt(fd, "salonId") || undefined);
  if (!salon) return { errors: { form: "مش مسموح" } };

  const id = txt(fd, "id");
  const title = txt(fd, "title");
  const subtitle = txt(fd, "subtitle");
  const badge = txt(fd, "badge");
  const isActive = txt(fd, "isActive") !== "0";

  const errors: Record<string, string> = {};
  if (title.length < 3) errors.title = "اكتبي عنوان العرض (٣ حروف على الأقل).";
  if (subtitle.length < 5) errors.subtitle = "اكتبي تفاصيل العرض (٥ حروف على الأقل).";
  if (badge.length > 12) errors.badge = "البادج ١٢ حرف كحد أقصى.";
  if (Object.keys(errors).length) return { errors };

  if (id) {
    // an owner may only edit her own offers
    const owned = await db.offer.findFirst({ where: { id, salonId: salon.id }, select: { id: true } });
    if (!owned) return { errors: { form: "العرض ده مش تابع لصالونك." } };
    await db.offer.update({ where: { id }, data: { title, subtitle, badge, isActive } });
  } else {
    const last = await db.offer.aggregate({ where: { salonId: salon.id }, _max: { sortOrder: true } });
    await db.offer.create({
      data: { salonId: salon.id, title, subtitle, badge, isActive, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
  }

  const s = await db.salon.findUnique({ where: { id: salon.id }, select: { slug: true } });
  revalidateOffers(s?.slug);
  redirect("/owner/offers?saved=1");
}

/** show or hide an offer without losing it */
export async function toggleOffer(id: string) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const offer = await db.offer.findUnique({ where: { id }, select: { id: true, isActive: true, salonId: true, salon: { select: { ownerId: true, slug: true } } } });
  if (!offer) return;
  const allowed = user.role === "SUPER_ADMIN" || (user.role === "SALON_OWNER" && offer.salon.ownerId === user.id);
  if (!allowed) return;
  await db.offer.update({ where: { id }, data: { isActive: !offer.isActive } });
  revalidateOffers(offer.salon.slug);
}

/** delete an offer for good */
export async function deleteOffer(id: string) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const offer = await db.offer.findUnique({ where: { id }, select: { salonId: true, salon: { select: { ownerId: true, slug: true } } } });
  if (!offer) return;
  const allowed = user.role === "SUPER_ADMIN" || (user.role === "SALON_OWNER" && offer.salon.ownerId === user.id);
  if (!allowed) return;
  await db.offer.delete({ where: { id } });
  revalidateOffers(offer.salon.slug);
}
