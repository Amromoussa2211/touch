"use client";

import { useEffect } from "react";
import { toAsciiDigits } from "@/lib/phone";

/**
 * Arabic-Indic digits typed into a number field become ASCII as they arrive.
 *
 * A phone number entered on an Arabic keyboard comes in as ٠١٠٠٠٠٠٠٠٠, and everything
 * that reads it counts in ASCII digits, so it was refused and no code was sent. The server
 * converts whatever it receives (lib/phone.ts), and this makes the field show the number
 * the way it will be stored, as it is typed or pasted.
 *
 * It listens on the document rather than on each field: every number field in the app is
 * covered by the same rule, including the OTP boxes and any field added later. Fields that
 * React holds in state normalise in their own setter, because a value written straight into
 * a controlled input is what React overwrites on the next render.
 */
export function DigitNormalizer() {
  useEffect(() => {
    const onInput = (event: Event) => {
      const el = event.target as HTMLInputElement | null;
      if (!el || el.tagName !== "INPUT") return;
      const numeric = el.inputMode === "numeric" || el.inputMode === "tel" || el.type === "tel" || el.type === "number";
      if (!numeric) return;
      const next = toAsciiDigits(el.value);
      if (next === el.value) return;
      const { selectionStart, selectionEnd } = el;
      el.value = next;
      if (selectionStart !== null && selectionEnd !== null) {
        try {
          el.setSelectionRange(selectionStart, selectionEnd);
        } catch {
          /* a number input has no selection to set, and the digits are what matter */
        }
      }
    };
    document.addEventListener("input", onInput, true);
    return () => document.removeEventListener("input", onInput, true);
  }, []);
  return null;
}
