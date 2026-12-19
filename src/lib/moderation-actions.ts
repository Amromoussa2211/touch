"use server";

/**
 * Moderation, with a reason the person can read.
 *
 * Hiding a review or an image never deletes it: the row stays, the reason is stored, and
 * the person it belongs to sees why on her own screen. Every action is in the audit log.
 */

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { notify } from "./notifications";
import { audit } from "./audit";
import { publishPhoto, rejectPhoto } from "./photo-review";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function admin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

/** keeps the salon's counters equal to the reviews that are actually visible */
async function syncSalonStats(salonId: string) {
  const agg = await db.review.aggregate({ where: { salonId, status: "VISIBLE" }, _count: { _all: true }, _avg: { rating: true } });
  await db.salon.update({ where: { id: salonId }, data: { rating: agg._avg.rating ?? 0, reviewCount: agg._count._all } });
}

export async function hideReview(fd: FormData) {
  const who = await admin();
  const id = txt(fd, "id");
  const reason = txt(fd, "reason");
  if (reason.length < 3) redirect("/admin/moderation?error=reason");
  const review = await db.review.findUnique({ where: { id }, include: { salon: { select: { slug: true, name: true } } } });
  if (!review) redirect("/admin/moderation");

  await db.review.update({
    where: { id },
    data: { status: "HIDDEN", hiddenReason: reason, moderatedAt: new Date(), moderatedBy: who.id },
  });
  await syncSalonStats(review.salonId);
  // the author is told, and told why: a review that silently disappears is worse than one removed
  await notify(review.customerId, "REVIEW_HIDDEN", { salon: review.salon.name, reason });
  await audit({ action: "REVIEW_HIDDEN", targetType: "Review", targetId: id, detail: reason, actor: who });

  revalidatePath("/admin/moderation");
  revalidatePath(`/salon/${review.salon.slug}`);
  revalidatePath("/reviews");
  redirect("/admin/moderation?done=hidden");
}

export async function restoreReview(fd: FormData) {
  const who = await admin();
  const id = txt(fd, "id");
  const review = await db.review.findUnique({ where: { id }, include: { salon: { select: { slug: true } } } });
  if (!review) redirect("/admin/moderation");

  await db.review.update({ where: { id }, data: { status: "VISIBLE", hiddenReason: null, moderatedAt: new Date(), moderatedBy: who.id } });
  await syncSalonStats(review.salonId);
  await audit({ action: "REVIEW_RESTORED", targetType: "Review", targetId: id, actor: who });

  revalidatePath("/admin/moderation");
  if (review.salon) revalidatePath(`/salon/${review.salon.slug}`);
  redirect("/admin/moderation?done=restored");
}

/**
 * Approving a photo an owner uploaded. The photo was already on her record; approving it
 * is what lets it show. She hears about it once, and the decision is in the audit log.
 */
export async function approvePhoto(fd: FormData) {
  const who = await admin();
  const id = txt(fd, "id");
  const row = await db.photoReview.findUnique({ where: { id } });
  if (!row) redirect("/admin/moderation");

  await publishPhoto({ targetType: row.targetType, targetId: row.targetId, image: row.image, adminId: who.id });
  await announcePhoto(row, "PHOTO_APPROVED");
  await audit({ action: "PHOTO_APPROVED", targetType: row.targetType, targetId: row.targetId, actor: who });

  await refreshAfterPhoto(row.targetType, row.salonId);
  redirect("/admin/moderation?done=photo-ok");
}

/** Turning one down: the reason is required and travels to the owner word for word */
export async function rejectPhotoAction(fd: FormData) {
  const who = await admin();
  const id = txt(fd, "id");
  const reason = txt(fd, "reason");
  if (reason.length < 3) redirect("/admin/moderation?error=reason");
  const row = await db.photoReview.findUnique({ where: { id } });
  if (!row) redirect("/admin/moderation");

  await rejectPhoto({ targetType: row.targetType, targetId: row.targetId, image: row.image, reason, adminId: who.id });
  await announcePhoto(row, "PHOTO_REJECTED", reason);
  await audit({ action: "PHOTO_REJECTED", targetType: row.targetType, targetId: row.targetId, detail: reason, actor: who });

  await refreshAfterPhoto(row.targetType, row.salonId);
  redirect("/admin/moderation?done=photo-no");
}

