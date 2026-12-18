"use client";

import { useEffect } from "react";
import { isStaleChunk, reloadOnceForChunk } from "@/lib/chunk-reload";

/**
 * Catches a failed chunk that never reached an error boundary, such as a navigation that
 * could not fetch the next screen's JavaScript. One reload onto the new build; a second
 * failure inside the window is left alone, so a real outage cannot reload forever.
 */
export function StaleChunkGuard() {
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
