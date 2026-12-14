"use client";

import { useActionState } from "react";
import { addTeamMember } from "@/lib/owner-actions";
import type { FormState } from "@/lib/admin-crud";
import { T } from "@/components/t";

const field = "h-[42px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-bold text-ink placeholder:font-semibold placeholder:text-soft outline-none";

export function TeamForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addTeamMember, {});
  return (
    <form action={action} className="space-y-2 rounded-2xl bg-card p-3 shadow-soft">
      <div className="text-[13px] font-bold"><T ar="ضيفي عضوة للفريق" /></div>
      <input name="name" placeholder="اسمها" className={field} />
      {state.errors?.name ? <div className="text-[13px] font-bold text-danger">{state.errors.name}</div> : null}
      <input name="phone" inputMode="numeric" dir="ltr" placeholder="01xxxxxxxxx" className={`${field} num`} />
      {state.errors?.phone ? <div className="text-[13px] font-bold text-danger">{state.errors.phone}</div> : null}
      <button
        disabled={pending}
        className={`flex h-[42px] w-full items-center justify-center rounded-xl text-[13px] font-bold ${pending ? "bg-sheets text-soft" : "grad-rose text-white"}`}
      >
        {pending ? <T ar="بنضيف…" /> : <T ar="ضيفيها للفريق" />}
      </button>
      {state.ok ? <div className="text-[13px] font-bold text-ok"><T ar="بقت في فريقك ✓ — تقدر تدخل برقمها وتتزار عندك" /></div> : null}
      <div className="text-[13px] font-semibold leading-relaxed text-soft">
        <T ar="بتدخل برقم موبايلها على التطبيق كعميلة، وبتظهر في صفحتك كعضوة فريق تقدر تتزار. ملهاش صفحة خاصة بيها، والصفحة دي لوحدها اللي بتظهر فيها." />
      </div>
    </form>
  );
}
