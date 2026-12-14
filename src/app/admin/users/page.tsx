import { adminUserCounts, adminUsers } from "@/lib/queries";
import { setUserActive } from "@/lib/user-actions";
import { UserForm } from "./user-form";
import { prettyPhone } from "@/lib/format";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

const STYLIST = { l: "كوافيرة حرة", c: "bg-rose/30 text-dangeron" };

const ROLE: Record<string, { l: string; c: string }> = {
  SUPER_ADMIN: { l: "سوبر ادمن", c: "bg-rose/30 text-dangeron" },
  SALON_OWNER: { l: "صاحبة صالون", c: "bg-okdeep/30 text-okon" },
  CUSTOMER: { l: "عميلة", c: "bg-white/10 text-white/60" },
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const [users, totals] = await Promise.all([adminUsers(), adminUserCounts()]);
  const { counts, blocked, stylists, salonOwners } = totals;

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="المستخدمين والصلاحيات" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {counts.SUPER_ADMIN ?? 0} <T ar="سوبر ادمن ·" /> {salonOwners} <T ar="صاحبة صالون ·" /> {stylists} <T ar="كوافيرة حرة ·" /> {counts.CUSTOMER ?? 0} <T ar="عميلة" />
          {blocked ? <> · {blocked} <T ar="موقوفة" /></> : null}
        </div>
      </div>

      {sp.done === "blocked" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="تم إيقاف الحساب ✓ — مش هتقدر تدخل، وصفحتها اختفت من البحث" /></div>
      ) : null}
      {sp.done === "active" ? (
        <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم رجوع الحساب ✓ — تقدر تدخل وتظهر في البحث تاني" /></div>
      ) : null}

      <UserForm />

      <div className="mt-3 space-y-1.5 px-[22px]">
        {users.map((u) => (
          <div key={u.id} className="rounded-xl bg-white/[.07] p-2.5">
            <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 font-kufi text-[13px] font-bold">
              {u.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-tight font-bold">{u.name}</div>
              <div className="num truncate text-[13px] font-semibold text-white/45">
                <span dir="ltr" className="num">{prettyPhone(u.phone)}</span> {u.salon ? `· ${pick(locale, u.salon.name, u.salon.nameEn)}` : ""}
              </div>
            </div>
            {/* a freelance stylist is a SALON_OWNER row whose page is her own: name her by what she is */}
            <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[13px] font-extrabold ${(u.salon?.type === "INDIVIDUAL" ? STYLIST : ROLE[u.role]).c}`}>
              <T ar={(u.salon?.type === "INDIVIDUAL" ? STYLIST : ROLE[u.role]).l} />
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className={`num shrink-0 rounded-md px-1.5 py-0.5 text-[13px] font-extrabold ${u.isActive ? "bg-oksoft text-ok" : "bg-dangersoft text-danger"}`}>
              {u.isActive ? <T ar="نشطة" /> : <T ar="موقوفة" />}
            </span>
            <form action={setUserActive}>
              <input type="hidden" name="id" value={u.id} />
              <input type="hidden" name="active" value={u.isActive ? "0" : "1"} />
              <button className={`flex h-[34px] items-center justify-center rounded-xl px-3 text-[13px] font-bold ${u.isActive ? "bg-dangersoft text-danger" : "bg-oksoft text-ok"}`}>
                {u.isActive ? <T ar="إيقاف" /> : <T ar="رجّعيها" />}
              </button>
            </form>
          </div>
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/45"> <T ar="الصلاحيات دلوقتي: سوبر ادمن بيشوف كل حاجة (الصالونات، الاشتراكات، الفواتير، العمولات، المستخدمين). صاحبة الصالون بتشوف صالونها بس. الحساب الموقوف مش بيدخل، وصفحتها بتختفي من البحث ومحدش يقدر يحجز معاها لحد ما ترجعيها." /> </div>
    </div>
  );
}
