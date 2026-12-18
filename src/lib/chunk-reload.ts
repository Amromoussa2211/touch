/**
 * The build changed under an open tab.
 *
 * Every deploy replaces the JavaScript chunks, so a tab loaded on the previous build asks
 * for a file that no longer exists and the screen dies. Nothing is wrong with the app or
 * the person: the right answer is one reload onto the new build, and only a second failure
 * is a real error. The flag is short lived so a genuinely broken build cannot reload forever.
 */

const PATTERNS = [
  /loading chunk/i,
  /loading css chunk/i,
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /chunkloaderror/i,
];

export function isStaleChunk(message?: string | null): boolean {
  if (!message) return false;
  return PATTERNS.some((re) => re.test(message));
}

/** Reload once for a failed chunk. Returns false when a reload was already tried just now. */
export function reloadOnceForChunk(key: string): boolean {
  try {
    const last = Number(sessionStorage.getItem(key) ?? 0);
    if (Date.now() - last < 20000) {
      sessionStorage.removeItem(key);
      return false;
    }
    sessionStorage.setItem(key, String(Date.now()));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
