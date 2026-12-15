import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { CONFIG } from "@/lib/config";
import { TopBar } from "@/components/ui";
import { OtpForm } from "./otp-form";
import { prettyPhone } from "@/lib/format";
import { T } from "@/components/t";

export default async function OtpPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const jar = await cookies();
  const phone = jar.get("touch_pending_phone")?.value;
  if (!phone) redirect("/login");
  // a staff number never gets its code printed: the demo box is for customers, and a
  // SUPER_ADMIN or a SALON_OWNER signs in with the code in DEMO_STAFF_CODE instead, so a
  // stranger who types a known staff number cannot read its way into that account
  const account = await db.user.findUnique({ where: { phone }, select: { role: true } });
  const staff = !!account && account.role !== "CUSTOMER";
  // demo mode only: the newest live code, so the flow can be shown without a provider
  const live = CONFIG.demoOtpBanner && !staff
    ? await db.otpCode.findFirst({
        where: { phone, consumed: false, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
      })
    : null;
  // the screen says where the code is exactly once, and never claims a WhatsApp
  // delivery that demo mode cannot make: the demo box below is the only source
  const demo = !!live;
  // the number is a run of digit groups separated by spaces: inside an RTL sentence
  // those spaces are neutral, so the groups flip and the number reads backwards.
  // U+2066 LRI ... U+2069 PDI keeps it LTR and in source order.
  const num = `\u2066${prettyPhone(phone)}\u2069`;
  const sub = demo
    ? `كود ديمو لرقم ${num} · ظاهر تحت`
    : `بعتناه على ${num} على الواتساب`;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-5">
      <TopBar title="اكتبي الكود" sub={sub} back="/login" />
      {error === "code" ? <div className="mt-4 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الكود مش صح أو انتهت صلاحيته" /></div> : null}
      <OtpForm demoCode={live?.code ?? null} minutes={CONFIG.otpLifetimeMinutes} demo={demo} />
    </div>
  );
}
