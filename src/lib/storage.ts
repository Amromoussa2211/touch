/**
 * Where uploaded photos live.
 *
 * In production the app runs on Vercel, whose filesystem is read-only, so files
 * go to Supabase Storage and we hand back the public URL. Locally (no Supabase
 * env) we keep writing to public/uploads so `npm run dev` still works.
 *
 * Env:
 *   SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)   e.g. https://<ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY                    server-only key, never sent to the browser
 *   SUPABASE_BUCKET                              optional, defaults to "uploads"
 */
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { CONFIG } from "@/lib/config";
import { smallVariant } from "@/lib/photo-urls";

const URL_BASE = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_KEY ?? "";
export const BUCKET = process.env.SUPABASE_BUCKET ?? process.env.SUPABASE_STORAGE_BUCKET ?? "uploads";

export function storageConfigured(): boolean {
  return Boolean(URL_BASE && SERVICE_KEY);
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function authHeaders(extra: Record<string, string> = {}) {
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, ...extra };
}

/** the bucket is created once, as a public bucket, the first time something is uploaded */
async function ensureBucket(): Promise<void> {
  const res = await fetch(`${URL_BASE}/storage/v1/bucket`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 5242880 }),
  });
  // 400/409 means it is already there, which is what we want
  if (!res.ok && res.status !== 400 && res.status !== 409) {
    const body = await res.text().catch(() => "");
    throw new Error(`bucket: ${res.status} ${body.slice(0, 200)}`);
  }
}

async function putToSupabase(file: File): Promise<string> {
  await ensureBucket();
  const name = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${EXT[file.type] ?? "jpg"}`;
  const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": file.type, "x-upsert": "true", "cache-control": "31536000" }),
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`upload: ${res.status} ${body.slice(0, 200)}`);
  }
  return `${URL_BASE}/storage/v1/object/public/${BUCKET}/${name}`;
}

async function putToDisk(file: File): Promise<string> {
  const dir = path.join(process.cwd(), CONFIG.uploadDir);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${EXT[file.type] ?? "jpg"}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${name}`;
}

/** stores one image and returns the URL to save on the record */
export async function putImage(file: File): Promise<string> {
  return storageConfigured() ? putToSupabase(file) : putToDisk(file);
}

async function putToSupabaseAt(file: File, name: string): Promise<string> {
  await ensureBucket();
  const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${name}`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": file.type, "x-upsert": "true", "cache-control": "31536000" }),
    body: Buffer.from(await file.arrayBuffer()),
  });
  if (!res.ok) throw new Error(`upload: ${res.status}`);
  return `${URL_BASE}/storage/v1/object/public/${BUCKET}/${name}`;
}

/**
 * Stores the photo the lightbox shows and, when the browser sent one, the small copy the
 * header plays. They sit next to each other under the same name, so the header URL is
 * derived from the full one rather than stored twice.
 */
export async function putImagePair(file: File, thumb?: File | null): Promise<{ url: string; thumb: string | null }> {
  const url = await putImage(file);
  if (!thumb) return { url, thumb: null };
  const name = smallVariant(url);
  try {
    if (storageConfigured()) {
      const rel = name.slice(name.indexOf(`/object/public/${BUCKET}/`) + `/object/public/${BUCKET}/`.length);
      await putToSupabaseAt(thumb, rel);
    } else {
      const dir = path.join(process.cwd(), CONFIG.uploadDir);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, path.basename(name)), Buffer.from(await thumb.arrayBuffer()));
    }
    return { url, thumb: name };
  } catch (err) {
    // the full photo is already stored: a missing small copy must not fail the upload
    console.error("thumb upload failed", err);
    return { url, thumb: null };
  }
}

/**
 * Deletes an object this app stored. Never touches a stock photo or an outside link, and a
 * failure is logged, not thrown: the row is what matters, the cleanup is housekeeping.
 */
export async function deleteStoredImage(url: string): Promise<boolean> {
  if (!url.startsWith("/uploads/") && !(storageConfigured() && url.startsWith(`${URL_BASE}/storage/v1/object/public/${BUCKET}/`))) return false;
  try {
    if (storageConfigured()) {
      const rel = url.slice(url.indexOf(`/object/public/${BUCKET}/`) + `/object/public/${BUCKET}/`.length);
      for (const name of [rel, rel.replace(/\.(jpe?g|png|webp)$/i, "-sm.$1")]) {
        const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${name}`, { method: "DELETE", headers: authHeaders() });
        if (!res.ok && res.status !== 404) console.error("delete failed", name, res.status);
      }
    } else {
      const dir = path.join(process.cwd(), CONFIG.uploadDir);
      for (const name of [url, smallVariant(url)]) {
        await rm(path.join(dir, path.basename(name)), { force: true });
      }
    }
    return true;
  } catch (err) {
    console.error("delete failed", err);
    return false;
  }
}

/** true for a URL this app produced, on either backend */
export function isStoredImage(url: string): boolean {
  return url.startsWith("/uploads/") || (storageConfigured() && url.startsWith(`${URL_BASE}/storage/v1/object/public/${BUCKET}/`));
}
