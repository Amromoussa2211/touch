import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { LEGAL_ENTITY, LEGAL_VERSION, TERMS_SECTIONS } from "@/lib/legal";
import { acceptLegal } from "@/lib/account-actions";
import { longDate, clock } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { getMoney, pct } from "@/lib/money-settings";
import { egpNumber } from "@/lib/money";

export const dynamic = "force-dynamic";

/** the platform's terms. The text is a draft; the version and the consent are real. */
export default async function TermsPage({ searchParams }: { searchParams: Promise<{ accepted?: string }> }) {
  // readable by anyone: these two are what the signup screen and the app store both point
  // at, so a visitor with no session must be able to open them
  const user = await currentUser();
  const locale = await getLocale();
  const money = await getMoney();
  const sp = await searchParams;
  const vars = {
    commission: pct(money.commissionSalon),
    subscription: egpNumber(money.subscriptionSalon),
    trial: money.trialDays,
    delivery: egpNumber(money.deliveryFee),
  };
  const accepted = user
    ? await db.consent.findFirst({ where: { userId: user.id, kind: "TERMS", version: LEGAL_VERSION } })
    : null;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[18px] pb-10 pt-4">
      <div className="flex items-center justify-between">
        <Link href={user ? "/account" : "/welcome"} className="grid tap44 h-9 w-9 place-items-center rounded-full bg-card text-ink shadow-soft">‹</Link>
        <span className="rounded-full bg-blush px-2.5 py-1 text-[11px] font-bold text-rosedeep"><T ar={LEGAL_VERSION} /></span>
      </div>
      <h1 className="mt-3 font-kufi text-[19px] font-bold"><T ar="شروط الاستخدام" /></h1>
      {locale === "en" ? (
        <p className="mt-2 rounded-xl bg-blush px-2.5 py-2 text-[12px] font-semibold leading-relaxed text-ink2">
          The Arabic version of this document is the binding one. The text below is shown in Arabic for that reason.
        </p>
      ) : null}
      <p className="mt-1 text-[12px] font-semibold leading-relaxed text-muted">
        <T ar="Touch (تاتش) · التجمع الخامس، شارع الجزيرة، القاهرة، مصر · للتواصل:" />{" "}
        <a href="mailto:amro_kaza@hotmail.com" dir="ltr" className="font-bold text-rosedeep underline">amro_kaza@hotmail.com</a>
      </p>

      {sp.accepted ? (
        <div className="mt-2 rounded-xl bg-oksoft px-2.5 py-2 text-[13px] font-bold text-ok"><T ar="اتسجلت موافقتك ✓" /></div>
      ) : null}

      <div className="mt-3 space-y-2">
        {TERMS_SECTIONS.map((s) => (
          <div key={s.h} className="rounded-2xl bg-card p-3 shadow-soft">
            <div className="text-[13px] font-bold"><T ar={s.h} vars={vars} /></div>
            <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink2"><T ar={s.b} vars={vars} /></p>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {accepted ? (
          <div className="text-[13px] font-semibold text-muted">
            <T ar="وافقت على النسخة" /> <span className="font-bold text-ink"><T ar={accepted.version} /></span>
            <div className="num mt-0.5 text-[12px]">{longDate(accepted.acceptedAt, "Africa/Cairo")} · {clock(accepted.acceptedAt, "Africa/Cairo")}</div>
          </div>
        ) : !user ? (
          <p className="text-[12px] font-semibold leading-relaxed text-muted">
            <T ar="سجّلي الدخول عشان تسجّلي موافقتك على النسخة دي." />
          </p>
        ) : (
          <form action={acceptLegal}>
            <input type="hidden" name="kind" value="TERMS" />
            <button className="h-11 w-full rounded-xl grad-rose text-[13px] font-bold text-white"><T ar="أوافق على الشروط" /></button>
            <p className="mt-1.5 text-center text-[11px] font-semibold text-muted"><T ar="الموافقة بتتسجل بالنسخة والتاريخ على حسابك." /></p>
          </form>
        )}
        <Link href="/privacy" className="mt-2 block text-center text-[12px] font-bold text-rosedeep underline"><T ar="سياسة الخصوصية" /></Link>
      </div>
    </div>
  );
}
