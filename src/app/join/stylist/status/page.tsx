import Link from "next/link";
import { redirect } from "next/navigation";
import { reviewStats } from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { SERVICE_PLACE_LABEL } from "@/lib/config";
import { getMoney } from "@/lib/money-settings";
import { BtnLink, Pill, Rate } from "@/components/ui";
import { IconBack, IconCheck } from "@/components/icons";
import { T } from "@/components/t";
import { ClearDraft } from "./clear-draft";

export default async function StylistStatusPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const money = await getMoney();

  const salon = await db.salon.findUnique({ where: { ownerId: user.id }, include: { services: { orderBy: { sortOrder: "asc" } } } });
  if (!salon) redirect("/join/stylist");

  const live = (await reviewStats([salon.id])).get(salon.id);
  const pending = salon.status === "PENDING";
  const rejected = salon.status === "REJECTED";

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-10">
      <div className="flex items-center gap-2.5 px-[22px] pt-4">
        <Link href="/account" className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
          <IconBack size={15} />
        </Link>
        <h1 className="font-kufi text-[16px] font-bold">
          {pending ? <T ar="طلبك تحت المراجعة" /> : <T ar="طلبك" />}
        </h1>
      </div>

      {sp.sent ? <ClearDraft scope={user.id} /> : null}
      {sp.sent ? (
        <div className="mx-[22px] mt-3 flex items-center gap-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
          <IconCheck size={13} />
          <T ar="وصلنا طلبك ✓ — هنراجعه ونرد عليك" />
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-[22px] bg-card p-3.5 shadow-card">
        <div className="flex items-start gap-3">
          <div className="h-[54px] w-[54px] shrink-0 overflow-hidden rounded-2xl bg-blush">
            {salon.photos[0] ? <img src={salon.photos[0]} alt={salon.name} className="h-full w-full object-cover" /> : null}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-kufi text-[15px] font-bold">{salon.name}</h2>
            <div className="mt-0.5 text-[13px] font-semibold text-muted">
              {salon.district}
              {salon.type === "INDIVIDUAL" ? <> · {SERVICE_PLACE_LABEL[salon.servicePlace]}</> : null}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              {pending ? <Pill tone="amber"><T ar="تحت المراجعة" /></Pill> : null}
              {rejected ? <Pill tone="rose"><T ar="محتاج تعديل" /></Pill> : null}
              {salon.status === "APPROVED" ? <Pill tone="green"><T ar="معتمدة ✓" /></Pill> : null}
              {live && live.rating > 0 ? (
                <span className="flex items-center gap-1 text-[13px] font-extrabold text-muted">
                  <Rate value={live.rating} size={9} />
                  <span className="num">{live.reviewCount}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {rejected && salon.rejectionReason ? (
          <div className="mt-3 rounded-xl bg-dangersoft p-2.5">
            <div className="text-[13px] font-extrabold text-danger">
              <T ar="سبب الرفض" />
            </div>
            <p className="mt-1 text-[13px] leading-relaxed font-semibold text-dangerdeep">{salon.rejectionReason}</p>
          </div>
        ) : null}

        {pending ? (
          <p className="mt-3 text-[13px] leading-relaxed font-semibold text-soft">
            <T ar="صفحتك مش ظاهرة للعميلات دلوقتي. المراجعة بتاخد عادة أقل من يوم، وهنبلّغك أول ما تتعتمد." />
          </p>
        ) : null}

        {salon.status === "APPROVED" ? (
          <p className="mt-3 text-[13px] leading-relaxed font-semibold text-soft">
            <T ar="صفحتك ظاهرة في البحث دلوقتي، ولوحة التحكم فيها مواعيدك." />
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {salon.specialties.map((s) => (
            <span key={s} className="rounded-full bg-blush px-2 py-1 text-[13px] font-extrabold text-rosedeep">
              {s}
            </span>
          ))}
        </div>

        <div className="mt-3 space-y-1.5">
          {salon.services.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl bg-sheets px-2.5 py-2">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold">{s.name}</div>
                <div className="num text-[13px] font-semibold text-muted">{s.durationMin} دقيقة</div>
              </div>
              <div className="num shrink-0 text-[13px] font-extrabold text-rosedeep">{s.price / 100} ج</div>
            </div>
          ))}
        </div>

        {salon.photos.length ? (
          <div className="mt-3 flex gap-1.5 overflow-hidden">
            {salon.photos.map((p) => (
              <img key={p} src={p} alt="" className="h-[64px] w-[64px] shrink-0 rounded-xl object-cover" />
            ))}
          </div>
        ) : null}
      </div>

      {rejected ? (
        <div className="mx-[22px] mt-3">
          <BtnLink href={salon.type === "INDIVIDUAL" ? "/join/stylist" : "/join/salon"}>
            <T ar="عدّلي بياناتك وابعتي تاني" />
          </BtnLink>
        </div>
      ) : null}

      {salon.status === "APPROVED" ? (
        <div className="mx-[22px] mt-3">
          <BtnLink href="/owner">
            <T ar="افتحي لوحة التحكم" />
          </BtnLink>
        </div>
      ) : null}

      {money.subscriptionIndividual === 0 ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-ambersoft p-2.5 text-[13px] leading-relaxed font-bold text-warn">
          <T ar="سعر الاشتراك الشهري للكوافيرات لسه بيتحدد — مش هيتخصم منك حاجة قبل ما نتفق معاك." />
        </div>
      ) : null}
    </div>
  );
}
