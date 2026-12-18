"use client";

import { useEffect } from "react";

/**
 * The application was saved, so the draft that kept it alive across a refused submit has done
 * its job and goes away.
 *
 * It is cleared here and not in the form's submit handler: a submit that passes the browser's
 * checks can still be refused by the server, and that refusal is the reason the draft exists.
 * The key carries the account id, so this can only remove the signed-in applicant's own draft.
 */
export function ClearDraft({ scope }: { scope: string }) {
  useEffect(() => {
    try {
      window.localStorage.removeItem(`touch_stylist_draft:${scope}`);
      window.localStorage.removeItem(`touch_salon_draft:${scope}`);
    } catch {
      /* storage blocked: nothing to clear */
    }
  }, [scope]);
  return null;
}
