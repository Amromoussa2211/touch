"use client";

import { useActionState, useState } from "react";
import { saveGalleryPhotos } from "@/lib/owner-actions";
import type { FormState } from "@/lib/admin-crud";
import { PhotoInput } from "@/components/photo-input";
import { T } from "@/components/t";

/**
 * Her gallery, in the order it plays.
 *
 * The cover is a separate field and always the first frame, so this list is what follows it.
 * A stylist adds a photo from her phone and sees it land in the strip straight away; the
 * arrows move it, the ✕ takes it out, and nothing is stored until she saves.
 *
 * Taking a photo out is the one thing here that cannot be undone: the bytes go with it. So the
 * save asks once, by name of what she is about to lose, before the form is sent.
 */
export function GalleryEditor({ photos, max = 8 }: { photos: string[]; max?: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGalleryPhotos, {});
  const [list, setList] = useState<string[]>(() => photos.filter(Boolean).slice(0, max));
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  // what this save would take off her page: a mis-tap on a phone is easy, the delete is not
  const removed = photos.filter((p) => p && !list.includes(p));

  const move = (i: number, step: number) =>
    setList((l) => {
      const j = i + step;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <form action={action} className="space-y-2 rounded-2xl bg-card p-3 shadow-soft">
      <div className="flex items-baseline justify-between">
        <div className="text-[13px] font-bold"><T ar="صور الصفحة" /></div>
        <span dir="ltr" className="num text-[13px] font-bold text-muted">
          {list.length} / {max}
        </span>
      </div>
      <p className="text-[13px] font-semibold text-muted">
        <T ar="أول صورة هي اللي تظهر الأول، والباقي الصفحة بتقلب عليهم لوحدها. الترتيب اللي تحت هو الترتيب اللي الزايرة بتظهر بيه." />
      </p>

      {list.length ? (
        <ul dir="ltr" className="flex gap-2 overflow-x-auto pb-1">
          {list.map((p, i) => (
            <li key={p + i} className="shrink-0">
              <div className="relative h-[76px] w-[64px] overflow-hidden rounded-xl bg-blush">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setList((l) => l.filter((_, k) => k !== i))}
                  aria-label="حذف الصورة"
                  className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-[13px] font-bold text-white"
                >
                  ✕
                </button>
                <span className="num absolute right-1 top-1 rounded bg-black/45 px-1 text-[11px] font-bold text-white">{i + 1}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="قدّميها"
                  className="h-7 w-7 rounded-lg bg-blush text-[13px] font-bold text-ink2 disabled:opacity-35"
                >
                  ›
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === list.length - 1}
                  aria-label="أخّريها"
                  className="h-7 w-7 rounded-lg bg-blush text-[13px] font-bold text-ink2 disabled:opacity-35"
                >
                  ‹
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-blush px-2.5 py-2 text-[13px] font-semibold text-muted">
          <T ar="لسه مفيش صور. أول ما تضيفي صورتين، الصفحة بتقلب عليهم لوحدها." />
        </p>
      )}

      {list.length < max ? (
        <PhotoInput
          value={draft}
          onChange={(url) => {
            if (!url) return;
            setList((l) => (l.includes(url) ? l : [...l, url].slice(0, max)));
            setDraft("");
          }}
          label={<T ar="أضيفي صورة" />}
          hint={<T ar="من معرض الموبايل أو الكاميرا. تقدري تضيفي أكتر من صورة، واحدة ورا التانية." />}
        />
      ) : null}

      <input type="hidden" name="photos" value={JSON.stringify(list)} />
      {state.errors?.photos ? <p className="text-[13px] font-bold text-danger">{state.errors.photos}</p> : null}
      {state.ok ? <p className="text-[13px] font-bold text-ok"><T ar="الصور اتسجلت" /></p> : null}
      {asking ? (
        <div className="space-y-2 rounded-xl bg-blush p-2.5">
          <p className="text-[13px] font-bold text-ink2">
            {removed.length === 1 ? (
              <T ar="هتشيلي صورة من صفحتك، وهتتمسح من المخزن خالص — مش هينفع ترجعيها." />
            ) : (
              <T ar={`هتشيلي ${removed.length} صور من صفحتك، وهتتمسح من المخزن خالص — مش هينفع ترجعيها.`} />
            )}
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 flex-1 rounded-xl grad-rose text-[13px] font-bold text-white disabled:opacity-60"
            >
              {pending ? <T ar="بيتحفظ…" /> : <T ar="أيوه، امسحيها" />}
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              className="h-10 flex-1 rounded-xl bg-card text-[13px] font-bold text-ink2 shadow-soft"
            >
              <T ar="رجوع" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type={removed.length ? "button" : "submit"}
          onClick={removed.length ? () => setAsking(true) : undefined}
          disabled={pending}
          className="h-10 w-full rounded-xl grad-rose text-[13px] font-bold text-white disabled:opacity-60"
        >
          {pending ? <T ar="بيتحفظ…" /> : <T ar="حفظ الصور" />}
        </button>
      )}
    </form>
  );
}
