import { adminUsers } from "@/lib/queries";
import { prettyPhone } from "@/lib/format";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

const ROLE: Record<string, { l: string; c: string }> = {
  SUPER_ADMIN: { l: "سوبر ادمن", c: "bg-rose/30 text-dangeron" },
  SALON_OWNER: { l: "صاحبة صالون", c: "bg-okdeep/30 text-okon" },
  CUSTOMER: { l: "عميلة", c: "bg-white/10 text-white/60" },
};

export default async function UsersPage() {
  const locale = await getLocale();
  const users = await adminUsers();
  const counts = users.reduce<Record<string, number>>((a, u) => ({ ...a, [u.role]: (a[u.role] ?? 0) + 1 }), {});

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="المستخدمين والصلاحيات" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {counts.SUPER_ADMIN ?? 0} <T ar="سوبر ادمن ·" /> {counts.SALON_OWNER ?? 0} <T ar="صاحبة صالون ·" /> {counts.CUSTOMER ?? 0} <T ar="عميلة" /></div>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-2.5 rounded-xl bg-white/[.07] p-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 font-kufi text-[13px] font-bold">
              {u.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{u.name}</div>
              <div className="num truncate text-[13px] font-semibold text-white/45">
                <span dir="ltr" className="num">{prettyPhone(u.phone)}</span> {u.salon ? `· ${pick(locale, u.salon.name, u.salon.nameEn)}` : ""}
              </div>
            </div>
            <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[13px] font-extrabold ${ROLE[u.role].c}`}><T ar={ROLE[u.role].l} /></span>
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/45"> <T ar="الصلاحيات دلوقتي: سوبر ادمن بيشوف كل حاجة (الصالونات، الاشتراكات، الفواتير، العمولات، المستخدمين). صاحبة الصالون بتشوف صالونها بس. تعديل صلاحيات فردية هيتفتح في المرحلة الجاية." /> </div>
    </div>
  );
}
