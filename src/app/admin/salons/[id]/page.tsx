import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { setSalonState, setServiceActive, setStaffActive } from "@/lib/admin-crud";
import { setSubscriptionRenewal, startSalonTrial } from "@/lib/admin-actions";
import { SalonForm } from "../salon-form";
import { ServiceForm, StaffForm } from "./forms";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { partsIn } from "@/lib/format";
import { subState } from "@/lib/subscription";
import { getMoney } from "@/lib/money-settings";

export default async function SalonAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const { created } = await searchParams;
  const salon = await db.salon.findUnique({
    where: { id },
    include: {
      services: { orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] },
      staff: { orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }] },
      owner: true,
      _count: { select: { bookings: true } },
    },
  });
  if (!salon) notFound();
  const subscription = await db.salonSubscription.findUnique({ where: { salonId: salon.id } });
  const money = await getMoney();
  const state = subState(subscription, money.trialDays);
  const subChip =
    state === "ACTIVE"
      ? { l: "نشط", c: "bg-okdeep/30 text-okon" }
      : state === "TRIAL"
        ? { l: "تجربة", c: "bg-okdeep/20 text-okon" }
        : state === "LATE"
          ? { l: "متأخر", c: "bg-[#7A5B2A]/40 text-warnon" }
          : state === "SUSPENDED"
            ? { l: "موقوف", c: "bg-dangerdeep/40 text-dangeron" }
            : { l: "ملغي", c: "bg-white/10 text-white/50" };

  return (
    <div className="pb-6">
      <div className="flex items-center gap-3 px-[22px] pt-5">
        <Link href="/admin/salons" className="grid tap44 h-9 w-9 place-items-center rounded-full bg-white/10 text-white/70">
          ‹
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-kufi text-[17px] font-bold">{salon.name}</h1>
          <div className="num text-[13px] font-semibold text-white/45">
            {salon.nameEn} · {salon.slug} · {salon._count.bookings} <T ar="حجز" />
          </div>
        </div>
      </div>

      {subscription ? (
        <form action={setSubscriptionRenewal} className="mx-[22px] mt-3 rounded-2xl bg-white/[.06] p-3">
          <input type="hidden" name="salonId" value={salon.id} />
          <div className="text-[13px] font-bold"><T ar="الاشتراك" /></div>
          <div className="mt-0.5">
            <span className={`rounded px-1.5 py-0.5 text-[12px] font-extrabold ${subChip.c}`}><T ar={subChip.l} /></span>
          </div>
          <div className="num mt-1 text-[12px] font-semibold text-white/45">
            <T ar="بيتجدد في" />{" "}
            {(() => {
              // the date is Cairo's, not UTC's: a renewal at midnight on the 20th is the 19th in UTC
              const p = partsIn(subscription.renewsAt, "Africa/Cairo");
              return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
            })()} · <Price p={subscription.price} />
          </div>
          <div className="mt-2 flex gap-1.5">
            <input
              type="date"
              name="renewsAt"
              defaultValue={`${partsIn(subscription.renewsAt, "Africa/Cairo").y}-${String(partsIn(subscription.renewsAt, "Africa/Cairo").m).padStart(2, "0")}-${String(partsIn(subscription.renewsAt, "Africa/Cairo").d).padStart(2, "0")}`}
              className="h-9 rounded-xl bg-white/10 px-2 text-[12px] font-semibold text-white outline-none"
            />
            <input
              name="price"
              inputMode="decimal"
              defaultValue={Math.round(subscription.price / 100)}
              className="num h-9 w-[74px] rounded-xl bg-white/10 px-2 text-[12px] font-bold text-white outline-none"
              aria-label="price"
            />
            <button className="h-9 flex-1 rounded-xl bg-rose text-[12px] font-bold text-white"><T ar="تحديث الاشتراك" /></button>
          </div>
        </form>
      ) : (
        <div className="mx-[22px] mt-3 rounded-2xl border border-[#7A5B2A]/40 bg-[#3A2A16]/60 p-3">
          <div className="text-[13px] font-bold text-warnon"><T ar="من غير اشتراك خالص" /></div>
          <div className="mt-1 text-[12px] font-semibold leading-relaxed text-white/55">
            <T ar="الصالون معتمد ومفيش له صف اشتراك. ابدئي التجربة ({days} يوم) وبعدها بيتحسب اشتراك شهر." vars={{ days: money.trialDays }} />
          </div>
          <form action={startSalonTrial} className="mt-2">
            <input type="hidden" name="salonId" value={salon.id} />
            <button className="h-9 w-full rounded-xl bg-rose text-[12px] font-bold text-white"><T ar="ابدئي تجربة {days} يوم" vars={{ days: money.trialDays }} /></button>
          </form>
        </div>
      )}

      {!salon.nameEn || !salon.phone ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-[#3A2A16]/70 p-2.5 text-[13px] font-bold text-warnon">
          <T ar="بيانات ناقصة: " />
          {!salon.nameEn ? <T ar="الاسم بالإنجليزي · " /> : null}
          {!salon.phone ? <T ar="رقم التليفون · " /> : null}
          <T ar="كمّليها عشان الصالون يبان صح في وضع الإنجليزي." />
        </div>
      ) : null}

      {created ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-okdeep/30 p-2.5 text-[13px] font-bold text-okon">
          <T ar="الصالون اتضاف ✓ ظاهر دلوقتي في اللوحة والبحث." />
        </div>
      ) : null}

      {/* state controls: big, labelled, and on this page - Amr looked here first */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.06] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold text-white/60"><T ar="حالة الصالون" /></span>
          <span
            className={`rounded-lg px-2 py-1 text-[13px] font-extrabold ${
              salon.isSuspended
                ? "bg-dangerdeep/40 text-dangeron"
                : salon.hiddenFromSearch
                  ? "bg-white/12 text-white/70"
                  : "bg-okdeep/30 text-okon"
            }`}
          >
            {salon.isSuspended ? <T ar="موقوف — مش شغال" /> : salon.hiddenFromSearch ? <T ar="مخفي من البحث" /> : <T ar="نشط وظاهر" />}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <form action={setSalonState}>
            <input type="hidden" name="id" value={salon.id} />
            <input type="hidden" name="next" value={salon.hiddenFromSearch ? "show" : "hide"} />
            <button className="flex h-[44px] w-full items-center justify-center rounded-xl bg-white/12 text-[13px] font-bold text-white">
              {salon.hiddenFromSearch ? <T ar="إظهار في البحث" /> : <T ar="إخفاء من البحث" />}
            </button>
          </form>
          <form action={setSalonState}>
            <input type="hidden" name="id" value={salon.id} />
            <input type="hidden" name="next" value={salon.isSuspended ? "activate" : "suspend"} />
            <button
              className={`flex h-[44px] w-full items-center justify-center rounded-xl text-[13px] font-bold ${
                salon.isSuspended ? "bg-okdeep/40 text-okon" : "bg-dangerdeep/40 text-dangeron"
              }`}
            >
              {salon.isSuspended ? <T ar="رجّعيه للعمل" /> : <T ar="إيقاف مؤقت" />}
            </button>
          </form>
        </div>
        <p className="mt-2 text-[13px] font-semibold leading-relaxed text-white/40">
          <T ar="الإخفاء بيشيله من البحث بس ويفضل في اللوحة. الإيقاف بيمنع أي حجز جديد ويشيله من البحث كمان." />
        </p>
      </div>

      <h2 className="px-[22px] pt-6 font-kufi text-[14px] font-bold"><T ar="بيانات الصالون" /></h2>
      <SalonForm
        mode="edit"
        values={{
          id: salon.id,
          name: salon.name,
          nameEn: salon.nameEn ?? "",
          type: salon.type,
          district: salon.district,
          districtEn: salon.districtEn ?? "",
          address: salon.address,
          addressEn: salon.addressEn ?? "",
          phone: salon.phone ?? "",
          tagline: salon.tagline,
          taglineEn: salon.taglineEn ?? "",
          coverPhoto: salon.coverPhoto,
          openUntil: salon.openUntil,
          lat: salon.lat,
          lng: salon.lng,
        }}
      />

      <h2 className="px-[22px] pt-4 font-kufi text-[14px] font-bold"><T ar="الفريق" /></h2>
      <div className="px-[22px]">
        {salon.staff.map((s) => (
          <div key={s.id} className="mt-2 flex items-center gap-2.5 rounded-2xl bg-white/[.06] p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.photo ?? "/photos/team1.jpg"} alt="" className="h-10 w-10 rounded-full object-cover" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">
                {s.name} <span className="text-white/40">· {s.nameEn}</span>
              </div>
              <div className="text-[13px] font-semibold text-white/45">
                {s.title} · {s.titleEn ?? "—"}
                {!s.isActive ? <span className="ms-1 text-dangeron">· <T ar="موقوفة" /></span> : null}
              </div>
            </div>
            <form action={setStaffActive}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="active" value={s.isActive ? "0" : "1"} />
              <button className="h-[30px] rounded-lg bg-white/10 px-2 text-[13px] font-bold text-white/70">
                {s.isActive ? <T ar="إيقاف" /> : <T ar="تفعيل" />}
              </button>
            </form>
          </div>
        ))}
        <StaffForm salonId={salon.id} />
      </div>

      <h2 className="px-[22px] pt-5 font-kufi text-[14px] font-bold"><T ar="الخدمات" /></h2>
      <div className="px-[22px]">
        {salon.services.map((s) => (
          <div key={s.id} className="mt-2 flex items-center gap-2.5 rounded-2xl bg-white/[.06] p-2.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">
                {s.name} <span className="text-white/40">· {s.nameEn}</span>
              </div>
              <div className="num text-[13px] font-semibold text-white/45">
                <Price p={s.price} currency={salon.currency as any} /> · {s.durationMin} <T ar="دقيقة" />
                {!s.isActive ? <span className="ms-1 text-dangeron">· <T ar="موقوفة" /></span> : null}
              </div>
            </div>
            <form action={setServiceActive}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="active" value={s.isActive ? "0" : "1"} />
              <button className="h-[30px] rounded-lg bg-white/10 px-2 text-[13px] font-bold text-white/70">
                {s.isActive ? <T ar="إيقاف" /> : <T ar="تفعيل" />}
              </button>
            </form>
          </div>
        ))}
        <ServiceForm salonId={salon.id} />
      </div>
    </div>
  );
}
