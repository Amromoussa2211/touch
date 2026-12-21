import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { customerProfile, ownerSalon } from "@/lib/queries";
import { Pill, TopBar } from "@/components/ui";
import { IconCash, IconCard, IconCheck, IconStamp, IconWhatsApp, IconStar } from "@/components/icons";
import { formatEGP } from "@/lib/money";
import { clock, longDate, shortDate, clockIn, longDateIn, shortDateIn } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { NoteForm } from "./note-form";
import { T } from "@/components/t";
import { Avatar } from "@/components/avatar";
import { Clock, LongDate, Price, ShortDate } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string; reward?: string; error?: string }> }) {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = (await currentUser())!;
  const salon = (await ownerSalon(user.id))!;
  const { id } = await params;
  const sp = await searchParams;
  const data = await customerProfile(salon.id, id);
  if (!data) notFound();
  const { customer, bookings, note, loyalty, redemptions, visits, spent, upcoming, unpaid } = data;
  const done = bookings.filter((b) => b.status === "COMPLETED").slice(0, 8);

  return (
    <div className="pb-4">
      <TopBar title="ملف العميلة" sub={`${salon.name} · ${salon.district}`} back="/owner/customers" />

      {sp.paid ? (
        <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"> <T ar="تم تسجيل الدفع ✓ · العميلة هتشوفه في حسابها" /> </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-[22px] bg-card p-4 shadow-card">
        <div className="flex items-center gap-3">
          <Avatar url={customer.avatarUrl} name={customer.name} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-kufi text-[15px] font-bold">{customer.name}</span>
              {customer.isVip ? <Pill tone="rose">VIP</Pill> : null}
              <span className="num flex items-center gap-0.5 text-[13px] font-extrabold text-warn">
                <IconStar size={9} className="text-warn" />
                {customer.clientRating.toFixed(1)}
              </span>
            </div>
            <div className="mt-0.5 text-[13px] font-semibold text-muted">
              عميلة من <ShortDate at={customer.createdAt} /> · {customer.district ?? "المعادي"}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-blush p-2.5 text-center">
          <div>
            <div className="num font-kufi text-[15px] font-bold">{visits}</div>
            <div className="text-[13px] font-semibold text-muted"><T ar="زيارة" /></div>
          </div>
          <div>
            <div className="num font-kufi text-[15px] font-bold"><Price p={spent} /></div>
            <div className="text-[13px] font-semibold text-muted"><T ar="إجمالي صرفت" /></div>
          </div>
          <div>
            <div className="num font-kufi text-[15px] font-bold">
              {loyalty ? `${loyalty.stamps}/${loyalty.total}` : "0/10"}
            </div>
            <div className="text-[13px] font-semibold text-muted"><T ar="أختام الكارت" /></div>
          </div>
        </div>
      </div>

      {sp.reward ? (
        <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
          <T ar="تم استخدام المكافأة ✓ — الزيارة اتسجلت بصفر والكارت رجع من الأول" />
        </div>
      ) : null}
      {loyalty && loyalty.stamps >= loyalty.total ? (
        <div className="mx-5 mt-2 flex items-center gap-2 rounded-xl bg-mintsoft p-2.5 text-[13px] font-bold text-ok">
          <IconStamp size={13} /> <T ar="كارت العميلة كامل — مكافأة جاهزة للاستخدام" />
        </div>
      ) : null}

      {redemptions.length ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold text-muted"><T ar="مكافآت استخدمتها" /></div>
          <div className="mt-1.5 space-y-1">
            {redemptions.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-[13px]">
                <span className="font-bold">{r.note ?? "خدمة مجانية"}</span>
                <span className="num text-[13px] font-semibold text-muted"><ShortDate at={r.createdAt} /></span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {upcoming ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-muted"><T ar="الحجز الجاي" /></span>
            <Pill tone={upcoming.status === "PENDING" ? "amber" : "green"}>{upcoming.status === "PENDING" ? "بانتظار الرد" : "مؤكد"}</Pill>
          </div>
          <div className="num mt-1 text-[13px] font-bold">
            <LongDate at={upcoming.startsAt} tz={salon.timezone} /> · <Clock at={upcoming.startsAt} tz={salon.timezone} />
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="num text-[13px] font-semibold text-muted">
              {upcoming.service.name} · {upcoming.durationMin} <T ar="دقيقة" /> {upcoming.staff ? `· مع ${upcoming.staff.name}` : ""}
            </span>
            <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={upcoming.price} /></b>
          </div>
          <div className="mt-2 flex gap-2">
            <a
              href={waLink(customer.phone, `${t("أهلاً")} ${customer.name}، ${t("تأكيد حجز")} ${upcoming.service.name} ${t("يوم")} ${longDateIn(upcoming.startsAt, locale, salon.timezone)} ${t("الساعة")} ${clockIn(upcoming.startsAt, locale, salon.timezone)}`)}
              target="_blank"
              rel="noreferrer"
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-wa text-[13px] font-bold text-white"
            >
              <IconWhatsApp size={13} /> <T ar="تأكيد على واتساب" /> </a>
            {upcoming && !upcoming.payment ? (
              <Link
                href={`/owner/customers/${customer.id}/pay?booking=${upcoming.id}`}
                className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold text-soft"
              > <T ar="تسجيل الدفع" /> </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="آخر الزيارات" /></h3>
        <span className="num text-[13px] font-bold text-muted">{done.length} <T ar="من" /> {visits}</span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {done.map((b) => (
          <div key={b.id} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
            <div className="w-[46px] shrink-0 text-center">
              <div className="num font-kufi text-[13px] font-bold leading-tight"><ShortDate at={b.startsAt} tz={salon.timezone} /></div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{b.service.name}</div>
              <div className="truncate text-[13px] font-semibold text-muted">
                <span className="num">{b.durationMin}</span><T ar="دقيقة" /> {b.staff ? `· مع ${b.staff.name}` : ""}
              </div>
            </div>
            <div className="shrink-0 text-left">
              <div className="num text-[13px] font-extrabold"><Price p={b.price} /></div>
              <div className="flex items-center justify-end gap-0.5 text-[13px] font-bold text-muted">
                {b.payment?.method === "CARD" ? <IconCard size={8} /> : <IconCash size={8} />}
                {b.payment ? (b.payment.method === "CASH" ? "كاش" : "كارت") : "—"}
              </div>
            </div>
          </div>
        ))}
        {done.length === 0 ? <div className="rounded-xl bg-card p-4 text-center text-[13px] font-semibold text-muted"><T ar="مفيش زيارات مسجلة" /></div> : null}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center gap-1.5 text-[13px] font-bold">
          <IconStamp size={12} className="text-rosedeep" /> <T ar="ملاحظات" /> </div>
        <NoteForm customerId={customer.id} initial={note ?? ""} />
      </div>

      <div className="mx-[22px] mt-3 flex gap-2">
        {unpaid.length ? (
          // one unpaid visit is not a guess, it is the only answer; several go to the picker
          <Link
            href={
              unpaid.length === 1
                ? `/owner/customers/${customer.id}/pay?booking=${unpaid[0].id}`
                : `/owner/customers/${customer.id}/pay`
            }
            className="grad-rose flex h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl font-kufi text-[13px] font-bold text-white"
          >
            <IconCheck size={14} /> <T ar="تسجيل دفع الزيارة" />
            {unpaid.length > 1 ? <span className="num">({unpaid.length})</span> : null}
          </Link>
        ) : (
          // nothing to collect: the file says so instead of opening a screen with nothing on it
          <div className="flex h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-2 font-kufi text-[13px] font-bold text-muted">
            <IconCheck size={14} className="text-ok" /> <T ar="مفيش زيارة مستنية دفع" />
          </div>
        )}
        <a
          href={waLink(customer.phone, `أهلاً ${customer.name} 🤍`)}
          target="_blank"
          rel="noreferrer"
          className="flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-wa text-white"
        >
          <IconWhatsApp size={17} />
        </a>
      </div>
    </div>
  );
}
