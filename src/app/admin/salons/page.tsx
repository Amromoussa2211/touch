import Link from "next/link";
import { db } from "@/lib/db";
import { setSalonSuspended, toggleSalonVisibility } from "@/lib/admin-actions";
import { formatEGP } from "@/lib/money";
import { shortDate } from "@/lib/format";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price, ShortDate } from "@/components/l10n";
import { subState } from "@/lib/subscription";
import { getMoney } from "@/lib/money-settings";

const SUB: Record<string, { l: string; c: string }> = {
  ACTIVE: { l: "نشط", c: "bg-okdeep/30 text-okon" },
  LATE: { l: "متأخر", c: "bg-[#7A5B2A]/40 text-warnon" },
  SUSPENDED: { l: "موقوف", c: "bg-dangerdeep/40 text-dangeron" },
  CANCELLED: { l: "ملغي", c: "bg-white/10 text-white/50" },
  TRIAL: { l: "تجربة", c: "bg-okdeep/20 text-okon" },
  NONE: { l: "من غير اشتراك", c: "bg-white/10 text-white/60" },
};

/**
 * Search is a plain GET form, so it works with the phone keyboard and with no JavaScript.
 *
 * Two normalisations make it forgiving on an Arabic keyboard and on a phone number:
 * the letters people type differently (أ إ آ ا، ى ي، ة ه) are folded to one, and the
 * number is compared on its digits only, so 0100… and +20 100… both find the same salon.
 */
function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "") // tashkeel, the tatweel
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627") // أ إ آ ٱ -> ا
    .replace(/\u0649/g, "\u064A") // ى -> ي
    .replace(/\u0629/g, "\u0647") // ة -> ه
    .replace(/\s+/g, " ")
    .trim();
}

function digits(text: string): string {
  return text.replace(/\D/g, "");
}

