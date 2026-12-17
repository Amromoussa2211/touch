"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { CONFIG } from "./config";
import { notify } from "./notifications";

/**
 * The salon spends a full stamp card on the visit the customer just had.
 * The visit is recorded at zero, the ledger gets a REWARD line (not revenue, no commission),
 * and the card goes back to zero while the redemption stays in the customer's file.
 */
export async function redeemReward(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const salon = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (!salon) redirect("/owner");

  const bookingId = String(formData.get("bookingId") ?? "");
  const booking = await db.booking.findUnique({ where: { id: bookingId }, include: { service: true } });
  if (!booking || booking.salonId !== salon.id) redirect("/owner");

  const card = await db.loyaltyCard.findUnique({
    where: { salonId_customerId: { salonId: salon.id, customerId: booking.customerId } },
  });
  const required = CONFIG.loyaltyStampsRequired;
  if (!card || card.stamps < (card.total || required)) {
    redirect(`/owner/customers/${booking.customerId}?error=nostamp`);
  }

  const existing = await db.payment.findUnique({ where: { bookingId } });
  if (existing) redirect(`/owner/customers/${booking.customerId}?error=paid`);

  await db.payment.create({ data: { bookingId, amount: 0, method: "CASH", receiptSent: false } });
  await db.booking.update({
    where: { id: bookingId },
    data: { price: 0, status: "COMPLETED", paymentMethod: "CASH", paidAt: new Date() },
  });
  await db.loyaltyRedemption.create({
    data: {
      salonId: salon.id,
      customerId: booking.customerId,
      bookingId,
      rewardType: CONFIG.loyaltyRewardType,
      stamps: card.stamps,
      note: booking.service.name,
    },
  });
  await db.loyaltyCard.update({ where: { id: card.id }, data: { stamps: 0, lastStampAt: new Date() } });
  // she spent the card, so she starts a new one: worth a line in her list
  await notify(booking.customerId, "LOYALTY_STAMP", {
    salon: salon.name,
    salonEn: salon.nameEn ?? salon.name,
    stamps: 0,
    total: card.total,
    left: card.total,
  });
  await db.ledgerEntry.create({
    data: {
      salonId: salon.id,
      kind: "REWARD",
      amount: 0,
      bookingId,
      description: `استبدال مكافأة · ${booking.service.name}`,
      occurredAt: new Date(),
    },
  });

  revalidatePath("/owner");
  revalidatePath("/owner/customers");
  revalidatePath(`/owner/customers/${booking.customerId}`);
  redirect(`/owner/customers/${booking.customerId}?reward=1`);
}
