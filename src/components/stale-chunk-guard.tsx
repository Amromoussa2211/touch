"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { forgetTyping, isStaleChunk, noteTyping, reloadOnceForChunk } from "@/lib/chunk-reload";

/**
 * Catches a failed chunk that never reached an error boundary, such as a navigation that
 * could not fetch the next screen's JavaScript. One reload onto the new build; a second
 * failure inside the window is left alone, so a real outage cannot reload forever.
 */
export function StaleChunkGuard() {
  const pathname = usePathname();

  // a new screen starts clean: what was typed on the last one is no longer at risk
  useEffect(() => {
    forgetTyping();
  }, [pathname]);

  // remember that this page has something typed in it, so a reload never eats it
  useEffect(() => {
    const onType = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t instanceof HTMLInputElement) {
        const type = t.type;
        if (type === "checkbox" || type === "radio" || type === "file" || type === "hidden") return;
        if (t.value) noteTyping();
      } else if (t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) {
        noteTyping();
      }
    };
    document.addEventListener("input", onType, true);
    document.addEventListener("change", onType, true);
    return () => {
      document.removeEventListener("input", onType, true);
      document.removeEventListener("change", onType, true);
    };
  }, []);

  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      if (isStaleChunk(e?.message)) reloadOnceForChunk(`touch:chunk:${window.location.pathname}`);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e?.reason as { message?: string } | undefined;
      if (isStaleChunk(reason?.message)) reloadOnceForChunk(`touch:chunk:${window.location.pathname}`);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
