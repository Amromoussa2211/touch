"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { currentUser } from "./session";
import { audit } from "./audit";
import { recordConsent, safeNext } from "./consent";
import { LEGAL_VERSION } from "./legal";

/**
 * One press accepts both texts at the current version.
 *
 * Asking twice — terms, then privacy — on a phone would be two screens for one decision,
 * and the login screen already asks for both together. The record keeps them apart, so
 * the platform can still say which of the two somebody accepted and when.
 */
export async function acceptConsent(fd: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  await recordConsent(user.id);
  await audit({ action: "CONSENT_ACCEPTED", targetType: "User", targetId: user.id, detail: LEGAL_VERSION, actor: user });
  revalidatePath("/terms");
  revalidatePath("/privacy");
  revalidatePath("/account");
  redirect(safeNext(String(fd.get("next") ?? "/")));
}
