import { db } from "./db";

/**
 * True when a row anywhere still shows this image.
 *
 * Freeing the bytes of a photo is only safe when nothing points at them any more. A gallery
 * photo is often also her own avatar, or a team member's portrait, or a shop item's picture;
 * a moderation row may be holding it for a review. Deleting the bytes behind a page that
 * still shows the photo would leave a broken picture in its place.
 *
 * Her own gallery has already been saved by the time this runs, so the array it reads is the
 * one she just kept.
 */
export async function imageStillReferenced(url: string): Promise<boolean> {
  const [salons, staff, products, users, flags, reviews] = await Promise.all([
    db.salon.count({ where: { OR: [{ photos: { has: url } }, { coverPhoto: url }, { avatarUrl: url }] } }),
    db.staffMember.count({ where: { photo: url } }),
    db.product.count({ where: { image: url } }),
    db.user.count({ where: { avatarUrl: url } }),
    db.mediaFlag.count({ where: { image: url } }),
    db.photoReview.count({ where: { image: url } }),
  ]);
  return salons + staff + products + users + flags + reviews > 0;
}
