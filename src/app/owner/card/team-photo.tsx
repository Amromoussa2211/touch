"use client";

import { useRef, useState } from "react";
import { PhotoInput } from "@/components/photo-input";
import { setTeamMemberPhoto } from "@/lib/owner-actions";
import { TEAM_PHOTOS } from "@/lib/photos";
import { T } from "@/components/t";

/**
 * Her photo, changeable straight from her row: pick from the phone or from the presets and
 * it is saved at once, so there is no second button to find on a phone.
 */
export function TeamPhotoForm({ id, photo, name }: { id: string; photo: string | null; name: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(photo ?? "");
  const [open, setOpen] = useState(false);

  function save(url: string) {
    setValue(url);
    if (hidden.current) hidden.current.value = url;
    setOpen(false);
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={setTeamMemberPhoto} className="mt-1">
      <input type="hidden" name="id" value={id} />
      <input ref={hidden} type="hidden" name="photo" defaultValue={value} />
      {open ? (
        <div className="rounded-xl bg-card2 p-2">
          <PhotoInput value={value} onChange={save} label={<T ar="صورتها" />} hint={<T ar="من الموبايل أو من الصور الجاهزة." />} />
          <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
            {TEAM_PHOTOS.map((p) => (
              <button key={p} type="button" onClick={() => save(p)} className="shrink-0 overflow-hidden rounded-lg border-2 border-transparent">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p} alt="" className="h-10 w-10 object-cover" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setOpen(false)} className="mt-1 text-[13px] font-bold text-soft">
            <T ar="إلغاء" />
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="text-[13px] font-bold text-rosedeep">
          {value ? <T ar="غيّري صورتها" /> : <T ar="ضيفي صورتها" />}
          <span className="sr-only">{name}</span>
        </button>
      )}
    </form>
  );
}
