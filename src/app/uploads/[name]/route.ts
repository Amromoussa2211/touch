import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG } from "@/lib/config";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/**
 * Serves stylist photos from the upload folder.
 * A plain file in public/ is only served if it existed at build time, so uploads need this route.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const safe = /^[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(name);
  if (!safe) return new NextResponse("not found", { status: 404 });

  try {
    const file = await readFile(path.join(process.cwd(), CONFIG.uploadDir, name));
    const ext = name.split(".").pop() as string;
    return new NextResponse(new Uint8Array(file), {
      headers: { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": "public, max-age=3600" },
    });
  } catch {
    return new NextResponse("not found", { status: 404 });
  }
}
