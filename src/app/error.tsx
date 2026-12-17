"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/error-actions";

/**
 * What a person sees when a screen throws. The app's own voice, in Arabic, with
 * the two things that are actually useful: try again, or go home.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[screen]", error.message);
    // the admin sees it on one screen, not only in a log
    void reportError({
      message: error.message,
      digest: error.digest,
      path: typeof window !== "undefined" ? window.location.pathname : undefined,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    });
  }, [error]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full bg-blush text-[26px]">🦋</div>
      <h1 className="font-kufi text-[19px] font-bold text-ink">حصلت مشكلة والناس اللي بتشتغل هنا اعتذرت</h1>
      <p className="text-[13px] font-semibold text-muted">
        الصفحة دي مكمّلتش. جرّبي تاني، ولو المشكلة فضلت كلمينا على واتساب من صفحة حسابك.
      </p>
      <div className="mt-2 flex w-full flex-col gap-2">
        <button onClick={reset} className="h-11 w-full rounded-xl bg-accent text-[14px] font-bold text-white">
          جرّبي تاني
        </button>
        <a href="/" className="grid h-11 w-full place-items-center rounded-xl border border-line bg-card text-[14px] font-bold text-soft">
          الرئيسية
        </a>
      </div>
      {error.digest ? <div className="num text-[11px] font-semibold text-muted">كود المشكلة {error.digest}</div> : null}
    </div>
  );
}
