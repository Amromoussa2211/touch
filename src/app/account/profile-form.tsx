"use client";

import { completeSignup } from "@/lib/auth-actions";
import { AvatarPicker } from "@/components/avatar-picker";
import { T } from "@/components/t";

/**
 * Her name, her photo and her area. The save posts to the action that creates an
 * account (it writes the same three fields), switched by the intent field, so the
 * deployment gains no server action for this screen.
 */
export function CustomerProfileForm({
  name,
  district,
  avatarUrl,
  areas,
  error,
}: {
  name: string;
  district: string;
  avatarUrl?: string | null;
  /** the areas her market offers, from the same list the signup step and the filter read */
  areas: string[];
  error?: string;
}) {
  // an area saved before this list existed (an admin-typed one) stays visible and stays
  // hers to keep, instead of vanishing from the screen she is editing
  const options: string[] = district && !areas.includes(district) ? [district, ...areas] : areas;
  const current = district || options[0];

  return (
    <form action={completeSignup} className="px-[22px] pt-3">
      <input type="hidden" name="intent" value="edit-profile" />

      <div className="rounded-2xl bg-card p-3 shadow-soft">
        <span className="text-[13px] font-bold text-soft"><T ar="صورتك" /></span>
        <div className="mt-2">
          <AvatarPicker initial={avatarUrl ?? null} />
        </div>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <label className="block">
          <span className="text-[13px] font-bold text-soft"><T ar="اسمك" /></span>
          <input
            name="name"
            defaultValue={name}
            placeholder="الاسم بالكامل"
            className="mt-1 h-[46px] w-full rounded-xl border border-line bg-card px-3 text-[14px] font-bold text-ink outline-none focus:border-rose"
          />
        </label>
        {error === "name" ? (
          <div className="mt-1 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">
            <T ar="اكتبي اسمك (3 حروف على الأقل)" />
          </div>
        ) : null}

        <span className="mt-3 block text-[13px] font-bold text-soft"><T ar="منطقتك" /></span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {options.map((d) => (
            <label key={d} className="cursor-pointer">
              <input type="radio" name="district" value={d} defaultChecked={current === d} className="peer sr-only" />
              <span className="flex h-[34px] items-center rounded-full border border-line bg-card px-3 text-[13px] font-bold text-soft peer-checked:border-ink peer-checked:bg-sel peer-checked:text-selfg">
                <T ar={d} />
              </span>
            </label>
          ))}
        </div>
        {error === "area" ? (
          <div className="mt-1 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">
            <T ar="اختاري منطقتك من اللي تحت" />
          </div>
        ) : null}
        <p className="mt-2 text-[13px] font-semibold leading-relaxed text-muted">
          <T ar="المنطقة بتحدد الصالونات اللي بنقترحها عليكي والمسافات." />
        </p>
      </div>

      <button className="mt-4 flex h-[52px] w-full items-center justify-center rounded-2xl grad-rose font-kufi text-[14.5px] font-bold text-white">
        <T ar="حفظ التعديلات" />
      </button>
    </form>
  );
}
