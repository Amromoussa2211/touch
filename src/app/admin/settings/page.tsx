import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { getMoney, moneyDefaults, MONEY_DEFS, pct, gatewayFeeOn } from "@/lib/money-settings";
import { egpNumber } from "@/lib/money";
import { longDate, clock } from "@/lib/format";
import { saveMoneySetting, resetMoneySetting } from "@/lib/settings-actions";

export const dynamic = "force-dynamic";

/**
 * The money numbers, editable in one place.
 *
 * Every screen, the ledger and the terms read src/lib/money-settings.ts, so a change here
 * is the change: there is no second copy to update. Each save writes an audit row with who
 * changed it and what it was, and the last change is printed under the field.
 *
 * Super admin only: /admin/layout.tsx already sends everyone else away, and the action
 * checks the role again on its own.
 */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string; key?: string }> }) {
  const sp = await searchParams;
  const [money, overrides, changes] = await Promise.all([
    getMoney(),
    db.setting.findMany(),
    db.auditLog.findMany({ where: { action: "SETTINGS_CHANGED" }, orderBy: { at: "desc" }, take: 200 }),
  ]);
  const defaults = moneyDefaults();
  const stored = new Map(overrides.map((r) => [r.key, r]));
  const lastChange = new Map<string, (typeof changes)[number]>();
  for (const c of changes) if (c.targetId && !lastChange.has(c.targetId)) lastChange.set(c.targetId, c);

  const shown = (kind: string, value: number) => (kind === "rate" ? `${pct(value)}%` : kind === "piasters" ? `${egpNumber(value)} ج.م` : `${value}`);
  const typed = (kind: string, value: number) => (kind === "rate" ? pct(value) : kind === "piasters" ? egpNumber(value) : String(value));

  // the one example that makes the gateway fee concrete: what a card booking leaves behind.
  // The gateway charges on the booking it is paid for, not on the commission Touch earns
  // from it, so both the fee line and the net are worked out from the booking amount.
  const example = 50000;
  const exampleFee = Math.round(example * money.commissionSalon);
  const exampleGateway = gatewayFeeOn(money, example);
  const exampleNet = exampleFee - exampleGateway;

  return (
    <div className="pb-8">
      <div className="px-[22px] pt-5">
        <div className="flex items-center justify-between">
          <h1 className="font-kufi text-[19px] font-bold"><T ar="إعدادات الفلوس" /></h1>
          <Link href="/admin" className="rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/70"><T ar="رجوع" /></Link>
        </div>
        <div className="mt-1 text-[13px] font-semibold text-white/45">
          <T ar="كل رقم مالي في التطبيق بيتقرا من هنا: العمولة، الاشتراك، التجربة، بوابة الدفع، التوصيل. تغيير الرقم هنا بيغيّر كل شاشة بتعرضه، والحسابات القديمة بتفضل زي ما اتسجلت." />
        </div>
      </div>

      {sp.done === "saved" ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-okdeep/30 px-3 py-2 text-[13px] font-bold text-okon"><T ar="اتحفظ ✓ — كل الشاشات بقت بتقرا الرقم الجديد." /></div>
      ) : sp.done === "reset" ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-okdeep/30 px-3 py-2 text-[13px] font-bold text-okon"><T ar="رجع للقيمة الافتراضية ✓" /></div>
      ) : sp.done === "same" ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-white/[.07] px-3 py-2 text-[13px] font-bold text-white/60"><T ar="الرقم زي ما هو — مفيش تغيير." /></div>
      ) : sp.error ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-dangerdeep/40 px-3 py-2 text-[13px] font-bold text-dangeron">
          {sp.error === "range" ? <T ar="الرقم خارج المدى المسموح." /> : sp.error === "number" ? <T ar="اكتب رقم صحيح." /> : <T ar="الإعداد مش معروف." />}
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold text-white/70"><T ar="مثال: حجز 500 ج.م بالكارت" /></div>
        <div className="mt-1.5 space-y-1 text-[13px] font-semibold text-white/55">
          <div className="flex items-center justify-between"><span><T ar="العمولة" /></span><span className="num">{egpNumber(exampleFee)} <T ar="ج.م" /></span></div>
          <div className="flex items-center justify-between"><span><T ar="بوابة الدفع" /></span><span className="num">{egpNumber(exampleGateway)} <T ar="ج.م" /></span></div>
          <div className="flex items-center justify-between border-t border-white/10 pt-1 font-bold text-white/80"><span><T ar="الصافي لـ Touch" /></span><span className="num">{egpNumber(exampleNet)} <T ar="ج.م" /></span></div>
        </div>
      </div>

      <div className="mt-3 space-y-2 px-[22px]">
        {MONEY_DEFS.map((d) => {
          const value = money[d.key];
          const row = stored.get(d.key);
          const change = lastChange.get(d.key);
          return (
            <div key={d.key} className="rounded-2xl bg-white/[.07] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold"><T ar={d.labelAr} /></div>
                  <div className="mt-0.5 text-[12px] font-semibold leading-relaxed text-white/40"><T ar={d.hintAr} /></div>
                </div>
                <div className="shrink-0 text-left">
                  <div className="num text-[15px] font-extrabold">{shown(d.kind, value)}</div>
                  <div className="text-[11px] font-bold text-white/35">
                    {row ? <T ar="متغير" /> : <T ar="افتراضي" />}
                  </div>
                </div>
              </div>

              <form action={saveMoneySetting} className="mt-2 flex items-center gap-2">
                <input type="hidden" name="key" value={d.key} />
                <input
                  name="value"
                  inputMode="decimal"
                  defaultValue={typed(d.kind, value)}
                  className="h-9 w-24 rounded-xl border border-white/15 bg-white/[.06] px-2 text-[13px] font-bold text-white outline-none"
                  aria-label={d.labelEn}
                />
                <span className="text-[12px] font-bold text-white/40">
                  {d.kind === "rate" ? "%" : d.kind === "piasters" ? <T ar="ج.م" /> : <T ar="يوم" />}
                </span>
                <button className="h-9 rounded-xl bg-rose px-3 text-[12px] font-bold text-white"><T ar="حفظ" /></button>
                {row ? (
                  <button formAction={resetMoneySetting} className="h-9 rounded-xl bg-white/[.09] px-3 text-[12px] font-bold text-white/60"><T ar="رجّع الافتراضي" /></button>
                ) : null}
              </form>

              <div className="mt-1.5 text-[11px] font-semibold text-white/35">
                <T ar="الافتراضي:" /> {shown(d.kind, defaults[d.key])}
                {d.env ? <> · <T ar="متغير النشر:" /> <span dir="ltr">{d.env}</span></> : null}
                {change ? (
                  <>
                    {" "}· <T ar="آخر تغيير:" /> {change.actorName ?? "—"} · {longDate(change.at, "Africa/Cairo")} {clock(change.at, "Africa/Cairo")}
                    {change.detail ? <span dir="ltr" className="block text-white/25">{change.detail}</span> : null}
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[12px] font-semibold leading-relaxed text-white/45">
        <T ar="سجل التغييرات كله في صفحة السجل: كل تعديل بيسجل مين عمله وإمتى والقيمة القديمة والجديدة." />{" "}
        <Link href="/admin/audit" className="font-bold text-white/70 underline"><T ar="السجل" /></Link>
      </div>
    </div>
  );
}
