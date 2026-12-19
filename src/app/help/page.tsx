import Link from "next/link";
import { T } from "@/components/t";
import { supportLink } from "@/lib/whatsapp";
import { reportProblem } from "@/lib/error-actions";
import { getMoney, pct } from "@/lib/money-settings";

export const dynamic = "force-dynamic";

/**
 * The help centre: the questions people actually ask, in two columns of the same page,
 * one for whoever is booking and one for whoever owns the salon. Public on purpose, so a
 * link can be sent to someone before they sign in.
 */
const CUSTOMER: { q: string; a: string }[] = [
  { q: "إزاي أحجز موعد؟", a: "اختاري الصالون، بعدين الخدمة، بعدين الوقت المتاح. الحجز بيتبعت طلب للصالون ويفضل «بانتظار الرد» لحد ١٢ ساعة أو لحد ساعتين قبل الميعاد — الأقرب فيهم. لو محدش رد في الوقت ده، الطلب بيتلغي تلقائي والموعد بيرجع للصالون، وبيوصلك إشعار." },
  { q: "ألغي أو أأجل الحجز؟", a: "من صفحة حجوزاتي: التأجيل والإلغاء متاحين لحد ساعتين قبل الموعد. بعد كده الصالون مش ملزم يقبل التغيير، وممكن يتسجل عدم حضور." },
  { q: "أدفع إزاي؟", a: "الدفع في الصالون نفسه. التطبيق بيحسب ويحفظ الحجز بس، ومفيش دفع أونلاين لسه." },
  { q: "نقاط الولاء؟", a: "كل زيارة مدفوعة بتتحسب طابع على كارت الولاء. لما الكارت يكمل، بيتحول لمكافأة تقدر تستخدمها في الزيارة اللي بعدها. الطوابع والمكافأة بتظهر في صفحة الولاء وبيوصلك إشعار بكل واحدة." },
  { q: "كتبت تقييم ومش لاقياه؟", a: "لو التقييم اتخفي، هيظهر في صفحة تقييماتي ومعاه سبب الإخفاء مكتوب. لو شايفة إن السبب مش صح، كلمينا." },
  { q: "أغيّر رقمي أو أمسح حسابي؟", a: "من صفحة حسابي. تغيير الرقم بيطلب تأكيد بكود على الرقم الجديد. قفل الحساب بيقفل الدخول وبيمنع أي حجز جديد، واسمك ورقمك بيتشالوا من العرض — لكن الحجوزات وسجل الفلوس بيفضلوا في سجلات الصالون والمنصة، لأنها سجلات مالية." },
];

const SALON: { q: string; a: string }[] = [
  { q: "أظبط مواعيد العمل؟", a: "من صفحة الصالون: أيام الأسبوع، بداية ونهاية اليوم، والاستراحات. أي يوم مقفول مش هيظهر للعميل كوقت متاح." },
  { q: "الحجز لسه معلّق؟", a: "الحجز بيتأكد لما تقبليه من شاشة الحجوزات. لو ما اتأكدش في المدة المحددة، بيرجع للعميل تلقائي." },
  { q: "الاشتراك والفواتير؟", a: "فاتورة كل دورة بتظهر في صفحة الفواتير، ومعاها عمولة الحجوزات: {pct}% على الحجوزات المدفوعة بالكارت بس، والكاش من غير عمولة. وقف الاشتراك مش بيخفي الصالون من البحث أوتوماتيك؛ الإدارة هي اللي بتوقف الصفحة أو تخفيها، وبيوصلك إشعار بالسبب." },
  { q: "إضافة صور للمنتجات؟", a: "من صفحة المتجر. الصورة بترفع عادي وبتشوفيها على شاشتك مكتوب عليها «قيد المراجعة»، لكنها مش بتظهر للعملاء غير لما الإدارة توافق عليها. لو اترفضت بيوصلك سبب الرفض مكتوب، وتقدري ترفعي صورة تانية. الصور اللي منشورة قبل كده مابتتأثرش." },
  { q: "تقييم وحش على الصالون؟", a: "التقييمات بتظهر زي ما العميل كتبها. لو فيها إساءة أو كلام خارج الموضوع، بلّغنا وهنراجعها — الإخفاء بيحتاج سبب مكتوب وبيوصل للعميل." },
];

