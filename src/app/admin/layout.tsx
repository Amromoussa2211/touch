import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { AdminNav } from "@/components/nav";
import { logout } from "@/lib/auth-actions";
import { T } from "@/components/t";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (user.role !== "SUPER_ADMIN") redirect(user.role === "SALON_OWNER" ? "/owner" : "/");
  return (
    <div className="dark-bg mx-auto min-h-dvh w-full max-w-[430px] pb-[92px] text-white">
      {/* a clear way out of the admin account: Amr switches to a customer to test */}
      <div className="flex items-center justify-between px-[22px] pt-3">
        <span className="text-[13px] font-bold text-white/40">
          <T ar="داخلة كـ" /> {user.name}
        </span>
        <div className="flex items-center gap-2">
        <ThemeToggle compact />
        <form action={logout}>
          <button className="flex h-[40px] items-center gap-1.5 rounded-xl bg-white/10 px-3 text-[13px] font-bold text-white/80">
            <T ar="تسجيل الخروج" />
          </button>
        </form>
        </div>
      </div>
      {children}
      <AdminNav />
    </div>
  );
}
