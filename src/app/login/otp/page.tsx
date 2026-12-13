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
  // demo mode only: the newest live code, so the flow can be shown without a provider
  const live = CONFIG.demoOtpBanner
    ? await db.otpCode.findFirst({
        where: { phone, consumed: false, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
      })
    : null;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-5">
      <TopBar title="اكتبي الكود" sub={`بعتناه على ${prettyPhone(phone)} على الواتساب`} back="/login" />
      {error === "code" ? <div className="mt-4 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الكود مش صح أو انتهت صلاحيته" /></div> : null}
      <OtpForm demoCode={live?.code ?? null} minutes={CONFIG.otpLifetimeMinutes} pretty={prettyPhone(phone)} />
    </div>
  );
}
