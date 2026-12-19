import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { monthlyRevenue, platformStats } from "@/lib/queries";
import { monthNameIn } from "@/lib/format";
import { IconChevron, IconStore } from "@/components/icons";
import { T } from "@/components/t";
import { LocaleSwitch } from "@/components/locale-switch";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";
import { egpNumber } from "@/lib/money";
import { MrrLabel } from "@/components/mrr-label";
import { db } from "@/lib/db";

export default async function AdminHome() {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const [stats, months, shop] = await Promise.all([
    platformStats(),
    monthlyRevenue(),
    Promise.all([
      db.product.count(),
      db.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "READY"] } } }),
    ]).then(([products, orders]) => ({ products, orders })),
  ]);
  const max = Math.max(...months.map((m) => m.total), 1);

  return (
    <div className="pb-4">
      <div className="mx-[22px] mt-3 rounded-xl border border-warnsoft/30 bg-warnsoft/10 px-3 py-2 text-[13px] font-bold leading-relaxed text-warn">
        <T ar="وضع تجريبي — مفيش بوابة دفع حقيقية مربوطة. كل الأرقام دي حركة ديمو مسجّلة في الدفتر، مش تحصيل فعلي." />
      </div>
      <div className="flex items-start justify-between px-[22px] pt-5">
        <div>
          <div className="text-[13px] font-bold text-white/50"><T ar="Touch · لمسة · ديسمبر 2026" /></div>
          <h1 className="mt-1 font-kufi text-[19px] font-bold"><T ar="لوحة المنصة" /></h1>
          <div className="mt-0.5 text-[13px] font-semibold text-white/45">{user.name} <T ar="· سوبر ادمن" /></div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-warnsoft/20 px-2 py-1 text-[13px] font-extrabold text-warn">
          <span className="h-1.5 w-1.5 rounded-full bg-warnsoft" /> <T ar="وضع تجريبي" /> </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 px-[22px]">
        <Link href="/admin/bookings" className="flex items-center justify-center rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/75">
          <T ar="كل الحجوزات" />
        </Link>
        <Link href="/admin/moderation" className="flex items-center justify-center rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/75">
          <T ar="الإشراف" />
        </Link>
        <Link href="/admin/settings" className="flex items-center justify-center rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/75">
          <T ar="إعدادات الفلوس" />
        </Link>
        <Link href="/admin/audit" className="flex items-center justify-center rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/75">
          <T ar="السجل" />
        </Link>
        <Link href="/admin/errors" className="flex items-center justify-center rounded-xl bg-white/[.09] px-3 py-2 text-[12px] font-bold text-white/75">
          <T ar="الأخطاء" />
        </Link>
      </div>

      <div className="mt-2 flex gap-2 px-[22px]">
        <Link href="/admin/products" className="flex flex-1 items-center gap-2 rounded-2xl bg-white/[.07] p-3">
          <span className="flex tap44 h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white"><IconStore size={16} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold"><T ar="المتجر" /></div>
            <div className="num text-[13px] font-semibold text-white/45">
              {shop.products} <T ar="منتج ·" /> {shop.orders} <T ar="طلب شغال" /></div>
          </div>
          <IconChevron size={12} className="text-white/40" />
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 px-[22px]">
        {/* the subscription is a door, not a poster: this card opens the list of who is late */}
        <Link href="/admin/subscriptions" className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[13px] font-bold text-white/50"><T ar="اشتراك شهري متكرر (MRR)" /></div>
          <div className="num mt-1 font-kufi text-[22px] font-bold leading-none"><Price p={stats.mrr} /></div>
          <div className="num mt-1 text-[12px] font-bold text-white/40">
            <MrrLabel mr={stats.mr} />
          </div>
          <div className="num mt-0.5 text-[12px] font-bold text-white/40">
            {stats.mr.trial ? <>{stats.mr.trial} <T ar="تجربة ·" /> </> : null}
            {stats.mr.late ? <>{stats.mr.late} <T ar="متأخر ·" /> </> : null}
            {stats.mr.none ? <>{stats.mr.none} <T ar="من غير اشتراك" /></> : null}
          </div>
        </Link>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[13px] font-bold text-white/50"><T ar="عمولة المنصة (كارت)" /></div>
          <div className="num mt-1 font-kufi text-[22px] font-bold leading-none"><Price p={stats.commissionTotal} /></div>
          <div className="mt-1 text-[13px] font-bold text-white/40"><T ar="على الكارت بس · من دفتر العمولات" /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[13px] font-bold text-white/50"><T ar="إجمالي المحصّل من العميلات" /></div>
          <div className="num mt-1 font-kufi text-[22px] font-bold leading-none"><Price p={stats.collectedTotal} /></div>
          <div className="num mt-1 text-[13px] font-bold text-white/40">
            <T ar="كارت" /> {egpNumber(stats.collectedCard)} <T ar="· كاش" /> {egpNumber(stats.collectedCash)}
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-rose to-dangerdeep p-3">
          <div className="text-[13px] font-bold text-white/75"><T ar="إيراد المنصة" /></div>
          <div className="num mt-1 font-kufi text-[22px] font-bold leading-none"><Price p={stats.platformRevenue} /></div>
          <div className="mt-1 text-[13px] font-bold text-white/70"><T ar="اشتراكات + عمولات كارت" /></div>
        </div>
      </div>

      <div className="mx-[22px] mt-2 rounded-2xl bg-white/[.05] p-2.5 text-[13px] leading-relaxed font-semibold text-white/45">
        <T ar="سعر الخدمة كله بيروح للمزوّد (صالون أو كوافيرة) — Touch مش بتاخد من العميلة حاجة. العمولة بند لوحده في الدفتر، وبتتحسب على الدفع بالكارت بس." />
      </div>

      <Link href="/admin/requests" className="mx-[22px] mt-2 flex items-center justify-between rounded-2xl bg-white/[.07] p-3">
        <div>
          <div className="text-[13px] font-bold"><T ar="كوافيرات أفراد" /></div>
          <div className="num mt-0.5 text-[13px] font-semibold text-white/45">
            {stats.stylists.filter((s) => s.status === "APPROVED").length} <T ar="معتمدة ·" /> {stats.pendingStylists} <T ar="مستنية المراجعة" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-left">
            <div className="text-[13px] font-bold text-white/40"><T ar="اشتراك شهري" /></div>
            <div className="num text-[13px] font-extrabold text-okon">0 <T ar="ج.م" /></div>
          </div>
          <IconChevron size={13} />
        </div>
      </Link>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-bold"><T ar="الإيراد آخر 6 شهور" /></span>
          <span className="text-[13px] font-semibold text-white/40"><T ar="بالجنيه" /></span>
        </div>
        <div className="mt-3 flex h-[92px] items-end gap-2">
          {months.map((m) => {
            const h = Math.round((m.total / max) * 84);
            const subH = Math.round((m.sub / max) * 84);
            return (
              <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-col justify-end" style={{ height: 84 }}>
                  <div className="w-full rounded-t-[4px] bg-rose" style={{ height: h - subH }} />
                  <div className="w-full bg-okdeep" style={{ height: subH }} />
                </div>
                <span className="text-[13px] font-bold text-white/45">{locale === "en" ? monthNameIn(m.month, "en").slice(0, 3) : monthNameIn(m.month, "ar")}</span>
                <span className="num w-full truncate text-center text-[10px] font-bold text-white/70">{(m.total / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center gap-3 text-[13px] font-bold text-white/50">
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-sm bg-okdeep" /> <T ar="اشتراكات" /></span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-sm bg-rose" /> <T ar="عمولات" /></span>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="أعلى الصالونات حجوزات" /></h3>
        <Link href="/admin/salons" className="text-[13px] font-bold text-white/50"><T ar="كل الصالونات" /></Link>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {stats.top.map((t) => (
          <div key={t.salon.id} className="flex items-center gap-2.5 rounded-xl bg-white/[.07] p-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 font-kufi text-[13px] font-bold">
              {(locale === "en" && (t.salon as any).nameEn ? (t.salon as any).nameEn : t.salon.name).trim().slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{locale === "en" && (t.salon as any).nameEn ? (t.salon as any).nameEn : t.salon.name}</div>
              <div className="truncate text-[13px] font-semibold text-white/45">
                {locale === "en" && (t.salon as any).districtEn ? (t.salon as any).districtEn : t.salon.district} · <T ar={t.salon.subscription?.plan ?? "باقة النمو"} />
              </div>
            </div>
            <div className="shrink-0 text-left">
              <div className="num text-[13px] font-extrabold">{t.count}</div>
              <div className="text-[13px] font-semibold text-white/40"><T ar="حجز" /></div>
            </div>
          </div>
        ))}
      </div>

      {stats.mr.late ? (
        <div className="mx-[22px] mt-3 rounded-xl border border-[#7A5B2A]/40 bg-[#3A2A16]/60 p-2.5">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-warnon">
            <span className="num">{stats.mr.late}</span> <T ar="اشتراك متأخر · عليهم" /> <Price p={stats.mr.overdueAmount} /> </div>
          <Link href="/admin/subscriptions" className="mt-1.5 flex items-center gap-1 text-[13px] font-bold text-white/70"> <T ar="شوفي مين متأخر" /> <IconChevron size={10} />
          </Link>
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 grid grid-cols-2 gap-2">
        <Link href="/admin/commissions" className="flex items-center gap-2 rounded-xl bg-white/[.07] p-2.5">
          <IconStore size={14} className="text-white/60" />
          <span className="text-[13px] font-bold"><T ar="دفتر العمولات" /></span>
        </Link>
        <Link href="/admin/revenue" className="flex items-center gap-2 rounded-xl bg-white/[.07] p-2.5">
          <IconStore size={14} className="text-white/60" />
          <span className="text-[13px] font-bold"><T ar="موديل الإيراد" /></span>
        </Link>
      </div>
    </div>
  );
}
