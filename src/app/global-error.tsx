"use client";

import { useEffect } from "react";
import { sendErrorBeacon } from "@/lib/report-beacon";

/** The last resort: the root layout itself failed, so this file carries its own html. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    sendErrorBeacon({
      message: error.message,
      digest: error.digest,
      path: typeof window === "undefined" ? undefined : window.location.pathname,
    });
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body style={{ margin: 0, background: "#FAF8FF", color: "#3A2229", fontFamily: "system-ui, Tahoma, sans-serif" }}>
        <div style={{ maxWidth: 430, margin: "0 auto", padding: "64px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 40 }}>🦋</div>
          <h1 style={{ fontSize: 19, margin: "16px 0 8px" }}>حصلت مشكلة في التطبيق</h1>
          <p style={{ fontSize: 14, color: "#9A8288", margin: "0 0 24px" }}>
            الصفحة مكمّلتش. جرّبي تاني، ولو المشكلة فضلت كلمينا على واتساب من صفحة حسابك.
          </p>
          <button
            onClick={reset}
            style={{ width: "100%", height: 44, borderRadius: 12, border: 0, background: "#7C4DFF", color: "#fff", fontSize: 15, fontWeight: 700 }}
          >
            جرّبي تاني
          </button>
          {error.digest ? <p style={{ fontSize: 11, color: "#9A8288", marginTop: 16 }}>كود المشكلة {error.digest}</p> : null}
        </div>
      </body>
    </html>
  );
}
