"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "./revalidate";
import { currentUser } from "./session";
import { clearReadNotifications, markAllNotificationsRead } from "./notifications";

/** the "علّمي الكل كمقروء" button */
export async function markAllRead() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  await markAllNotificationsRead(user.id);
  revalidatePath("/notifications");
  redirect("/notifications");
}

/** the "امسحي المقروء" button: the list stops only growing */
export async function clearRead() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  await clearReadNotifications(user.id);
  revalidatePath("/notifications");
  redirect("/notifications");
}
