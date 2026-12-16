import { redirect, notFound } from "next/navigation";
import { db } from "@/lib/db";

/**
 * The short link printed on a receipt: `/r/<code>`.
 *
 * The code is the tail of the booking id (see src/lib/receipt.ts). It is not a secret and
 * it opens nothing on its own: the receipt page behind it re-checks the session, so a
 * stranger who types the code gets the "not yours" answer, not the receipt.
 */
export default async function ShortReceipt({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = (code ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (clean.length < 4) notFound();

  const booking = await db.booking.findFirst({
    where: { id: { endsWith: clean } },
    select: { id: true },
    orderBy: { createdAt: "desc" },
  });
  if (!booking) notFound();
  redirect(`/receipt/${booking.id}`);
}
