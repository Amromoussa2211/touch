/**
 * Photos wait for a person before they are published.
 *
 * A salon cover, a team photo or a product photo that an owner uploads is written on her
 * own record, so her own screens show it at once — but it is not published until an admin
 * approves it. The row in `PhotoReview` is the whole mechanism:
 *
 *   - no row        a photo from before this existed, or a photo the platform ships itself
 *                   (the stock covers and portraits): published, unchanged
 *   - PENDING       uploaded, waiting: every public screen shows a plain block instead
 *   - REJECTED      turned down with a reason the owner reads on her own screen
 *   - APPROVED      published
 *
 * Rejecting never deletes the row or the photo: the owner keeps the picture in front of
 * her with the reason, and can upload another one.
 */
import { db } from "./db";

export type PhotoTarget = "SALON_COVER" | "STAFF_PHOTO" | "PRODUCT_IMAGE";

export const PHOTO_TARGET_LABEL: Record<PhotoTarget, { ar: string; en: string }> = {
  SALON_COVER: { ar: "صورة غلاف", en: "Cover photo" },
  STAFF_PHOTO: { ar: "صورة عضوة فريق", en: "Team photo" },
  PRODUCT_IMAGE: { ar: "صورة منتج", en: "Product photo" },
};

export type PhotoReviewRow = { image: string; status: string; reason: string | null };

/**
 * A new upload joins the queue. The same photo on the same record is queued once: a form
 * saved twice, or a photo already waiting, must not multiply the admin's list.
 */
export async function queuePhotoReview(input: {
  targetType: PhotoTarget;
  targetId: string;
  salonId?: string | null;
  image: string;
  submittedBy?: string | null;
}): Promise<void> {
  const { targetType, targetId, image } = input;
  if (!image) return;
  const existing = await db.photoReview.findUnique({
    where: { targetType_targetId_image: { targetType, targetId, image } },
    select: { id: true, status: true },
  });
  // an approved photo stays approved; a pending one stays pending; only a rejection is
  // re-opened, because re-uploading a refused picture is a new submission to look at
  if (existing && existing.status !== "REJECTED") return;
  if (existing) {
    await db.photoReview.update({
      where: { id: existing.id },
      data: { status: "PENDING", reason: null, submittedAt: new Date(), submittedBy: input.submittedBy ?? null, reviewedAt: null, reviewedBy: null, salonId: input.salonId ?? null },
    });
    return;
  }
  await db.photoReview.create({
    data: { targetType, targetId, salonId: input.salonId ?? null, image, status: "PENDING", submittedBy: input.submittedBy ?? null },
  });
}

/**
 * The URLs that must not be published: everything waiting for approval and everything
 * turned down. Asked in one query by every public screen, through `hiddenImageUrls`.
 */
export async function unpublishedPhotoUrls(images: (string | null | undefined)[]): Promise<Set<string>> {
  const urls = [...new Set(images.filter((x): x is string => Boolean(x)))];
  if (urls.length === 0) return new Set();
  const rows = await db.photoReview.findMany({
    where: { image: { in: urls }, status: { in: ["PENDING", "REJECTED"] } },
    select: { image: true },
  });
  return new Set(rows.map((r) => r.image));
}

/** what the owner's own screens read: the state and the reason, by URL */
export async function photoReviewStates(images: (string | null | undefined)[]): Promise<Map<string, PhotoReviewRow>> {
  const urls = [...new Set(images.filter((x): x is string => Boolean(x)))];
  if (urls.length === 0) return new Map();
  const rows = await db.photoReview.findMany({
    where: { image: { in: urls } },
    select: { image: true, status: true, reason: true },
  });
  return new Map(rows.map((r) => [r.image, { image: r.image, status: r.status, reason: r.reason }]));
}

/** the queue the admin works through, newest first, with the page each photo belongs to */
export async function pendingPhotoQueue(take = 40) {
  const rows = await db.photoReview.findMany({
    where: { status: "PENDING" },
    orderBy: { submittedAt: "asc" },
    take,
  });
  const salonIds = [...new Set(rows.map((r) => r.salonId).filter((x): x is string => Boolean(x)))];
  const salons = salonIds.length
    ? await db.salon.findMany({ where: { id: { in: salonIds } }, select: { id: true, name: true, nameEn: true, slug: true } })
    : [];
  const byId = new Map(salons.map((s) => [s.id, s]));
  // the record the photo sits on, so the row says which product or which member
  const productIds = rows.filter((r) => r.targetType === "PRODUCT_IMAGE").map((r) => r.targetId);
  const staffIds = rows.filter((r) => r.targetType === "STAFF_PHOTO").map((r) => r.targetId);
  const [products, staff] = await Promise.all([
    productIds.length ? db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, nameEn: true } }) : [],
    staffIds.length ? db.staffMember.findMany({ where: { id: { in: staffIds } }, select: { id: true, name: true } }) : [],
  ]);
  const productById = new Map(products.map((p) => [p.id, p]));
  const staffById = new Map(staff.map((s) => [s.id, s]));

  return rows.map((r) => {
    const salon = r.salonId ? byId.get(r.salonId) : undefined;
    const product = productById.get(r.targetId);
    const member = staffById.get(r.targetId);
    return {
      ...r,
      salonName: salon?.name ?? null,
      salonNameEn: salon?.nameEn ?? null,
      recordName: product?.name ?? member?.name ?? null,
      recordNameEn: product?.nameEn ?? null,
    };
  });
}

/** how many photos are waiting: the number on the admin's moderation screen */
export async function pendingPhotoCount(): Promise<number> {
  return db.photoReview.count({ where: { status: "PENDING" } });
}

/**
 * Publishing an approved photo: the record takes the URL it already had, and the review
 * row records who decided and when. One call per target type, so nothing writes a column
 * it was not asked to.
 */
export async function publishPhoto(input: { targetType: string; targetId: string; image: string; adminId: string }) {
  const { targetType, targetId, image, adminId } = input;
  if (targetType === "SALON_COVER") {
    await db.salon.update({ where: { id: targetId }, data: { coverPhoto: image } });
  } else if (targetType === "STAFF_PHOTO") {
    await db.staffMember.update({ where: { id: targetId }, data: { photo: image } });
  } else if (targetType === "PRODUCT_IMAGE") {
    await db.product.update({ where: { id: targetId }, data: { image } });
  }
  await db.photoReview.updateMany({
    where: { targetType, targetId, image },
    data: { status: "APPROVED", reviewedAt: new Date(), reviewedBy: adminId },
  });
}

/** turning a photo down: the reason is kept on the row, word for word, for the owner */
export async function rejectPhoto(input: { targetType: string; targetId: string; image: string; reason: string; adminId: string }) {
  const { targetType, targetId, image, reason, adminId } = input;
  await db.photoReview.updateMany({
    where: { targetType, targetId, image },
    data: { status: "REJECTED", reason, reviewedAt: new Date(), reviewedBy: adminId },
  });
}

/**
 * A photo this app stored: a file under /uploads, or an object in the Supabase bucket.
 * A stock photo the platform ships is not an upload, so it is never queued.
 */
export function isUploadedImage(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/uploads/")) return true;
  const base = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  if (!base) return false;
  const bucket = process.env.SUPABASE_BUCKET ?? process.env.SUPABASE_STORAGE_BUCKET ?? "uploads";
  return url.startsWith(`${base}/storage/v1/object/public/${bucket}/`);
}
