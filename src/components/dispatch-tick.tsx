"use client";

import { useEffect } from "react";

/**
 * Nudges the reminder dispatcher from the app itself, once every five minutes
 * per browser, so reminders still go out when no scheduler is reaching us. It
 * sends nothing: the server decides, claims, and throttles.
 */
export function DispatchTick() {
  useEffect(() => {
    try {
      const last = Number(localStorage.getItem("touch_dispatch_tick") ?? "0");
      if (Date.now() - last < 5 * 60 * 1000) return;
      localStorage.setItem("touch_dispatch_tick", String(Date.now()));
      void fetch("/api/jobs/tick", { method: "POST", keepalive: true }).catch(() => {});
    } catch {
      // private mode, no storage: the cron still runs
    }
  }, []);
  return null;
}
