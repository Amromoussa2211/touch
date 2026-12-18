import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { completeSignup } from "@/lib/auth-actions";
import { Btn, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { AvatarPicker } from "@/components/avatar-picker";
import { providerStats, districtsFor } from "@/lib/queries";
import { COUNTRY_COOKIE } from "@/lib/country-pref";
import { SIGNUP_TYPE_COOKIE } from "@/lib/session";

export default async function NamePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const jar = await cookies();
  const stats = await providerStats();
  if (!jar.get("touch_pending_phone")?.value) redirect("/login");
  // the market she signed in from: the same areas the filter offers there, not a shorter list
  const market = jar.get(COUNTRY_COOKIE)?.value ?? "EG";
  const picked = jar.get(SIGNUP_TYPE_COOKIE)?.value ?? "customer";
  const areas = (await districtsFor({ country: market })).map((d) => d.name);
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-5">
      <TopBar
        title="اسمك ومنطقتك"
        sub={picked === "customer" ? "عشان نوريكي الصالونات القريبة منك الأول." : "بنسجّل الاسم والمنطقة اللي هيظهر بها شغلك."}
        back="/login/otp"
      />
      {picked !== "customer" ? (
        <div className="mt-2 rounded-xl bg-mintsoft p-2.5 text-[13px] font-bold text-ok">
          {picked === "salon" ? (
            <T ar="بتسجّلي صالون — بعد الخطوة دي بنكمّل بيانات الصالون وخدماته." />
          ) : (
            <T ar="بتسجّلي ككوافيرة حرة — بعد الخطوة دي بنكمّل بيانات شغلك وأسعارك." />
          )}
        </div>
      ) : null}
      <form action={completeSignup} className="mt-1 flex flex-1 flex-col pb-6">
        <div className="flex flex-col gap-[clamp(12px,2.2vh,22px)]">
        <div>
        <label className="text-[13px] font-bold text-soft"><T ar="اسمك" /></label>
        <input
          name="name"
          defaultValue=""
          placeholder="الاسم بالكامل"
          className="mt-2 h-[clamp(48px,6.4vh,64px)] w-full rounded-2xl bg-card px-4 text-[14px] font-bold shadow-soft outline-none"
        />
        {error === "name" ? <div className="mt-2 text-[13px] font-bold text-danger"><T ar="اكتبي اسمك (3 حروف على الأقل)" /></div> : null}

        </div>
        <div>
        <label className="text-[13px] font-bold text-soft"><T ar="منطقتك" /></label>
        <div className="mt-2 flex flex-wrap gap-2">
          {areas.map((d, i) => (
            <label key={d} className="cursor-pointer">
              <input type="radio" name="district" value={d} defaultChecked={i === 0} className="peer sr-only" />
              <span className="flex h-[34px] items-center rounded-full border border-line bg-card px-3 text-[13px] font-bold text-soft peer-checked:border-ink peer-checked:bg-sel peer-checked:text-selfg">
                <T ar={d} />
              </span>
            </label>
          ))}
        </div>
        </div>
        <div>
        <label className="text-[13px] font-bold text-soft"><T ar="صورتك (اختياري)" /></label>
        <div className="mt-2 rounded-2xl bg-card p-3 shadow-soft">
          <AvatarPicker hint={picked === "customer" ? undefined : "اختياري — بتظهر للعميلات على صفحتك"} />
        </div>
        <p className="mt-3 text-[13px] leading-relaxed font-semibold text-muted"> <T ar="المنطقة بتحدد نتايج البحث والمسافات — تقدري تغيريها في أي وقت من حسابك." /> </p>
        </div>
        </div>
        <div className="relative min-h-[56px] flex-1 overflow-hidden rounded-3xl max-h-[55vh]">
          <img src="/photos/lavender.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-4 pb-3 pt-8 text-right">
            <div className="text-[13px] font-bold text-white">{picked === "customer" ? <T ar="أول ما تخلصي، بنوريكي الصالونات القريبة" /> : <T ar="بعد الخطوة دي بنكمّل بيانات شغلك" />}</div>
            <div className="text-[13px] font-semibold text-white/80"><span className="num">{stats.providers}</span> <T ar="مزوّد في" /> <span className="num">{stats.countries}</span> <T ar="دول" /></div>
          </div>
        </div>
        <div className="mt-[clamp(16px,2.4vh,26px)]">
          <Btn><T ar="كمّلي" /></Btn>
        </div>
      </form>
    </div>
  );
}
