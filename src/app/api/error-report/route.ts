import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Where the error screens send what happened. Public on purpose: the screen that broke may
 * belong to nobody signed in yet. It never fails loudly, because the person is already
 * looking at an error and a second one helps no one.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      message?: string;
      digest?: string;
      path?: string;
      userAgent?: string;
    };
    const user = await currentUser().catch(() => null);
    await db.appError.create({
      data: {
        message: String(body.message ?? "").slice(0, 800) || "unknown",
        digest: body.digest ? String(body.digest).slice(0, 200) : null,
        path: body.path ? String(body.path).slice(0, 300) : null,
        userId: user?.id ?? null,
        role: user?.role ?? null,
        userAgent: body.userAgent ? String(body.userAgent).slice(0, 300) : null,
      },
    });
  } catch {
    // a report that cannot be stored is not worth a second error page
  }
  return Response.json({ ok: true });
}
