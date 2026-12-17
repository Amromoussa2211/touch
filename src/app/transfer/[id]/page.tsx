import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { formatEGP } from "@/lib/money";
import { longDate, clock } from "@/lib/format";
import { periodLabel } from "@/lib/money-ledger";

export const dynamic = "force-dynamic";

/**
 * The receipt for a transfer the platform recorded to a salon.
 *
 * It says only what was recorded: how much, for which month, by which method, with
 * which reference and when. It is not a payment confirmation from a bank.
 */
export default async function TransferReceipt({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;

  const transfer = await db.salonTransfer.findUnique({
    where: { id },
    include: { salon: { select: { id: true, name: true, nameEn: true, ownerId: true } } },
  });
  if (!transfer) notFound();
  const isOwner = transfer.salon.ownerId === user.id;
  if (!isOwner && user.role !== "SUPER_ADMIN") notFound();

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-[#FAF8FF] px-[18px] pb-10 pt-4 text-[#3A2229]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#6D3FD6] text-[15px] font-extrabold text-[#FAF8FF]">T</span>
          <span className="text-[17px] font-extrabold">Touch</span>
          <span className="text-[11px] font-bold text-[#6D3FD6]/85">لمسة</span>
        </div>
        <span className="rounded-full bg-[#EDE7FE] px-2.5 py-1 text-[10px] font-bold text-[#6B5158]">إيصال تحويل · Transfer receipt</span>
      </div>

      <div className="mt-3 rounded-[18px] border border-[#EDE7FE] bg-white px-4 py-5 text-center shadow-[0_10px_26px_-14px_rgba(58,24,32,.35)]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#12864A] text-white shadow-[0_10px_18px_-8px_rgba(18,134,74,.55)]">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 12.5l5 5 10-11" />
          </svg>
        </span>
        <div className="mt-2 text-[18px] font-extrabold">{transfer.salon.name}</div>
        <div className="mt-0.5 text-[11px] font-semibold text-[#6B5158]">تحويل مسجّل · Recorded transfer</div>
        <div className="mt-3 flex items-baseline justify-center gap-1.5 text-[#6D3FD6]">
          <b className="num text-[34px] font-extrabold leading-none">{formatEGP(transfer.amount).replace(/\s*ج\.م/, "")}</b>
          <span className="text-[13px] font-extrabold">ج.م <i className="not-italic text-[10px] font-semibold text-[#5E4B52]">EGP</i></span>
        </div>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E7F5EC] px-2.5 py-1 text-[11px] font-bold text-[#0F6B3B]">
          <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#12864A]" />
          عن شهر {periodLabel(transfer.period)} · {transfer.method}
        </div>
      </div>

      <div className="mt-3 rounded-[16px] border border-[#EDE7FE] bg-white px-3.5 py-1 shadow-[0_6px_18px_-14px_rgba(58,24,32,.3)]">
        {[
          { k: "الصالون", ke: "Salon", v: transfer.salon.name },
          { k: "الشهر", ke: "Period", v: periodLabel(transfer.period) },
          { k: "المبلغ", ke: "Amount", v: formatEGP(transfer.amount) },
          { k: "طريقة التحويل", ke: "Method", v: transfer.method },
          { k: "رقم العملية", ke: "Reference", v: transfer.reference || "—" },
          { k: "وقت التسجيل", ke: "Recorded at", v: `${longDate(transfer.recordedAt, "Africa/Cairo")} · ${clock(transfer.recordedAt, "Africa/Cairo")}` },
          ...(transfer.note ? [{ k: "ملاحظة", ke: "Note", v: transfer.note }] : []),
        ].map((row) => (
          <div key={row.ke} className="flex items-center justify-between gap-3 border-b border-dashed border-[rgba(58,34,41,.09)] py-2 last:border-b-0">
            <span className="whitespace-nowrap text-[11px] font-semibold text-[#6B5158]">
              {row.k}
              <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">{row.ke}</em>
            </span>
            <span className="text-right text-[12px] font-bold text-[#3A2229]">{row.v}</span>
          </div>
        ))}
      </div>

      <p className="mt-3 rounded-[14px] bg-[#EDE7FE] px-3 py-2 text-center text-[10px] font-semibold leading-relaxed text-[#6B5158]">
        ده تسجيل إن التحويل حصل — مش أمر تحويل من التطبيق.
        <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">This records a transfer that happened; it does not move money.</em>
      </p>

      <div className="mt-4 text-center">
        <Link href="/owner/statement" className="inline-flex h-10 items-center rounded-xl bg-[#6D3FD6] px-4 text-[12px] font-bold text-[#FAF8FF]">
          كشف الحساب · Statement
        </Link>
      </div>
    </div>
  );
}
