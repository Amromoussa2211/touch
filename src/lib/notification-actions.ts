"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { currentUser } from "./session";
import { markAllNotificationsRead } from "./notifications";

/** the "علّمي الكل كمقروء" button */
export async function markAllRead() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  await markAllNotificationsRead(user.id);
  revalidatePath("/notifications");
  redirect("/notifications");
}
