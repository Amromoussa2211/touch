import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { customerPendingCount } from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { CustomerNav, Shell } from "@/components/nav";
import { Rate, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { longDateIn } from "@/lib/format";
import { IconChevron } from "@/components/icons";

export default async function MyReviews() {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const [rows, pending] = await Promise.all([
    db.review.findMany({
      where: { customerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: { salon: { select: { slug: true, name: true, nameEn: true, timezone: true } } },
    }),
    customerPendingCount(user.id),
  ]);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <TopBar title={translate(locale, "تقييماتي")} sub={translate(locale, "اللي كتبتيه بعد زياراتك")} back="/account" />
      <div className="mt-2 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
            <T ar="لسه مقيّمتش زيارة — بعد أي زيارة خلصت تقدري تكتبي رأيك" />
          </div>
        ) : null}
        {rows.map((r) => {
          const text = locale === "en" ? (r.textEn ?? r.text) : r.text;
          return (
          <Link key={r.id} href={`/salon/${r.salon.slug}`} className="block rounded-2xl bg-card p-2.5 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[13px] font-bold">
                {locale === "en" && r.salon.nameEn ? r.salon.nameEn : r.salon.name}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <Rate value={r.rating} size={9} />
                <IconChevron size={11} className="text-muted" />
              </span>
            </div>
            {text ? <p className="mt-1 text-[13px] leading-relaxed font-semibold text-soft">{text}</p> : null}
            {r.status === "HIDDEN" ? (
              <div className="mt-1 rounded-xl bg-dangersoft px-2 py-1.5 text-[12px] font-bold text-danger">
                <T ar="التقييم ده اتخفى عن الصفحة" />{r.hiddenReason ? <> · <T ar="السبب:" /> {r.hiddenReason}</> : null}
              </div>
            ) : null}
            <div className="num mt-1 text-[13px] font-semibold text-muted">{longDateIn(r.createdAt, locale, r.salon.timezone)}</div>
          </Link>
          );
        })}
      </div>
    </Shell>
  );
}
