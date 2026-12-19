"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";
import { audit } from "./audit";
import { MONEY_DEFS, getMoney } from "./money-settings";

/**
 * One money number, changed by the super admin.
 *
 * The screen types a rate as a percentage (5 means 5%) and an amount in pounds; this action
 * converts it to the way it is stored (a fraction, piasters), checks it against the range the
 * definition carries, writes the row, and records who changed it and what it was before.
 * Nothing else in the app writes this table.
 */
export async function saveMoneySetting(formData: FormData) {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");

  const key = String(formData.get("key") ?? "");
  const def = MONEY_DEFS.find((d) => d.key === key);
  if (!def) redirect("/admin/settings?error=key");

  const raw = String(formData.get("value") ?? "").trim().replace(",", ".");
  const typed = Number(raw);
  if (raw === "" || !Number.isFinite(typed)) redirect(`/admin/settings?error=number&key=${key}`);

  const value =
    def.kind === "rate" ? Math.round((typed / 100) * 1000000) / 1000000 : def.kind === "piasters" ? Math.round(typed * 100) : Math.round(typed);

  if (value < def.min || value > def.max) redirect(`/admin/settings?error=range&key=${key}`);

  const before = (await getMoney())[def.key];
  if (before === value) redirect(`/admin/settings?done=same&key=${key}`);

  await db.setting.upsert({
    where: { key },
    update: { value: String(value), updatedById: user.id, updatedByName: user.name },
    create: { key, value: String(value), updatedById: user.id, updatedByName: user.name },
  });

  await audit({
    action: "SETTINGS_CHANGED",
    targetType: "Setting",
    targetId: key,
    detail: `${key}: ${before} -> ${value}`,
    actor: user,
  });

  // every screen that prints a money number reads it, so all of them are stale now
  for (const path of ["/admin/settings", "/admin", "/admin/revenue", "/admin/model", "/admin/money", "/admin/commissions", "/admin/subscriptions", "/owner", "/owner/subscription", "/terms", "/help", "/"]) {
    revalidatePath(path);
  }
  redirect(`/admin/settings?done=saved&key=${key}`);
}

/** put one number back to the default in the code (the env var, if any, still wins) */
export async function resetMoneySetting(formData: FormData) {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");

  const key = String(formData.get("key") ?? "");
  const def = MONEY_DEFS.find((d) => d.key === key);
  if (!def) redirect("/admin/settings?error=key");

  const before = (await getMoney())[def.key];
  await db.setting.deleteMany({ where: { key } });
  await audit({
    action: "SETTINGS_CHANGED",
    targetType: "Setting",
    targetId: key,
    detail: `${key}: ${before} -> default ${def.fallback}`,
    actor: user,
  });
  revalidatePath("/admin/settings");
  redirect(`/admin/settings?done=reset&key=${key}`);
}