export default async function AdminSalons({ searchParams }: { searchParams: Promise<{ done?: string; q?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const salons = await db.salon.findMany({
    include: { subscription: true, owner: true, _count: { select: { bookings: true, services: true } } },
    orderBy: [{ isSuspended: "desc" }, { hiddenFromSearch: "desc" }, { rating: "desc" }],
  });
  const money = await getMoney();
  const stateOf = (s: (typeof salons)[number]) => subState(s.subscription, money.trialDays);
  // the platform's own figures stay the platform's, whatever the admin is searching for
  const active = salons.filter((s) => stateOf(s) === "ACTIVE").length;
  const trial = salons.filter((s) => stateOf(s) === "TRIAL").length;
  const late = salons.filter((s) => stateOf(s) === "LATE").length;
  const suspended = salons.filter((s) => s.isSuspended).length;

  const needle = fold(q);
  const needleDigits = digits(q);
  const found = !needle
    ? salons
    : salons.filter((s) => {
        const words = fold([s.name, s.nameEn ?? "", s.owner?.name ?? ""].join(" "));
        if (words.includes(needle)) return true;
        // a number is only compared as a number: three digits is enough to mean something
        if (needleDigits.length >= 3) {
          const numbers = [s.phone ?? "", s.whatsapp, s.owner?.phone ?? ""].map(digits);
          return numbers.some((n) => n.includes(needleDigits));
        }
        return false;
      });

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <div className="flex items-center justify-between">
          <h1 className="font-kufi text-[19px] font-bold"><T ar="الصالونات والمشتركين" /></h1>
          <Link href="/admin/salons/new" className="rounded-xl grad-rose px-3 py-2 text-[13px] font-bold text-white">
            + <T ar="صالون جديد" />
          </Link>
        </div>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {salons.length} <T ar="على المنصة ·" /> {active} <T ar="نشط ·" /> {trial} <T ar="تجربة ·" /> {late} <T ar="متأخر ·" /> {suspended} <T ar="موقوف" /></div>
        <Link href="/admin/subscriptions" className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-bold text-white/60">
          <T ar="الاشتراكات ومين متأخر" /> <span aria-hidden>›</span>
        </Link>
      </div>

      {/* 336 salons is too many to scroll: the admin types a name, an owner or a number here */}
      <form action="/admin/salons" method="get" className="mx-[22px] mt-3 flex items-center gap-1.5" data-keep-clear>
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="ابحثي باسم الصالون أو المالكة أو الرقم"
          aria-label="ابحثي باسم الصالون أو المالكة أو الرقم"
          enterKeyHint="search"
          className="h-11 min-w-0 flex-1 rounded-xl bg-white/[.08] px-3 text-[13px] font-semibold text-white outline-none placeholder:text-white/35"
        />
        <button className="tap44 h-11 shrink-0 rounded-xl bg-white/15 px-3 text-[13px] font-bold text-white"><T ar="بحث" /></button>
      </form>
      {q ? (
        <div className="mx-[22px] mt-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-white/45">
          <span className="num"><T ar="بيظهر {n} من {total}" vars={{ n: found.length, total: salons.length }} /></span>
          <Link href="/admin/salons" className="shrink-0 font-bold text-white/70"><T ar="امسحي البحث" /></Link>
        </div>
      ) : null}

      {sp.done === "suspended" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#3A2A16]/70 p-2.5 text-[13px] font-bold text-warnon"><T ar="تم إيقاف الصالون مؤقتاً — اختفى من البحث ومش بياخد حجوزات" /></div>
      ) : null}
      {sp.done === "resumed" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]"><T ar="تم رجوع الصالون للعمل ✓" /></div>
      ) : null}

      <div className="mt-3 space-y-1.5 px-[22px]">
        {found.map((s) => {
          const status = stateOf(s);
          const name = pick(locale, s.name, s.nameEn).trim();
          return (
            <div key={s.id} data-testid="salon-row" className="rounded-xl bg-white/[.07] p-2.5">
              {/* the photo, the name and the line under it each get their own room: on a 390 phone
                  the name used to share a row with three chips and the text ran under them */}
              <div className="flex items-start gap-2.5">
                {s.coverPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img data-testid="salon-thumb" src={s.coverPhoto} alt="" className="h-[52px] w-[52px] shrink-0 rounded-lg bg-white/10 object-cover" />
                ) : (
                  <span
                    aria-hidden
                    data-testid="salon-thumb"
                    className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-lg bg-white/10 font-kufi text-[17px] font-bold text-white/50"
                  >
                    {(s.logoLetter || name).trim().slice(0, 1)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div data-testid="salon-name" className="text-[13px] font-bold leading-snug">{name}</div>
                  <div className="mt-0.5 text-[12px] font-semibold leading-snug text-white/45">
                    {s.district} · {s.owner?.name ?? <T ar="بدون مالكة" />} · {s._count.services} <T ar="خدمات" /></div>
                </div>
              </div>

              <div data-testid="salon-chips" className="mt-2 flex flex-wrap items-center gap-1">
                <span className={`rounded px-1.5 py-0.5 text-[12px] font-extrabold ${SUB[status].c}`}><T ar={SUB[status].l} /></span>
                {s.status === "PENDING" ? (
                  <span className="rounded bg-[#7A5B2A]/50 px-1.5 py-0.5 text-[12px] font-extrabold text-warnon"><T ar="بانتظار الموافقة" /></span>
                ) : null}
                {s.hiddenFromSearch && !s.isSuspended ? (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[12px] font-extrabold text-white/60"><T ar="مخفي" /></span>
                ) : null}
              </div>

              <div className="num mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px]">
                <span className="font-extrabold">
                  {s.type === "INDIVIDUAL" || !s.subscription ? <T ar="من غير اشتراك" /> : <Price p={s.subscription.price} />}
                </span>
                <span aria-hidden className="text-white/20">·</span>
                <span className="font-semibold text-white/40">
                  {s.subscription ? <ShortDate at={s.subscription.renewsAt} /> : "—"}
                  {status === "LATE" && s.subscription ? (
                    <>
                      {" · "}
                      <span className="text-warnon">
                        {Math.max(1, Math.ceil((Date.now() - s.subscription.renewsAt.getTime()) / 86400000))} <T ar="يوم متأخر" />
                      </span>
                    </>
                  ) : null}
                </span>
                <span aria-hidden className="text-white/20">·</span>
                <span className="font-semibold text-white/40">
                  {s._count.bookings} <T ar="حجز ·" /> {s.rating.toFixed(1)} ★
                </span>
              </div>

              {/* real tap targets: these used to be 18px tall, which is untappable on a phone */}
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <Link
                  href={`/admin/salons/${s.id}`}
                  className="tap44 flex h-[40px] items-center justify-center rounded-xl bg-white/15 text-[13px] font-bold text-white"
                >
                  <T ar="تعديل" />
                </Link>
                <form action={toggleSalonVisibility}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="tap44 flex h-[40px] w-full items-center justify-center rounded-xl bg-white/10 text-[13px] font-bold text-white/75">
                    {s.hiddenFromSearch ? <T ar="إظهار" /> : <T ar="إخفاء" />}
                  </button>
                </form>
                <form action={setSalonSuspended}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="suspend" value={s.isSuspended ? "0" : "1"} />
                  <button
                    className={`tap44 flex h-[40px] w-full items-center justify-center rounded-xl text-[13px] font-bold ${
                      s.isSuspended ? "bg-okdeep/40 text-okon" : "bg-dangerdeep/40 text-dangeron"
                    }`}
                  >
                    {s.isSuspended ? <T ar="رجّعيه" /> : <T ar="إيقاف" />}
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>

      {q && found.length === 0 ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-3 text-center">
          <div className="text-[13px] font-bold text-white/70"><T ar="مفيش صالون بالاسم أو الرقم ده" /></div>
          <Link href="/admin/salons" className="mt-1.5 inline-block text-[13px] font-bold text-white/60"><T ar="امسحي البحث" /></Link>
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/45"> <T ar="الإيقاف المؤقت بيشيل البطاقة من البحث ويمنع أي حجز جديد، وبيرجّع اشتراك الصالون لحالة «موقوف». الإخفاء التلقائي بيحصل لوحده لو الاشتراك اتأخر أكتر من 7 أيام." /> </div>
      <div className="mx-[22px] mt-2">
        <Link href="/admin/invoices" className="text-[13px] font-bold text-white/60"><T ar="الفواتير والاشتراكات ›" /></Link>
      </div>
    </div>
  );
}
