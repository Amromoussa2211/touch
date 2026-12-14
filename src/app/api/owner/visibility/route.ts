import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { revalidatePath } from "@/lib/revalidate";

/**
 * The owner's own visibility control, as a plain form POST rather than a server
 * action: a server action is addressed by an id from the current client bundle, so
 * a tab left open across a deploy posts an id the new build does not know and the
 * tap does nothing at all. A route handler is a stable URL, works with JavaScript
 * off, and reads the row back so it cannot fail silently.
 *
 * A salon owner may hide or show her own salon. A freelance stylist may not: she
 * can only ask to be reviewed, because nobody publishes herself into customer
 * search. The admin decides from /admin/requests, and only an APPROVED page is
 * searchable, viewable or bookable.
 */
/** a relative Location keeps the browser on the origin it came from: an absolute
 *  URL built from request.url can switch host (behind a proxy, or 127.0.0.1 vs
 *  localhost) and then the session cookie no longer matches */
function back(path: string) {
  return new Response(null, { status: 303, headers: { location: path } });
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return back("/welcome");

  const form = await request.formData();
  const action = String(form.get("action") ?? "");
  const salon = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (!salon) return back("/owner/card?error=nosalon");

  const card = (q: string) => back(`/owner/card?${q}`);

  // suspension and a rejected page are not hers to lift
  if (salon.isSuspended) return card("error=locked");

  if (salon.type === "INDIVIDUAL") {
    if (action !== "request") return card("error=managed");
    if (salon.status === "PENDING") return card("done=waiting");
    if (salon.status === "APPROVED" && !salon.hiddenFromSearch) return card("error=managed");
    await db.salon.update({ where: { id: salon.id }, data: { status: "PENDING", hiddenFromSearch: true } });
    const after = await db.salon.findUnique({ where: { id: salon.id }, select: { status: true } });
    revalidatePath("/owner/card");
    revalidatePath("/admin/requests");
    revalidatePath("/admin/salons");
    revalidatePath("/search");
    return card(after?.status === "PENDING" ? "done=requested" : "done=failed");
  }

  if (salon.status !== "APPROVED") return card("error=locked");
  const show = action === "show";
  if (action !== "show" && action !== "hide") return card("error=managed");
  await db.salon.update({ where: { id: salon.id }, data: { hiddenFromSearch: !show } });
  const after = await db.salon.findUnique({ where: { id: salon.id }, select: { hiddenFromSearch: true } });
  revalidatePath("/owner/card");
  revalidatePath("/owner");
  revalidatePath("/admin/salons");
  revalidatePath("/search");
  revalidatePath(`/salon/${salon.slug}`);
  return card(after?.hiddenFromSearch === !show ? (show ? "done=shown" : "done=hidden") : "done=failed");
}