/** the owner hears the decision, with the product's name when it is a product photo */
async function announcePhoto(row: { targetType: string; targetId: string; salonId: string | null }, kind: "PHOTO_APPROVED" | "PHOTO_REJECTED", reason?: string) {
  const salonId = row.salonId;
  if (!salonId) return;
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { ownerId: true, name: true, nameEn: true } });
  if (!salon?.ownerId) return;
  const product =
    row.targetType === "PRODUCT_IMAGE"
      ? await db.product.findUnique({ where: { id: row.targetId }, select: { name: true, nameEn: true } })
      : null;
  await notify(salon.ownerId, kind, {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    product: product?.name ?? null,
    productEn: product?.nameEn ?? null,
    reason: reason ?? null,
    dedupeKey: `${kind.toLowerCase()}:${row.targetId}:${Date.now()}`,
  }).catch(() => null);
}

/** every screen that could show the photo, refreshed together */
async function refreshAfterPhoto(targetType: string, salonId: string | null) {
  revalidatePath("/admin/moderation");
  revalidatePath("/shop");
  revalidatePath("/search");
  revalidatePath("/");
  revalidatePath("/owner/card");
  revalidatePath("/owner/products");
  if (salonId) {
    const salon = await db.salon.findUnique({ where: { id: salonId }, select: { slug: true } });
    if (salon) revalidatePath(`/salon/${salon.slug}`);
  }
  if (targetType === "PRODUCT_IMAGE") revalidatePath("/shop");
}

/** an image the platform takes down: the page keeps its shape, the image stops showing */
export async function flagImage(fd: FormData) {
  const who = await admin();
  const targetType = txt(fd, "targetType");
  const targetId = txt(fd, "targetId");
  const image = txt(fd, "image");
  const reason = txt(fd, "reason");
  if (!targetType || !targetId || !image || reason.length < 3) redirect("/admin/moderation?error=reason");

  await db.mediaFlag.create({ data: { targetType, targetId, image, reason, flaggedBy: who.id } });

  // whoever owns the page hears about it, with the reason
  if (targetType === "SALON_COVER" || targetType === "SALON_AVATAR" || targetType === "STAFF_PHOTO") {
    const salon = await db.salon.findUnique({ where: { id: targetId }, select: { ownerId: true, name: true } });
    if (salon?.ownerId) await notify(salon.ownerId, "IMAGE_HIDDEN", { reason, salon: salon.name });
  } else if (targetType === "PRODUCT_IMAGE") {
    const product = await db.product.findUnique({ where: { id: targetId }, select: { salonId: true, name: true } });
    if (product?.salonId) {
      const salon = await db.salon.findUnique({ where: { id: product.salonId }, select: { ownerId: true, name: true } });
      if (salon?.ownerId) await notify(salon.ownerId, "IMAGE_HIDDEN", { reason, salon: salon.name, product: product.name });
    }
  }
  await audit({ action: "IMAGE_HIDDEN", targetType, targetId, detail: reason, actor: who });

  revalidatePath("/admin/moderation");
  revalidatePath("/shop");
  redirect("/admin/moderation?done=image");
}

export async function clearImageFlag(fd: FormData) {
  const who = await admin();
  const id = txt(fd, "id");
  const flag = await db.mediaFlag.findUnique({ where: { id } });
  if (!flag) redirect("/admin/moderation");

  await db.mediaFlag.update({ where: { id }, data: { clearedAt: new Date(), clearedBy: who.id } });
  await audit({ action: "IMAGE_RESTORED", targetType: flag.targetType, targetId: flag.targetId, actor: who });

  revalidatePath("/admin/moderation");
  revalidatePath("/shop");
  redirect("/admin/moderation?done=cleared");
}
