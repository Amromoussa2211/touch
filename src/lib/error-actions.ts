"use server";

/**
 * Error tracking, without a third-party service.
 *
 * The error boundary writes the error here: message, digest, the path, who was signed in.
 * The admin reads it on one screen and marks it seen. It never throws: a failed report
 * must not replace the error page the person is already looking at.
 */

import { db } from "./db";
import { currentUser } from "./session";
import { revalidatePath } from "./revalidate";
import { redirect } from "next/navigation";

export async function reportError(input: {
  message: string;
  digest?: string;
  path?: string;
  userAgent?: string;
}): Promise<void> {
  try {
    const user = await currentUser().catch(() => null);
    await db.appError.create({
      data: {
        message: String(input.message ?? "").slice(0, 800) || "unknown",
        digest: input.digest ?? null,
        path: (input.path ?? "").slice(0, 300) || null,
        userId: user?.id ?? null,
        role: user?.role ?? null,
        userAgent: (input.userAgent ?? "").slice(0, 300) || null,
      },
    });
  } catch (e) {
    console.error("[reportError]", e instanceof Error ? e.message : e);
  }
}

export async function markErrorSeen(fd: FormData) {
  const user = await currentUser();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  const id = String(fd.get("id") ?? "");
  await db.appError.updateMany({ where: { id }, data: { seenAt: new Date() } });
  revalidatePath("/admin/errors");
  redirect("/admin/errors?done=seen");
}
