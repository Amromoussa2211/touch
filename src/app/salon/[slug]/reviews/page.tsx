import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { customerPendingCount, reviewStats } from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { CustomerNav, Shell } from "@/components/nav";
import { Rate, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { longDateIn } from "@/lib/format";
import { IconChevron, IconStar } from "@/components/icons";

const PAGE = 20;

export default async function AllReviews({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");

  const salon = await db.salon.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, nameEn: true, timezone: true },
  });
  if (!salon) notFound();

  const requestedPage = Number(sp.page ?? "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1000000 ? requestedPage : 1;
  const [rows, total, stats, pending] = await Promise.all([
    db.review.findMany({
      where: { salonId: salon.id, status: "VISIBLE" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: { customer: { select: { name: true } } },
    }),
    db.review.count({ where: { salonId: salon.id, status: "VISIBLE" } }),
    reviewStats([salon.id]),
    customerPendingCount(user.id),
  ]);
  const live = stats.get(salon.id) ?? { rating: 0, reviewCount: 0 };
  const name = locale === "en" && salon.nameEn ? salon.nameEn : salon.name;
  const hasMore = page * PAGE < total;

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <TopBar title={translate(locale, "كل التقييمات")} sub={name} back={`/salon/${salon.slug}`} />
      <div className="flex items-center gap-2 px-[22px] pt-2">
        <span className="flex items-center gap-1 text-[15px] font-extrabold">
          <IconStar size={14} className="text-warn" />
          <span className="num">{live.rating.toFixed(1)}</span>
        </span>
        <span className="num text-[13px] font-semibold text-muted">
          {live.reviewCount} <T ar="تقييم" />
        </span>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
            <T ar="مفيش تقييمات لسه — كوني أول واحدة" />
          </div>
        ) : null}
        {rows.map((r) => {
          const text = locale === "en" ? (r.textEn ?? r.text) : r.text;
          return (
          <div key={r.id} className="rounded-2xl bg-card p-2.5 shadow-soft">
            <div className="flex items-center justify-between">
              <span className="truncate text-[13px] font-bold">
                {r.customer.name}
              </span>
              <Rate value={r.rating} size={9} />
            </div>
            {text ? <p className="mt-1 text-[13px] leading-relaxed font-semibold text-soft">{text}</p> : null}
            <div className="num mt-1 text-[13px] font-semibold text-muted">{longDateIn(r.createdAt, locale, salon.timezone)}</div>
          </div>
          );
        })}
      </div>

      {hasMore ? (
        <div className="mt-3 px-[22px]">
          <Link
            href={`/salon/${salon.slug}/reviews?page=${page + 1}`}
            className="flex h-11 items-center justify-center gap-1 rounded-xl bg-card text-[13px] font-bold text-rosedeep shadow-soft"
          >
            <T ar="عرض المزيد" /> <IconChevron size={12} className="rotate-90" />
          </Link>
        </div>
      ) : null}
    </Shell>
  );
}
