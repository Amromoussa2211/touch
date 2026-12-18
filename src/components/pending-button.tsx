"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/**
 * A submit button that shows it is working while its server action runs.
 * The actions on this app take 15-25s against the demo database, and a plain
 * button looks dead for that whole time, so the person taps it again.
 *
 * It also gives up on saying "working" after half a minute: a request that never
 * answers used to spin for ever with no words on it, which is what a hang looks like
 * from the other side of the screen.
 */
export function PendingButton({
  children,
  className = "",
  disabled,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!pending) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), 30_000);
    return () => clearTimeout(t);
  }, [pending]);

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={`${className} ${pending ? "cursor-progress opacity-70" : ""}`}
    >
      {pending ? <Spinner /> : null}
      {children}
      {slow ? (
        <span className="block text-[11px] font-semibold leading-tight opacity-90">
          الشبكة بطيئة — استنى شوية أو حدّثي الصفحة
        </span>
      ) : null}
    </button>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" strokeOpacity=".3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
