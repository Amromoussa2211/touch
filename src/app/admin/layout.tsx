import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { AdminNav } from "@/components/nav";
import { logout } from "@/lib/auth-actions";
import { T } from "@/components/t";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitch } from "@/components/locale-switch";
import { getLocale } from "@/lib/locale";
import { NotificationBell } from "@/components/notification-bell";
import { hasPushSubscription, unreadCount } from "@/lib/notifications";
import { PushPrompt } from "@/components/push-prompt";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (user.role !== "SUPER_ADMIN") redirect(user.role === "SALON_OWNER" ? "/owner" : "/");
  const [unread, pushOn] = await Promise.all([unreadCount(user.id), hasPushSubscription(user.id)]);
  const locale = await getLocale();
  return (
    <div className="dark-bg mx-auto min-h-dvh w-full max-w-[430px] pb-[92px] text-white md:max-w-[1100px] md:px-6">
      {/* a clear way out of the admin account: Amr switches to a customer to test */}
      <div className="flex items-center justify-between px-[22px] pt-3">
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-white/40">
          {/* on a phone the label costs the name its last letters; the name is the point */}
          <span className="hidden sm:inline"><T ar="الداخل:" /> </span>{user.name}
        </span>
        <div className="flex items-center gap-2">
        <LocaleSwitch locale={locale} back="/admin" />
        <NotificationBell count={unread} dark />
        <ThemeToggle compact />
        <form action={logout}>
          <button className="tap44 flex h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-white/10 px-3 text-[13px] font-bold text-white/80">
            <T ar="تسجيل الخروج" />
          </button>
        </form>
        </div>
      </div>
      <PushPrompt publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} subscribed={pushOn} compact audience="admin" />
      {children}
      <AdminNav />
    </div>
  );
}
