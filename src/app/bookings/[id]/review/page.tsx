import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { customerPendingCount } from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { CustomerNav, Shell } from "@/components/nav";
import { TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { createReview } from "@/lib/review-actions";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { longDateIn, clockIn } from "@/lib/format";

const ERRORS: Record<string, string> = {
  notyet: "التقييم بيتفتح بعد الزيارة",
  already: "الزيارة دي اتقيّمت خلاص",
  rating: "اختاري عدد النجوم الأول",
};

export default async function ReviewVisit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");

  const booking = await db.booking.findFirst({
    where: { id, customerId: user.id },
    include: {
      salon: { select: { slug: true, name: true, nameEn: true, timezone: true } },
      service: { select: { name: true, nameEn: true } },
      review: true,
    },
  });
  if (!booking) notFound();
  const pending = await customerPendingCount(user.id);

  const open = user.role === "CUSTOMER" && booking.status === "COMPLETED" && !booking.review;
  const provider = locale === "en" && booking.salon.nameEn ? booking.salon.nameEn : booking.salon.name;
  const service = locale === "en" && booking.service.nameEn ? booking.service.nameEn : booking.service.name;

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <TopBar title={translate(locale, "قيّمي الزيارة")} sub={provider} back="/bookings" />
      <div className="px-[22px] pt-2">
        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold">{service}</div>
          <div className="num mt-0.5 text-[13px] font-semibold text-muted">
            {longDateIn(booking.startsAt, locale, booking.salon.timezone)} · {clockIn(booking.startsAt, locale, booking.salon.timezone)}
          </div>
        </div>

        {sp.error && ERRORS[sp.error] ? (
          <div className="mt-3 rounded-xl bg-dangersoft px-3 py-2 text-[13px] font-bold text-danger">{translate(locale, ERRORS[sp.error])}</div>
        ) : null}

        {open ? (
          <form action={createReview} className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
            <input type="hidden" name="bookingId" value={booking.id} />
            <div className="text-[13px] font-bold"><T ar="تقييمك" /></div>
            <div dir="ltr" className="mt-2 flex items-center justify-start gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <label
                  key={n}
                  className="cursor-pointer text-[30px] leading-none text-line [&:has(input:checked)]:text-warn [&:has(~label_input:checked)]:text-warn"
                >
                  <input type="radio" name="rating" value={n} defaultChecked={n === 5} className="sr-only" />
                  ★
                </label>
              ))}
            </div>
            <div className="mt-3 text-[13px] font-bold"><T ar="اكتبي رأيك (اختياري)" /></div>
            <textarea
              name="text"
              rows={4}
              maxLength={400}
              placeholder={translate(locale, "الخدمة كانت عاملة إيه؟")}
              className="mt-1.5 w-full rounded-xl border border-line bg-sheets p-2.5 text-[13px] font-semibold text-ink outline-none"
            />
            <button className="mt-3 h-11 w-full rounded-xl grad-rose text-[13px] font-bold text-white">
              <T ar="إرسال التقييم" />
            </button>
            <div className="mt-2 text-center text-[13px] font-semibold text-muted">
              <T ar="تقييم واحد لكل زيارة — بيظهر باسمك على صفحة الصالون" />
            </div>
          </form>
        ) : (
          <div className="mt-3 rounded-2xl bg-card p-4 text-center shadow-soft">
            <div className="text-[13px] font-bold">
              {booking.review ? <T ar="الزيارة دي اتقيّمت خلاص" /> : <T ar="التقييم بيتفتح بعد الزيارة" />}
            </div>
            {booking.review ? (
              <div className="mt-1 text-[13px] font-semibold text-muted">
                <T ar="شكراً لتقييمك" /> · {booking.review.rating.toFixed(1)} ★
              </div>
            ) : null}
            <Link href={`/salon/${booking.salon.slug}`} className="mt-3 inline-flex h-9 items-center rounded-xl bg-blush px-3 text-[13px] font-bold text-rosedeep">
              <T ar="بطاقة الصالون" />
            </Link>
          </div>
        )}
      </div>
    </Shell>
  );
}
