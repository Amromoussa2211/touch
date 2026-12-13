"use client";

import { useActionState, useState } from "react";
import { T } from "@/components/t";
import { createService, createStaff, updateService, updateStaff, type FormState } from "@/lib/admin-crud";

const PHOTOS = ["/photos/team1.jpg", "/photos/team2.jpg", "/photos/team3.jpg", "/photos/team4.jpg", "/photos/team5.jpg", "/photos/team6.jpg", "/photos/salma.jpg"];
const input =
  "mt-1 h-[42px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-[13px] font-semibold text-white outline-none placeholder:text-white/35 focus:border-rose";
const err = "mt-1 block rounded-lg bg-dangerdeep/40 px-2 py-1 text-[13px] font-bold text-dangeron";

function Row({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="mt-2.5 block">
      <span className="text-[13px] font-bold text-white/70">{label}</span>
      {children}
      {error ? <span className={err}>{error}</span> : null}
    </label>
  );
}

export function StaffForm({ salonId, mode = "new", row }: { salonId: string; mode?: "new" | "edit"; row?: any }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "new" ? createStaff : updateStaff, {});
  const [photo, setPhoto] = useState(row?.photo ?? "");
  const e = state.errors ?? {};
  return (
    <form action={action} className="mt-3 rounded-2xl bg-white/[.06] p-3">
      <input type="hidden" name="salonId" value={salonId} />
      {row?.id ? <input type="hidden" name="id" value={row.id} /> : null}
      <input type="hidden" name="staffPhoto" value={photo} />
      <div className="grid grid-cols-2 gap-2">
        <Row label="الاسم (عربي)" error={e.staffName}>
          <input name="staffName" defaultValue={row?.name} placeholder="سارة فتحي" className={input} />
        </Row>
        <Row label="الاسم بالإنجليزي" error={e.staffNameEn}>
          <input name="staffNameEn" defaultValue={row?.nameEn} placeholder="Sara Fathy" className={input} dir="ltr" />
        </Row>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Row label="التخصص" error={e.staffTitle}>
          <input name="staffTitle" defaultValue={row?.title} placeholder="رموش" className={input} />
        </Row>
        <Row label="التخصص بالإنجليزي">
          <input name="staffTitleEn" defaultValue={row?.titleEn} placeholder="Lashes" className={input} dir="ltr" />
        </Row>
      </div>
      <div className="mt-2.5">
        <span className="text-[13px] font-bold text-white/70"><T ar="الصورة" /></span>
        {e.staffPhoto ? <span className={err}>{e.staffPhoto}</span> : null}
        <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1">
          {PHOTOS.map((p) => (
            <button key={p} type="button" onClick={() => setPhoto(p)} className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 ${photo === p ? "border-rose" : "border-white/15"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
              {photo === p ? <span className="absolute inset-0 grid place-items-center bg-black/35 text-white">✓</span> : null}
            </button>
          ))}
        </div>
      </div>
      {e.form ? <div className={err}>{e.form}</div> : null}
      {state.ok ? <div className="mt-2 rounded-lg bg-okdeep/30 px-2 py-1 text-[13px] font-bold text-okon"><T ar="اتحفظ ✓" /></div> : null}
      <button type="submit" disabled={pending} className="mt-3 h-[42px] w-full rounded-xl grad-rose text-[13px] font-bold text-white disabled:opacity-50">
        {pending ? <T ar="بيتحفظ…" /> : mode === "new" ? <T ar="إضافة الكوافيرة" /> : <T ar="حفظ" />}
      </button>
    </form>
  );
}

export function ServiceForm({ salonId, mode = "new", row }: { salonId: string; mode?: "new" | "edit"; row?: any }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "new" ? createService : updateService, {});
  const e = state.errors ?? {};
  return (
    <form action={action} className="mt-3 rounded-2xl bg-white/[.06] p-3">
      <input type="hidden" name="salonId" value={salonId} />
      {row?.id ? <input type="hidden" name="id" value={row.id} /> : null}
      <div className="grid grid-cols-2 gap-2">
        <Row label="اسم الخدمة (عربي)" error={e.svcName}>
          <input name="svcName" defaultValue={row?.name} placeholder="مانيكير جل" className={input} />
        </Row>
        <Row label="الاسم بالإنجليزي" error={e.svcNameEn}>
          <input name="svcNameEn" defaultValue={row?.nameEn} placeholder="Gel manicure" className={input} dir="ltr" />
        </Row>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Row label="السعر (ج.م)" error={e.svcPrice}>
          <input name="svcPrice" defaultValue={row ? row.price / 100 : ""} inputMode="decimal" placeholder="350" className={input} dir="ltr" />
        </Row>
        <Row label="المدة (دقيقة)" error={e.svcMin}>
          <input name="svcMin" defaultValue={row?.durationMin} inputMode="numeric" placeholder="60" className={input} dir="ltr" />
        </Row>
        <Row label="القسم" error={e.svcCat}>
          <select name="svcCat" defaultValue={row?.category ?? "NAILS"} className={input}>
            <option value="NAILS">أظافر</option>
            <option value="LASHES">رموش</option>
            <option value="HAIR">شعر</option>
            <option value="MAKEUP">مكياج</option>
            <option value="SPA">سبا</option>
          </select>
        </Row>
      </div>
      <Row label="ملاحظة (اختياري)">
        <input name="svcNote" defaultValue={row?.note} placeholder="مع تنظيف الجلد" className={input} />
      </Row>
      {e.form ? <div className={err}>{e.form}</div> : null}
      {state.ok ? <div className="mt-2 rounded-lg bg-okdeep/30 px-2 py-1 text-[13px] font-bold text-okon"><T ar="اتحفظ ✓" /></div> : null}
      <button type="submit" disabled={pending} className="mt-3 h-[42px] w-full rounded-xl grad-rose text-[13px] font-bold text-white disabled:opacity-50">
        {pending ? <T ar="بيتحفظ…" /> : mode === "new" ? <T ar="إضافة الخدمة" /> : <T ar="حفظ" />}
      </button>
    </form>
  );
}
