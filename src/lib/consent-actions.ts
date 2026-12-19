"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { currentUser } from "./session";
import { audit } from "./audit";
import { missingConsents, recordConsent, safeNext } from "./consent";
import { LEGAL_VERSION } from "./legal";

/**
 * One press accepts both texts at the current version.
 *
 * Asking twice — terms, then privacy — on a phone would be two screens for one decision,
 * and the login screen already asks for both together. The record keeps them apart, so the
 * platform can still say which of the two somebody accepted and when.
 *
 * The write is checked, not assumed: after recording, the rows are read back. If they are
 * not there the person is told, instead of being sent on as though it had worked.
 */
export async function acceptConsent(fd: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const next = safeNext(String(fd.get("next") ?? "/"));
  try {
    await recordConsent(user.id);
  } catch (error) {
    console.error("[consent] write failed", error instanceof Error ? error.message : error);
    redirect(`/consent?next=${encodeURIComponent(next)}&error=save`);
  }
  const still = await missingConsents(user.id);
  if (still.length) redirect(`/consent?next=${encodeURIComponent(next)}&error=save`);

  await audit({ action: "CONSENT_ACCEPTED", targetType: "User", targetId: user.id, detail: LEGAL_VERSION, actor: user });
  revalidatePath("/terms");
  revalidatePath("/privacy");
  revalidatePath("/account");
  // the banner is drawn by the layout, so the layout has to be redrawn too
  revalidatePath("/");
  redirect(next);
}
