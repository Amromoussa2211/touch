"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { notifySalonOwner } from "./notifications";

const MAX_TEXT = 400;

/** keeps the stored counters equal to the reviews table after every write */
async function syncSalonStats(salonId: string) {
  const agg = await db.review.aggregate({ where: { salonId }, _count: { _all: true }, _avg: { rating: true } });
  await db.salon.update({ where: { id: salonId }, data: { rating: agg._avg.rating ?? 0, reviewCount: agg._count._all } });
}

/**
 * A customer reviews a visit she actually had: the booking must be hers, must have
 * happened, must not be cancelled, and must not carry a review yet. All of that is
 * checked here on the server, never in the browser.
 */
export async function createReview(fd: FormData) {
  const user = await currentUser();
  if (!user || user.role !== "CUSTOMER") redirect("/welcome");

  const bookingId = String(fd.get("bookingId") ?? "");
  const rating = Number(fd.get("rating") ?? 0);
  const text = String(fd.get("text") ?? "").trim().slice(0, MAX_TEXT);

  const booking = await db.booking.findFirst({
    where: { id: bookingId, customerId: user.id },
    include: { salon: { select: { slug: true, ownerId: true } }, review: true },
  });
  if (!booking) redirect("/bookings");

  const back = `/bookings/${booking.id}/review`;
  if (booking.status !== "COMPLETED") redirect(`${back}?error=notyet`);
  if (booking.review) redirect(`${back}?error=already`);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) redirect(`${back}?error=rating`);

  await db.review.create({
    data: { salonId: booking.salonId, customerId: user.id, bookingId: booking.id, rating, text },
  });
  await syncSalonStats(booking.salonId);

  // the salon reads the review; the customer wrote it, so she is not told about it
  await notifySalonOwner(booking.salonId, "REVIEW_RECEIVED", {
    customer: user.name,
    rating,
    snippet: text.slice(0, 80),
    customerId: user.id,
  });

  revalidatePath(`/salon/${booking.salon.slug}`);
  revalidatePath(`/salon/${booking.salon.slug}/reviews`);
  revalidatePath("/bookings");
  revalidatePath("/reviews");
  redirect(`/salon/${booking.salon.slug}?reviewed=1#reviews`);
}
