import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { partsIn } from "@/lib/format";
import { phoneHint, phonePlaceholder } from "@/lib/phone";
import { ManualBookingForm } from "./form";

export const dynamic = "force-dynamic";

/**
 * A booking the salon makes itself: a phone call, a walk-in, the client who always comes
 * on the same day. The screen asks only what the salon knows at that moment — who, what,
 * with whom, when, and whether the money was taken — and the booking it writes is a real
 * one from there on: it holds its slot, it shows in the day, and it carries the stamp and
 * the commission of any other visit.
 */
export default async function NewBookingPage() {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");

  const [services, team] = await Promise.all([
    db.service.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.staffMember.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  // the field starts at the minute the salon is standing in, in the salon's own clock
  const p = partsIn(new Date(), salon.timezone);
  const pad = (n: number) => String(n).padStart(2, "0");
  const nowLocal = `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;

  return (
    <div className="px-[22px] pb-10">
      <TopBar title={t("حجز يدوي")} sub={salon.name} back="/owner" />

      <div className="mt-2 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="حجز من الصالون" /></div>
        <div className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
          <T ar="لمكالمة تليفون أو زيارة من غير حجز — الحجز ده بيتسجل باسم الصالون، وبيتحسب زي أي حجز تاني: بياخد وقته في اليوم، وبيتحسبله ختم وعمولة." />
        </div>
      </div>

      {services.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted">
          <T ar="مفيش خدمات ظاهرة على صفحتك — ضيفي خدمة الأول من بطاقتك" />
        </div>
      ) : (
        <ManualBookingForm
          services={services.map((s) => ({
            id: s.id,
            name: locale === "en" && s.nameEn ? s.nameEn : s.name,
            price: s.price,
            durationMin: s.durationMin,
          }))}
          team={team.map((s) => ({ id: s.id, name: locale === "en" && s.nameEn ? s.nameEn : s.name }))}
          nowLocal={nowLocal}
          phoneHint={phoneHint(salon.country)}
          phonePlaceholder={phonePlaceholder(salon.country)}
        />
      )}
    </div>
  );
}
