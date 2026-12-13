import { revalidatePath as nextRevalidatePath, revalidateTag } from "next/cache";

/**
 * Every mutation in the app already names the paths a customer can see; the
 * shared salon reads are cached under one tag, so the same call drops it. Owners
 * still see their own edit the moment they save, and no cached page can serve a
 * price that has already changed.
 */
export function revalidatePath(path: string) {
  nextRevalidatePath(path);
  revalidateTag("salons");
}
