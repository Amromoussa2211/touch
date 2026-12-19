import Link from "next/link";
import { redirect } from "next/navigation";
import { T } from "@/components/t";
import { getSession } from "@/lib/session";
import { acceptConsent } from "@/lib/consent-actions";
import { everAccepted, missingConsents, safeNext } from "@/lib/consent";
import { LEGAL_VERSION } from "@/lib/legal";

export const dynamic = "force-dynamic";

/**
 * The one screen a new version of the terms puts in front of somebody.
 *
 * It says which version this is, what changed for her, and that nothing else about the
 * account moves. The full text is one link away, and one press accepts both texts. It is
 * not a wall: the texts stay readable without accepting, and somebody who has already
 * accepted this version never sees this page.
 */
export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const [missing, before] = await Promise.all([missingConsents(session.userId), everAccepted(session.userId)]);
  // nothing to ask: she accepted this version already, so go where she was going
  if (!missing.length) redirect(next);
  // the heading has to be true for both people who land here: somebody whose text changed,
  // and somebody a salon created at the counter who was never asked at all
  const firstTime = !before;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[22px] pb-12 pt-6">
      <div className="flex items-center justify-between">
        <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-sel text-[15px] font-extrabold text-selfg">T</span>
        <span className="rounded-full bg-blush px-2.5 py-1 text-[11px] font-bold text-rosedeep"><T ar={LEGAL_VERSION} /></span>
      </div>

      <h1 className="mt-4 font-kufi text-[19px] font-bold">
        {firstTime ? <T ar="نأكد موافقتك على الشروط" /> : <T ar="الشروط اتحدثت" />}
      </h1>
      <p className="mt-2 text-[13px] font-semibold leading-relaxed text-ink2">
        {firstTime ? (
          <T ar="حسابك اتعمل من غير ما تسجلي موافقتك بنفسك، فبنسألك هنا مرة واحدة: دي شروط الاستخدام وسياسة الخصوصية اللي بنشتغل بيها، وفيها إن الصور بتراجع قبل ما تظهر، والتذكير قبل الميعاد بيوصلك كإشعار، وتأخر الاشتراك بيتسجل مديونية ومش بيخفي صفحتك من البحث." />
        ) : (
          <T ar="نشرنا نسخة جديدة من شروط الاستخدام وسياسة الخصوصية: الصور بقت بتراجع قبل ما تظهر، والتذكير قبل الميعاد بيوصلك كإشعار في التطبيق وعلى الموبايل لو مفعّلة، وتأخر الاشتراك بيتسجل مديونية ومش بيخفي صفحتك من البحث. النسخة اللي وافقت عليها قبل كده محفوظة على حسابك زي ما هي." />
        )}
      </p>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="اللي بيتغير عليك" /></div>
        <ul className="mt-1 list-inside list-disc space-y-0.5 text-[13px] font-semibold text-muted">
          <li><T ar="مفيش تغيير في حجوزاتك ولا في فلوسك ولا في حسابك." /></li>
          <li><T ar="لو كنت صاحبة صفحة، صورك اللي منشورة قبل كده مابتتأثرش — اللي بيتغير إن أي صورة جديدة بتستنى موافقة الإدارة." /></li>
          <li><T ar="تقدري تقراي النص كامل قبل ما توافقي." /></li>
        </ul>
      </div>

      <div className="mt-3 flex gap-1.5">
        <Link href="/terms" className="flex h-10 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink"><T ar="شروط الاستخدام" /></Link>
        <Link href="/privacy" className="flex h-10 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink"><T ar="سياسة الخصوصية" /></Link>
      </div>

      {sp.error === "save" ? (
        <div className="mt-3 rounded-xl bg-dangersoft px-3 py-2 text-[12px] font-bold text-danger">
          <T ar="الموافقة ماتسجلتش. جرّبي تاني، ولو فضلت زي ما هي كلمي الدعم." />
        </div>
      ) : null}

      <form action={acceptConsent} className="mt-3">
        <input type="hidden" name="next" value={next} />
        <button className="h-11 w-full rounded-xl grad-rose text-[13px] font-bold text-white"><T ar="أوافق على النسخة الجديدة" /></button>
        <p className="mt-1.5 text-center text-[11px] font-semibold text-muted">
          <T ar="الموافقة بتتسجل بالنسخة والتاريخ على حسابك." />
        </p>
      </form>

      <p className="mt-3 text-center text-[11px] font-semibold text-muted">
        <T ar="لو مش عايزة توافقي، حسابك بيفضل زي ما هو — بس الشاشات اللي فيها حجز أو دفع هتفضل مستنية موافقتك." />
      </p>
    </div>
  );
}
