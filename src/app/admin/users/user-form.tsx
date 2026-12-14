"use client";

import { useActionState } from "react";
import { createPlatformUser } from "@/lib/user-actions";
import type { FormState } from "@/lib/admin-crud";
import { T } from "@/components/t";

const ROLES = [
  { v: "CUSTOMER", l: "عميلة" },
  { v: "SALON_OWNER", l: "صاحبة صالون" },
  { v: "INDIVIDUAL", l: "كوافيرة حرة" },
];

const field = "h-[42px] w-full appearance-none rounded-xl bg-white/15 px-3 text-[13px] font-bold text-white placeholder:font-semibold placeholder:text-white/45 outline-none";

export function UserForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createPlatformUser, {});
  return (
    <form action={action} className="mx-[22px] mt-3 space-y-2 rounded-2xl bg-white/[.07] p-3">
      <div className="text-[13px] font-bold"><T ar="ضيفي مستخدمة" /></div>
      <input name="name" placeholder="الاسم" className={field} />
      {state.errors?.name ? <div className="text-[13px] font-bold text-dangeron">{state.errors.name}</div> : null}
      <input name="phone" inputMode="numeric" dir="ltr" placeholder="01xxxxxxxxx" className={`${field} num`} />
      {state.errors?.phone ? <div className="text-[13px] font-bold text-dangeron">{state.errors.phone}</div> : null}
      <div className="relative">
        <select name="role" defaultValue="CUSTOMER" className={field}>
          {ROLES.map((r) => (
            <option key={r.v} value={r.v} className="text-black">
              {r.l}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-white/50">▾</span>
      </div>
      {state.errors?.role ? <div className="text-[13px] font-bold text-dangeron">{state.errors.role}</div> : null}
      <button
        disabled={pending}
        className={`flex h-[42px] w-full items-center justify-center rounded-xl text-[13px] font-bold ${
          pending ? "bg-white/10 text-white/40" : "bg-white/20 text-white"
        }`}
      >
        {pending ? <T ar="بنحفظ…" /> : <T ar="إضافة الحساب" />}
      </button>
      {state.ok ? <div className="text-[13px] font-bold text-okon"><T ar="تمت الإضافة ✓" /></div> : null}
      <div className="text-[13px] font-semibold leading-relaxed text-white/40">
        <T ar="الكوافيرة الحرة بتاخد صفحة خاصة بيها مخفية من البحث لحد ما تضيف خدماتها وتطلب الموافقة، والإدارة توافق عليها. صاحبة الصالون بتحتاج صالون من صفحة الصالونات." />
      </div>
    </form>
  );
}
