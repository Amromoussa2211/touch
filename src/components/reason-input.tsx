"use client";

import { forwardRef } from "react";

/**
 * The reason a moderator types before hiding something.
 *
 * The field is required, and the browser's own complaint is in Arabic instead of the
 * browser's language: a hide with no reason is refused here, and the server refuses it
 * too. Without this the field could be left empty and the author was still told a
 * reason had been sent.
 */
export const ReasonInput = forwardRef<HTMLInputElement, {
  className?: string;
  placeholder?: string;
  name?: string;
  label?: string;
}>(function ReasonInput({ className = "", placeholder = "السبب", name = "reason", label = "سبب الإخفاء" }, ref) {
  return (
    <input
      ref={ref}
      name={name}
      required
      minLength={3}
      placeholder={placeholder}
      aria-label={label}
      onInvalid={(e) => e.currentTarget.setCustomValidity("السبب مطلوب — 3 حروف على الأقل")}
      onInput={(e) => e.currentTarget.setCustomValidity("")}
      className={className}
    />
  );
});
