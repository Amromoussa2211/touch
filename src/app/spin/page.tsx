import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/session";
import { customerPendingCount } from "@/lib/queries";
import { wheelOptions } from "@/lib/wheel";
import { CustomerNav, Shell } from "@/components/nav";
import { Empty } from "@/components/ui";
import { IconBack } from "@/components/icons";
import { T } from "@/components/t";
import { LocaleSwitch } from "@/components/locale-switch";
import { getLocale } from "@/lib/locale";
import { SpinWheel } from "./wheel";

export default async function SpinPage() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (user.role !== "CUSTOMER") redirect(homeFor(user.role));

  const locale = await getLocale();
  const [segments, pending] = await Promise.all([wheelOptions(), customerPendingCount(user.id)]);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="flex min-h-[calc(100dvh-120px)] flex-col">
      <div className="flex items-center justify-between px-[22px] pt-4">
        <Link href="/" className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
          <IconBack size={15} />
        </Link>
        <LocaleSwitch locale={locale} back="/spin" />
      </div>

      <div className="px-[22px] pt-4">
        <h1 className="font-kufi text-[22px] font-bold leading-snug text-ink"><T ar="شوفي مودك إيه النهاردة" /></h1>
        <p className="mt-1 text-[13px] font-semibold text-muted"><T ar="مش عارفة تختاري؟ سيبها على العجلة" /></p>
      </div>

      {segments.length >= 2 ? (
        <div className="flex flex-1 flex-col justify-center pb-2">
          <SpinWheel segments={segments} />
        </div>
      ) : (
        <Empty text="لسه مفيش خدمات كفاية للعجلة" />
      )}
      </div>
    </Shell>
  );
}
