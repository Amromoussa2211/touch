"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { notifySalonOwner } from "./notifications";
import { nextMonthStartIn } from "./format";

async function requireAdmin() {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  return user;
}

/** ops: the salon paid its monthly subscription outside the app (wallet / card / cash) */
export async function markInvoicePaid(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const method = String(formData.get("method") ?? "فودافون كاش");
  const inv = await db.invoice.findUnique({ where: { id } });
  if (!inv || inv.status !== "PENDING") redirect("/admin/invoices");

  const late = inv.dueDate.getTime() < Date.now() - 7 * 86400000;
  await db.invoice.update({
    where: { id },
    data: { status: late ? "PAID_LATE" : "PAID", paidAt: new Date(), method },
  });
  await db.ledgerEntry.create({
    data: {
      salonId: inv.salonId,
      kind: "SUBSCRIPTION",
      amount: inv.amount,
      invoiceId: inv.id,
      description: `اشتراك ${inv.period} · ${inv.number}`,
      occurredAt: new Date(),
    },
  });
  await db.salonSubscription.update({
    where: { salonId: inv.salonId },
    // the next billing period starts on the 1st of next month in Cairo, whatever the server's clock says
    data: { status: "ACTIVE", renewsAt: nextMonthStartIn("Africa/Cairo") },
  });
  await db.salon.update({ where: { id: inv.salonId }, data: { hiddenFromSearch: false } });

  // the salon is told its subscription is settled; the admin did this herself
  await notifySalonOwner(inv.salonId, "INVOICE_PAID", { period: inv.period, amount: inv.amount });

  revalidatePath("/admin");
  revalidatePath("/admin/invoices");
  redirect("/admin/invoices?done=paid");
}

/** ops: pause a salon. It disappears from search and cannot take new bookings. */
export async function setSalonSuspended(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const suspend = String(formData.get("suspend")) === "1";
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon) redirect("/admin/salons");

  await db.salon.update({ where: { id }, data: { isSuspended: suspend, hiddenFromSearch: suspend } });
  // a salon added from the admin CRUD has no subscription row yet: updateMany keeps this a no-op
  // instead of throwing (a thrown action is what makes the button look dead on the phone)
  await db.salonSubscription.updateMany({
    where: { salonId: id },
    data: { status: suspend ? "SUSPENDED" : "ACTIVE" },
  });
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  revalidatePath("/search");
  revalidatePath("/admin");
  redirect(`/admin/salons?done=${suspend ? "suspended" : "resumed"}`);
}

export async function toggleSalonVisibility(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const salon = await db.salon.findUnique({ where: { id } });
  if (!salon) redirect("/admin/salons");
  await db.salon.update({ where: { id }, data: { hiddenFromSearch: !salon.hiddenFromSearch } });
  revalidatePath("/admin/salons");
  revalidatePath("/admin");
  revalidatePath("/search");
  redirect("/admin/salons");
}
