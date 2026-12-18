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

/**
 * Anything typed and not yet sent. A reload is cheap on a page being read and expensive on
 * a page being filled: it throws away the name, the phone number, the bio. So the reload is
 * only taken on a page with nothing in it, and a page with typed input keeps its error
 * screen and its data instead.
 */
let typed = false;

export function noteTyping(): void {
  typed = true;
}

export function forgetTyping(): void {
  typed = false;
}

function domHasInput(): boolean {
  try {
    const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
    for (const f of Array.from(fields)) {
      if (f instanceof HTMLInputElement) {
        const t = f.type;
        if (t === "hidden" || t === "submit" || t === "button" || t === "reset") continue;
        if ((t === "checkbox" || t === "radio") && f.checked !== f.defaultChecked) return true;
        if (t === "file" && f.files && f.files.length > 0) return true;
        if (t !== "checkbox" && t !== "radio" && t !== "file" && f.value && f.value !== f.defaultValue) return true;
      } else if (f instanceof HTMLTextAreaElement) {
        if (f.value && f.value !== f.defaultValue) return true;
      } else if (f instanceof HTMLSelectElement) {
        const first = Array.from(f.options).find((o) => o.defaultSelected);
        if (f.value && f.value !== (first?.value ?? "")) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function hasUnsavedInput(): boolean {
  return typed || domHasInput();
}

/** Reload once for a failed chunk. Returns false when a reload was already tried just now. */
export function reloadOnceForChunk(key: string): boolean {
  // a page someone is filling in keeps what she typed, even at the cost of the error screen
  if (hasUnsavedInput()) return false;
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
