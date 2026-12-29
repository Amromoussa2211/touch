import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { customerBookings, customerLoyalty, customerPendingCount } from "@/lib/queries";
import { CustomerNav, Shell } from "@/components/nav";
import { Pill } from "@/components/ui";
import { logout } from "@/lib/auth-actions";
import { deleteMyAccount, requestPhoneChange } from "@/lib/account-actions";
import { LEGAL_VERSION } from "@/lib/legal";
import { prettyPhone, shortDate, clock } from "@/lib/format";
import { IconChevron, IconCheck, IconClose, IconStamp, IconWhatsApp } from "@/components/icons";
import { supportLink } from "@/lib/whatsapp";
import { translate } from "@/lib/i18n";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { Avatar } from "@/components/avatar";
import { Clock, DateBadge, ShortDate } from "@/components/l10n";
import { ThemeToggle } from "@/components/theme-toggle";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { COUNTRY_COOKIE } from "@/lib/country-pref";
import { districtsForCountry } from "@/lib/districts";
import { SIGNUP_TYPE_COOKIE } from "@/lib/session";
import { CustomerProfileForm } from "./profile-form";

export default async function Account({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string; error?: string; phone?: string }> }) {
  const sp = await searchParams;
  // the areas her market offers, the same list the signup step and the filter show
  const market = (await cookies()).get(COUNTRY_COOKIE)?.value ?? "EG";
  const areas = districtsForCountry(market);
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const supportHref = supportLink(translate(locale, "مساء الخير، محتاجة مساعدة في تطبيق Touch"));
  const favCount = await db.favorite.count({ where: { userId: user.id } });
  const [bookings, loyalty, pending] = await Promise.all([
    customerBookings(user.id),
    customerLoyalty(user.id),
    customerPendingCount(user.id),
  ]);
  // the rows below are a page of 40; the numbers on this screen come from the table, in one
  // grouped read: how many bookings, how many finished, and how many different salons
  const grouped = await db.booking.groupBy({ by: ["status", "salonId"], where: { customerId: user.id }, _count: { _all: true } });
  const counts = {
    total: grouped.reduce((n, g) => n + g._count._all, 0),
    done: grouped.filter((g) => g.status === "COMPLETED").reduce((n, g) => n + g._count._all, 0),
    salons: new Set(grouped.map((g) => g.salonId)).size,
  };
  // only a visit that is still going to happen: a paid or missed one is not "next"
  const upcoming = bookings.find((b) => b.startsAt > new Date() && (b.status === "PENDING" || b.status === "CONFIRMED"));
  const salons = counts.salons;
  // the provider side of this number, when it is a stylist number: her application state
  const mySalon = user.role === "SALON_OWNER" ? await db.salon.findUnique({ where: { ownerId: user.id }, select: { status: true, type: true } }) : null;
  const stylistState = mySalon?.status ?? "NONE";
  // which application she is filling in: her saved row is the truth, and before that it is the
  // type she signed up with, so a salon account is never sent to the stylist form
  const providerKind = mySalon ? (mySalon.type === "INDIVIDUAL" ? "stylist" : "salon") : (await cookies()).get(SIGNUP_TYPE_COOKIE)?.value === "salon" ? "salon" : "stylist";
  const stylistHref = !mySalon
    ? providerKind === "salon"
      ? "/join/salon"
      : "/join/stylist"
    : mySalon.status === "APPROVED"
      ? "/owner"
      : "/join/stylist/status";
  const stylistTitle = !mySalon ? (providerKind === "salon" ? "كمّلي تسجيل صالونك" : "كمّلي تسجيلك ككوافيرة") : mySalon.status === "APPROVED" ? "لوحة التحكم" : "طلبك";
  const stylistNote =
    !mySalon ? "بيانات شغلك وأسعارك وصورك" : mySalon.status === "APPROVED" ? "مواعيدك وعميلاتك" : "صفحتك مش ظاهرة للعميلات لحد الموافقة";
  const stamps = loyalty?.stamps ?? 0;

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-3">
        <ThemeToggle />
      </div>
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="حسابي" /></h1>
      </div>

      <div className="mx-[22px] mt-3 rounded-[22px] bg-card p-4 shadow-card">
        <div className="flex items-center gap-3">
          <Avatar url={user.avatarUrl} name={user.name} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-kufi text-[15px] font-bold">{user.name}</span>
              {user.isVip ? <Pill tone="rose">VIP</Pill> : null}
            </div>
            {/* the number is LTR inside an RTL card: without the direction the three digit
                groups are reordered and 0110 000 0000 reads 0000 000 0110 */}
            <div className="num mt-0.5 text-[13px] font-semibold text-soft" dir="ltr">{prettyPhone(user.phone)}</div>
            <div className="mt-0.5 text-[13px] font-semibold text-muted">
              <T ar={user.district ?? "المعادي"} /> <T ar="، القاهرة · عضوة من" /> <ShortDate at={user.createdAt} />
            </div>
          </div>
          <Link href="/account?edit=1" className="shrink-0 self-start rounded-full bg-blush px-2.5 py-1 text-[13px] font-extrabold text-rosedeep">
            <T ar="تعديل" />
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-blush p-2.5 text-center">
          {[
            { v: counts.done, l: "زيارة كاملة", en: "completed" },
            { v: stamps, l: "ختم متجمع", en: stamps === 1 ? "stamp" : "stamps" },
            { v: salons, l: "صالون", en: salons === 1 ? "salon" : "salons" },
          ].map((s) => (
            <div key={s.l}>
              <div className="num font-kufi text-[15px] font-bold">{s.v}</div>
              <div className="text-[13px] font-semibold text-muted">{locale === "en" && s.en ? s.en : <T ar={s.l} />}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {user.role === "SALON_OWNER" ? (
          <Link href={stylistHref} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-bold"><T ar={stylistTitle} /></div>
              <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar={stylistNote} /></div>
            </div>
            <span className="shrink-0">
              {stylistState === "PENDING" ? <Pill tone="amber"><T ar="تحت المراجعة" /></Pill> : null}
              {stylistState === "REJECTED" ? <Pill tone="red"><T ar="محتاج تعديل" /></Pill> : null}
              {stylistState === "APPROVED" ? <Pill tone="green"><T ar="معتمدة" /></Pill> : null}
              {stylistState === "NONE" ? <IconChevron size={12} /> : null}
            </span>
          </Link>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-bold"><T ar="عايزة تشتغلي كوافيرة؟" /></div>
              {/* #9A8288 at 13px/600 on white measured 3.55:1, under the 4.5:1 a line this size
                  needs; the design's own secondary ink is 7.1:1 on the same white */}
              <div className="mt-0.5 text-[13px] font-semibold text-soft"><T ar="الرقم ده متسجل كعميلة — سجّلي برقم تاني ككوافيرة حرة." /></div>
            </div>
            <Link href="/login?type=stylist" className="shrink-0 rounded-full bg-blush px-2.5 py-1 text-[13px] font-extrabold text-rosedeep">
              <T ar="سجّلي برقم تاني" />
            </Link>
          </div>
        )}
      </div>

      {upcoming ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="حجزك القادم" /></span>
            <Link href={`/booking/${upcoming.id}`} className="text-[13px] font-bold text-rosedeep"><T ar="عرض التفاصيل" /></Link>
          </div>
          <div className="mt-2 flex items-start gap-2.5">
            <DateBadge at={upcoming.startsAt} tz={upcoming.salon.timezone} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{locale === "en" && upcoming.salon.nameEn ? upcoming.salon.nameEn : upcoming.salon.name}</div>
              <div className="num line-clamp-2 text-[13px] font-semibold text-muted">
                {locale === "en" && upcoming.service.nameEn ? upcoming.service.nameEn : upcoming.service.name} · <Clock at={upcoming.startsAt} /> · {upcoming.durationMin} <T ar="دقيقة" /></div>
            </div>
            <span className="shrink-0">
              <Pill tone={upcoming.status === "CONFIRMED" ? "green" : "amber"}>
                {upcoming.status === "CONFIRMED" ? <T ar="مؤكد" /> : <T ar="بانتظار الرد" />}
              </Pill>
            </span>
          </div>
        </div>
      ) : null}

      {loyalty ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-start justify-between gap-2">
            <span className="flex min-w-0 items-start gap-1.5 text-[13px] font-bold">
              <IconStamp size={13} className="mt-[3px] shrink-0 text-rosedeep" /><span className="min-w-0"><T ar="بطاقة الأختام ·" /> {locale === "en" && loyalty.salon.nameEn ? loyalty.salon.nameEn : loyalty.salon.name}</span>
            </span>
            <span className="num shrink-0 whitespace-nowrap text-[13px] font-extrabold text-rosedeep">{loyalty.stamps} <T ar="من" /> {loyalty.total}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {Array.from({ length: loyalty.total }).map((_, i) => (
              <span key={i} className={`flex h-[20px] flex-1 items-center justify-center rounded-[3px] text-[13px] font-bold ${i < loyalty.stamps ? "grad-rose text-white" : "bg-blush2 text-muted"}`}>
                {i < loyalty.stamps ? <IconCheck size={9} /> : i + 1}
              </span>
            ))}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-muted"><T ar="فاضل" /> {loyalty.total - loyalty.stamps} {locale === "en" ? ((loyalty.total - loyalty.stamps) === 1 ? "visit and get a free service · last stamp" : "visits and get a free service · last stamp") : <T ar="زيارات وتاخدي خدمة مجانية · آخر ختم" />} {loyalty.lastStampAt ? <ShortDate at={loyalty.lastStampAt} /> : "—"}
          </div>
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 overflow-hidden rounded-2xl bg-card shadow-soft">
        {[
          { t: "بياناتي", s: <><span>{user.name}</span> · <span dir="ltr" className="num">{prettyPhone(user.phone)}</span></>, href: "/account?edit=1" },
          { t: "صالونات زرتها", s: <><span className="num">{salons}</span> {locale === "en" ? (salons === 1 ? "salon" : "salons") : <T ar="صالون" />}</>, href: "/bookings" },
          { t: "كل حجوزاتي", s: <><span className="num">{counts.total}</span> {locale === "en" ? (counts.total === 1 ? "booking" : "bookings") : <T ar="حجز" />}</>, href: "/bookings" },
          { t: "المفضلة", s: <><span className="num">{favCount}</span> {locale === "en" ? (favCount === 1 ? "saved item" : "saved items") : <T ar="عنصر محفوظ" />}</>, href: "/favorites" },
          { t: "تقييماتي", s: <T ar="اللي كتبتيه بعد زياراتك" />, href: "/reviews" },
          { t: "المساعدة والدعم", s: <T ar="واتساب" />, href: supportHref },
        ].map((r) => {
          const body = (
            <>
              <div>
                <div className="text-[13px] font-bold"><T ar={r.t} /></div>
                <div className="text-[13px] font-semibold text-muted">{r.s}</div>
              </div>
              {r.href ? <IconChevron size={12} className="text-muted" /> : null}
            </>
          );
          // her own details open the screen where she edits them; every other row goes somewhere in the app
          return r.href ? (
            <Link key={r.t} href={r.href} className="flex items-center justify-between border-b border-line px-3 py-2.5 last:border-0">
              {body}
            </Link>
          ) : (
            <div key={r.t} className="flex items-center justify-between border-b border-line px-3 py-2.5 last:border-0">
              {body}
            </div>
          );
        })}
      </div>

      {/* her data, her number, her account: export, change, delete — and the legal text she agreed to */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="حسابي وبياناتي" /></div>

        {sp.phone === "requested" ? (
          <div className="mt-1.5 rounded-xl bg-oksoft px-2.5 py-2 text-[12px] font-bold text-ok"><T ar="طلبك اتبعت للمنصة ✓ — الرقم بيتغير بعد الموافقة." /></div>
        ) : null}
        {sp.error === "phone" ? (
          <div className="mt-1.5 rounded-xl bg-dangersoft px-2.5 py-2 text-[12px] font-bold text-danger"><T ar="اكتبي رقم صحيح (10 إلى 15 رقم)." /></div>
        ) : null}
        {sp.error === "phonesame" ? (
          <div className="mt-1.5 rounded-xl bg-dangersoft px-2.5 py-2 text-[12px] font-bold text-danger"><T ar="ده نفس رقمك الحالي." /></div>
        ) : null}
        {sp.error === "phonetaken" ? (
          <div className="mt-1.5 rounded-xl bg-dangersoft px-2.5 py-2 text-[12px] font-bold text-danger"><T ar="الرقم ده مستخدم على حساب تاني." /></div>
        ) : null}

        <a
          href="/api/export?what=bookings"
          className="mt-2 flex h-10 items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold text-ink"
        >
          <T ar="نزّلي حجوزاتي (CSV)" />
        </a>

        <form action={requestPhoneChange} className="mt-2">
          <div className="text-[12px] font-bold text-muted"><T ar="تغيير رقم الموبايل" /></div>
          <div className="mt-1 flex gap-1.5">
            <input name="newPhone" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" className="num h-9 min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-[13px] font-semibold outline-none focus:border-rose" />
            <button className="h-9 shrink-0 rounded-xl border border-line bg-card px-2.5 text-[12px] font-bold text-ink"><T ar="اطلبي التغيير" /></button>
          </div>
          <p className="mt-1 text-[11px] font-semibold text-muted"><T ar="الطلب بيروح للمنصة للموافقة، والرقم القديم شغال لحد ما يتوافق عليه." /></p>
        </form>

        <div className="mt-2 flex gap-1.5">
          <Link href="/help" className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink"><T ar="مركز المساعدة" /></Link>
          <Link href="/terms" className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink"><T ar="شروط الاستخدام" /></Link>
          <Link href="/privacy" className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink"><T ar="سياسة الخصوصية" /></Link>
        </div>
        <div className="mt-1.5 text-center text-[11px] font-semibold text-muted">
          <T ar="النسخة الحالية:" /> <T ar={LEGAL_VERSION} />
        </div>

        <form action={deleteMyAccount} className="mt-2 border-t border-line pt-2">
          <div className="text-[12px] font-bold text-danger"><T ar="حذف الحساب" /></div>
          <p className="mt-0.5 text-[11px] font-semibold text-muted">
            <T ar="الحساب بيتقفل ومش هتقدر تدخلي تاني. حجوزاتك وفلوسك بتفضل في سجلات الصالون زي ما هي." />
          </p>
          <input name="reason" placeholder="سبب الحذف (اختياري)" className="mt-1 h-9 w-full rounded-xl border border-line bg-card px-2 text-[12px] font-semibold outline-none focus:border-rose" />
          <button className="mt-1.5 h-9 w-full rounded-xl border border-danger/40 bg-dangersoft text-[12px] font-bold text-danger">
            <T ar="أكدي حذف حسابي" />
          </button>
        </form>
      </div>

      <div className="mx-[22px] mt-3 flex gap-2">
        <a href={supportHref} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-wa text-[13px] font-bold text-white">
          <IconWhatsApp size={14} /> <T ar="كلمي الدعم" /> </a>
        <form action={logout} className="flex-1">
          <button className="h-11 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-soft"><T ar="خروج" /></button>
        </form>
      </div>
      <div className="mt-3 text-center text-[13px] font-semibold text-muted"> <T ar="Touch · لمسة — الدفع في الصالون، أو للكوافيرة في الآخر في الحجز المنزلي. Touch مش بتقبض من العميلة" /> </div>

      {/* the editor itself: a view inside this page, so no new route is deployed */}
      {sp.edit ? (
        <div className="fixed inset-0 z-[900] overflow-y-auto bg-blush">
          <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-10">
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-blush/95 px-[22px] py-3 backdrop-blur">
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-kufi text-[17px] font-bold"><T ar="بياناتي" /></h1>
                <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar="اسمك وصورتك ومنطقتك" /></div>
              </div>
              <Link href="/account" className="grid tap44 h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-ink shadow-soft">
                <IconClose size={13} />
              </Link>
            </div>

            {sp.saved ? (
              <div className="mx-[22px] mt-3 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
                <T ar="اتحفظ ✓ — بياناتك اتحدثت" />
              </div>
            ) : null}

            <div className="px-[22px] pt-3">
              <div className="rounded-2xl bg-card p-3 shadow-soft">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-soft"><T ar="رقم موبايلك" /></span>
                  <span className="num text-[13px] font-bold text-ink" dir="ltr">{prettyPhone(user.phone)}</span>
                </div>
                <p className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
                  <T ar="الرقم ده هو حسابك — تقدري تطلبي تغييره من «حسابي وبياناتي»." />
                </p>
              </div>
            </div>

            <CustomerProfileForm name={user.name} district={user.district ?? ""} avatarUrl={user.avatarUrl} areas={areas} error={sp.error} />
          </div>
        </div>
      ) : null}
    </Shell>
  );
}
