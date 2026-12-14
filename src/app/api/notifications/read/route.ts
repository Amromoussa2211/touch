import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { markNotificationRead } from "@/lib/notifications";

/**
 * Marks one notification read, from the tap that opens it.
 *
 * This is a plain route handler on purpose. A server action here runs inside a
 * React transition and revalidates the list, which is enough to swallow the
 * navigation the tap was supposed to make: the URL stayed on /notifications.
 * A fire-and-forget POST cannot interfere with the browser following the href.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const id = String(body?.id ?? "");
  if (!id) return NextResponse.json({ error: "bad request" }, { status: 400 });

  await markNotificationRead(session.userId, id);
  return NextResponse.json({ ok: true });
}
