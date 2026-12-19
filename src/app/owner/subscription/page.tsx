import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon, subscriptionFor } from "@/lib/queries";
import { Pill } from "@/components/ui";
import { IconCard, IconCheck, IconReceipt } from "@/components/icons";
import { formatEGP, egpNumber } from "@/lib/money";
import { getLocale } from "@/lib/locale";
import { daysBetween, shortDateIn } from "@/lib/format";
import { T } from "@/components/t";
import { SignOut } from "@/components/sign-out";
import { Price, ShortDate } from "@/components/l10n";
import { subState } from "@/lib/subscription";
import { getMoney, pct } from "@/lib/money-settings";

export default async function SubscriptionPage() {
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const { sub, invoices, monthCommission } = await subscriptionFor(salon.id);
  const remaining = sub ? daysBetween(new Date(), sub.renewsAt) : 0;
  const money = await getMoney();
  const state = subState(sub, money.trialDays);
  const paid = invoices.filter((i) => i.status !== "PENDING");

  // an individual stylist pays no monthly subscription at all
  if (salon.type === "INDIVIDUAL") {
    return (
      <div className="pb-6">
        <div className="px-[22px] pt-5">
          <h1 className="font-kufi text-[19px] font-bold"><T ar="الاشتراك والعمولة" /></h1>
          <div className="mt-1 text-[13px] font-semibold text-muted">{salon.name} · {salon.district}</div>
        </div>

        <SignOut name={user.name} phone={user.phone} />

        <div className="mx-[22px] mt-3 overflow-hidden rounded-[24px] grad-rose p-4 text-white shadow-card">
          <div className="text-[13px] font-bold opacity-80"><T ar="اشتراكك الشهري" /></div>
          <div className="mt-1 font-kufi text-[24px] font-bold leading-none"><T ar="من غير اشتراك" /></div>
          <div className="mt-1.5 text-[13px] font-semibold opacity-85">
            <T ar="مفيش رسوم شهرية على الكوافيرات الأفراد — بتدفعي عمولة {pct}% بس على حجوزات الكارت" vars={{ pct: pct(money.commissionSalon) }} />
          </div>
        </div>

        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="عمولة الشهر" /></span>
            <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={monthCommission} /></b>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed font-semibold text-muted">
            <T ar="العمولة بند لوحدها في حساب المنصة، ومش بتتخصم من سعر الخدمة اللي العميلة بتدفعه لك في الآخر." />
          </p>
        </div>
      </div>
    );
  }

  // no row is a real state, not a Growth package with a made-up price and a masked card:
  // this screen used to invent both, and the dashboard read the missing row correctly
  if (!sub) {
    return (
      <div className="pb-6">
        <div className="px-[22px] pt-5">
          <h1 className="font-kufi text-[19px] font-bold"><T ar="الاشتراك" /></h1>
          <div className="mt-1 text-[13px] font-semibold text-muted">{salon.name} · {salon.district}</div>
        </div>

        <SignOut name={user.name} phone={user.phone} />

        <div className="mx-[22px] mt-3 rounded-[24px] bg-card p-4 shadow-card">
          <div className="text-[13px] font-bold text-soft"><T ar="اشتراكك الشهري" /></div>
          <div className="mt-1 font-kufi text-[20px] font-bold"><T ar="مفيش اشتراك مسجل" /></div>
          <p className="mt-1.5 text-[13px] leading-relaxed font-semibold text-muted">
            <T ar="الصفحة دي مش مربوطة بباقة على المنصة، فمفيش مبلغ بيتخصم ولا فاتورة جاية. كلمي الدعم لو ده مش متوقع." />
          </p>
        </div>

        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="عمولات الشهر" /></span>
            <span className="num text-[13px] font-extrabold text-rosedeep"><Price p={monthCommission} /></span>
          </div>
          <div className="mt-1 text-[13px] font-semibold text-muted"> <T ar="بتتسجل بند لوحدها لكل حجز في دفتر الحسابات — مش بتتجمع على سعر الخدمة ومش بتتخصم من العميلة" /> </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-6">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="الاشتراك" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted">{salon.name} · {salon.district}</div>
      </div>

      <SignOut name={user.name} phone={user.phone} />

      <div className="mx-[22px] mt-3 overflow-hidden rounded-[24px] grad-rose p-4 text-white shadow-card">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[13px] font-bold opacity-80"><T ar="اشتراك شهري للصالون على المنصة" /></div>
            <div className="mt-1 font-kufi text-[16px] font-bold"><T ar={sub.plan} /></div>
          </div>
          <span className="rounded-lg bg-white/20 px-2 py-1 text-[13px] font-extrabold">
            {state === "TRIAL" ? <T ar="تجربة" /> : state === "ACTIVE" ? <T ar="نشطة" /> : state === "LATE" ? <T ar="متأخرة" /> : state === "NONE" ? <T ar="من غير اشتراك" /> : <T ar="متوقفة" />}
          </span>
        </div>
        <div className="mt-3 flex items-end gap-1.5">
          <span className="num font-kufi text-[30px] font-bold leading-none">{egpNumber(sub.price)}</span>
          <span className="text-[13px] font-bold opacity-85"><T ar="ج.م / شهرياً" /></span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-white/15 p-2.5">
          <div>
            <div className="text-[13px] font-semibold opacity-80"><T ar="التجديد الجاي" /></div>
            <div className="num mt-0.5 text-[13px] font-bold">{shortDateIn(sub.renewsAt, locale)}</div>
          </div>
          <div>
            <div className="text-[13px] font-semibold opacity-80">{state === "TRIAL" ? <T ar="باقي من التجربة" /> : <T ar="باقي" />}</div>
            <div className="num mt-0.5 text-[13px] font-bold">{remaining} <T ar="يوم" /></div>
          </div>
        </div>
        {state === "LATE" ? (
          <div className="mt-2 rounded-xl bg-white/20 px-2.5 py-1.5 text-[13px] font-bold">
            <T ar="الاشتراك انتهى — المتأخر بيتسجل عليك مديونية بتتخصم من فلوس المتجر، وبطاقتك مابتختفيش من البحث بسبب الاشتراك لوحده. جددي من هنا أو كلمي الدعم." />
          </div>
        ) : null}
      </div>

      <div className="mx-[22px] mt-3 flex items-center justify-between rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blush text-rosedeep"><IconCard size={15} /></span>
          <div>
            <div className="text-[13px] font-bold">{sub.method ?? <T ar="طريقة الدفع مش مسجلة" />}</div>
            <div className="text-[13px] font-semibold text-muted"><T ar="طريقة تجديد الاشتراك" /></div>
          </div>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold"><T ar="عمولات الشهر" /></span>
          <span className="num text-[13px] font-extrabold text-rosedeep"><Price p={monthCommission} /></span>
        </div>
        <div className="mt-1 text-[13px] font-semibold text-muted"> <T ar="بتتسجل بند لوحدها لكل حجز في دفتر الحسابات — مش بتتجمع على سعر الخدمة ومش بتتخصم من العميلة" /> </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الفواتير" /></h3>
        <span className="num text-[13px] font-bold text-muted">{paid.length} <T ar="مدفوعة" /></span>
      </div>

      <div className="mt-2 space-y-1.5 px-[22px]">
        {invoices.map((inv) => (
          <div key={inv.id} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blush text-rosedeep"><IconReceipt size={14} /></span>
            <div className="min-w-0 flex-1">
              <div className="num text-[13px] font-bold"><ShortDate at={inv.dueDate} /></div>
              <div className="num truncate text-[13px] font-semibold text-muted">
                <span dir="ltr" className="num">{inv.number}</span> · {inv.status === "PAID" ? <><T ar="مدفوعة" />{inv.method ? ` · ${inv.method}` : ""}</> : inv.status === "PAID_LATE" ? <T ar="مدفوعة متأخرة" /> : <T ar="لسه جاية" />}
              </div>
            </div>
            <div className="shrink-0 text-left">
              <div className="num text-[13px] font-extrabold"><Price p={inv.amount} /></div>
              <Pill tone={inv.status === "PAID" ? "green" : inv.status === "PAID_LATE" ? "amber" : "grey"}>
                {inv.status === "PAID" ? <T ar="مدفوعة" /> : inv.status === "PAID_LATE" ? <T ar="متأخرة" /> : <T ar="لسه جاية" />}
              </Pill>
            </div>
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-blush2 p-2.5 text-[13px] font-semibold leading-relaxed text-soft"> <T ar="بطاقتك بتظهر في البحث طول ما الصفحة معتمدة ومش موقوفة من الإدارة. تأخر الاشتراك بيتسجل مديونية، مش إخفاء." /> </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="كشف حسابك الشهري" /></div>
        <p className="mt-1 text-[13px] font-semibold text-muted"><T ar="حجوزاتك، عمولة المنصة، اشتراكك، مبيعات المتجر، والصافي — كل بند لوحده." /></p>
        <Link href="/owner/statement" className="mt-2 flex h-10 items-center justify-center rounded-xl grad-rose text-[13px] font-bold text-white">
          <T ar="افتحي كشف الحساب" />
        </Link>
      </div>

    </div>
  );
}
