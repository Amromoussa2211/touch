import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { cookies } from "next/headers";
import { putImagePair, storageConfigured } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/** Photo upload for stylist profiles and the shop. Supabase Storage in production, disk locally. */
export async function POST(req: NextRequest) {
  const user = await currentUser();
  // the signup flow picks its photo before the account exists: allow the pending-signup step too
  const pending = (await cookies()).get("touch_pending_phone")?.value;
  if (!user && !pending) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "bad-form" }, { status: 400 });
  }

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  // the browser also sends a small copy of each photo for the header; older callers send none
  const thumbs = form.getAll("thumbs").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: "no-files" }, { status: 400 });
  if (files.length > 6) return NextResponse.json({ error: "too-many" }, { status: 400 });

  // the small copies go to storage the same way the full photos do, so they answer to the
  // same rules: a caller cannot park an oversized file or a non-image under a "-sm" name
  if (thumbs.length > files.length) return NextResponse.json({ error: "too-many" }, { status: 400 });
  for (const f of [...files, ...thumbs]) {
    if (!ALLOWED.includes(f.type)) return NextResponse.json({ error: "type" }, { status: 400 });
    if (f.size > MAX_BYTES) return NextResponse.json({ error: "size" }, { status: 400 });
  }

  try {
    const urls: string[] = [];
    const small: (string | null)[] = [];
    for (let i = 0; i < files.length; i++) {
      const pair = await putImagePair(files[i], thumbs[i] ?? null);
      urls.push(pair.url);
      small.push(pair.thumb);
    }
    return NextResponse.json({ urls, thumbs: small, storage: storageConfigured() ? "supabase" : "disk" });
  } catch (err) {
    console.error("upload failed", err);
    return NextResponse.json({ error: "storage", detail: String(err).slice(0, 200) }, { status: 500 });
  }
}
