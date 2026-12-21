"use client";

import { useActionState, useState } from "react";
import { saveNote } from "@/lib/owner-actions";
import type { FormState } from "@/lib/admin-crud";
import { T } from "@/components/t";

/**
 * The owner's note on a client.
 *
 * It saves where it stands: the box keeps what she wrote, the button says it is saving, and
 * the answer is on the screen — saved, or the reason it was not. Nothing navigates, so a
 * save that did not land can no longer look like one that did.
 */
export function NoteForm({ customerId, initial }: { customerId: string; initial: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveNote, {});
  const [text, setText] = useState(initial);
  const error = state.errors?.note;
  // the ✓ belongs to the words that were saved: once she edits them it is no longer true
  const saved = Boolean(state.ok) && text === (state.values?.text ?? text);

  return (
    <form action={action} className="mt-1.5">
      <input type="hidden" name="customerId" value={customerId} />
      <textarea
        name="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="بتحب الدرجات الهادية · عندها حساسية من…"
        className="w-full resize-none rounded-xl bg-blush p-2.5 text-[13px] font-semibold leading-relaxed outline-none"
      />
      <button
        disabled={pending}
        className="mt-1.5 h-8 w-full rounded-lg bg-sel text-[13px] font-bold text-selfg disabled:opacity-60"
      >
        {pending ? <T ar="بيتحفظ…" /> : <T ar="حفظ الملاحظة" />}
      </button>
      {saved ? (
        <div role="status" data-testid="note-saved" className="mt-1.5 rounded-lg bg-oksoft px-2 py-1.5 text-[13px] font-bold text-ok">
          <T ar="الملاحظة اتحفظت ✓ — هتفضل على ملف العميلة" />
        </div>
      ) : null}
      {error ? (
        <div role="alert" data-testid="note-error" className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1.5 text-[13px] font-bold text-danger">
          {error}
        </div>
      ) : null}
    </form>
  );
}