function Section({ title, sub, items, vars }: { title: string; sub: string; items: { q: string; a: string }[]; vars?: Record<string, string | number> }) {
  return (
    <section className="mt-4">
      <h2 className="font-kufi text-[16px] font-bold"><T ar={title} /></h2>
      <div className="mt-1 text-[12px] font-semibold text-muted"><T ar={sub} /></div>
      <div className="mt-2 space-y-1.5">
        {items.map((it) => (
          <details key={it.q} className="rounded-2xl bg-card p-3 shadow-soft">
            <summary className="cursor-pointer text-[13px] font-bold text-ink"><T ar={it.q} /></summary>
            <p className="mt-1.5 text-[13px] font-semibold leading-relaxed text-ink2"><T ar={it.a} vars={vars} /></p>
          </details>
        ))}
      </div>
    </section>
  );
}

export default async function HelpPage({ searchParams }: { searchParams: Promise<{ reported?: string }> }) {
  const sp = await searchParams;
  const money = await getMoney();
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[18px] pb-12 pt-4">
      <div className="flex items-center justify-between">
        <Link href="/" className="grid tap44 h-9 w-9 place-items-center rounded-full bg-card text-ink shadow-soft">‹</Link>
        <span className="rounded-full bg-blush px-2.5 py-1 text-[11px] font-bold text-rosedeep"><T ar="مساعدة" /></span>
      </div>

      <h1 className="mt-3 font-kufi text-[19px] font-bold"><T ar="مركز المساعدة" /></h1>
      <p className="mt-1 text-[13px] font-semibold text-muted"><T ar="أقصر إجابات لأكتر الأسئلة اللي بتتكرر — للعميل وللصالون." /></p>

      <Section title="للعميل" sub="حجز، إلغاء، ولاء، وحساب" items={CUSTOMER} />
      <Section title="للصالون" sub="مواعيد، حجوزات، اشتراك، وتقييمات" items={SALON} vars={{ pct: pct(money.commissionSalon) }} />

      <div className="mt-4 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="لو المشكلة مش هنا" /></div>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink2">
          <T ar="كلمنا على واتساب وهنرد عليك في نفس يوم العمل. لو المشكلة عن حجز معيّن، اكتب رقم الحجز في أول رسالة." />
        </p>
        <a href={supportLink("محتاج مساعدة في Touch")} target="_blank" rel="noreferrer"
          className="mt-2 grid h-10 w-full place-items-center rounded-xl bg-sel text-selfg text-[13px] font-bold">
          <T ar="واتساب الدعم" />
        </a>
        {sp.reported === "1" ? (
          <div className="mt-2 rounded-xl bg-oksoft px-2.5 py-2 text-[13px] font-bold text-ok"><T ar="وصلتنا ✓ — هنراجعها وبنرد عليك." /></div>
        ) : null}
        {sp.reported === "short" ? (
          <div className="mt-2 rounded-xl bg-warnsoft px-2.5 py-2 text-[12px] font-bold text-ink"><T ar="اكتبي وصف أطول شوية للمشكلة." /></div>
        ) : null}
        <form action={reportProblem} className="mt-2 space-y-1.5">
          <input name="where" placeholder="اسم الصفحة اللي فيها المشكلة" className="h-10 w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold text-ink outline-none" />
          <textarea name="message" required rows={3} placeholder="اكتبي اللي حصل بالتفصيل" className="w-full rounded-xl border border-line bg-card px-3 py-2 text-[13px] font-semibold text-ink outline-none" />
          <button className="h-10 w-full rounded-xl bg-sel text-selfg text-[13px] font-bold"><T ar="ابعتي المشكلة" /></button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Link href="/account" className="rounded-xl bg-blush px-3 py-1.5 text-[12px] font-bold text-rosedeep"><T ar="حسابي" /></Link>
          <Link href="/terms" className="rounded-xl bg-blush px-3 py-1.5 text-[12px] font-bold text-rosedeep"><T ar="الشروط" /></Link>
          <Link href="/privacy" className="rounded-xl bg-blush px-3 py-1.5 text-[12px] font-bold text-rosedeep"><T ar="الخصوصية" /></Link>
        </div>
      </div>
    </div>
  );
}
