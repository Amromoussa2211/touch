"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE } from "./i18n";

export async function setLocale(formData: FormData) {
  const next = String(formData.get("locale")) === "en" ? "en" : "ar";
  const back = String(formData.get("back") ?? "/");
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, next, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect(back);
}
