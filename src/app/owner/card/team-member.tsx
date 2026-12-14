"use client";

import { useState } from "react";
import { PhotoInput } from "@/components/photo-input";
import { updateTeamMember } from "@/lib/owner-actions";
import { TEAM_PHOTOS } from "@/lib/photos";
import { T } from "@/components/t";

/**
 * Her row, editable: the name she shows under, her specialty and her photo. Nothing here
 * is set-once — a value saved at creation comes back in this panel and can be changed or
 * cleared, and the photo can come from the phone or from the presets.
 */
export function TeamMemberEditor({
  id,
  name,
  title,
  photo,
}: {
  id: string;
  name: string;
  title: string;
  photo: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [photoValue, setPhotoValue] = useState(photo ?? "");

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 text-[13px] font-bold text-rosedeep">
        <T ar="تعديل بياناتها" />
      </button>
    );
  }

  return (
    <form action={updateTeamMember} className="mt-1 rounded-xl bg-card2 p-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="photo" value={photoValue} />
      <input
        name="name"
        defaultValue={name}
        placeholder="اسمها"
        className="h-9 w-full rounded-lg border border-line bg-card px-2.5 text-[13px] font-bold text-ink outline-none"
      />
      <input
        name="title"
        defaultValue={title}
        placeholder="تخصصها"
        className="mt-1.5 h-9 w-full rounded-lg border border-line bg-card px-2.5 text-[13px] font-semibold text-ink outline-none"
      />
      <div className="mt-1.5">
        <PhotoInput value={photoValue} onChange={setPhotoValue} label={<T ar="صورتها" />} hint={<T ar="من الموبايل أو من الصور الجاهزة." />} />
      </div>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
        {TEAM_PHOTOS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPhotoValue(p)}
            className={`shrink-0 overflow-hidden rounded-lg border-2 ${photoValue === p ? "border-rose" : "border-transparent"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p} alt="" className="h-10 w-10 object-cover" />
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        <button type="submit" className="h-9 flex-1 rounded-lg grad-rose text-[13px] font-bold text-white">
          <T ar="احفظي" />
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg border border-line bg-card px-3 text-[13px] font-bold text-soft">
          <T ar="إلغاء" />
        </button>
      </div>
    </form>
  );
}
