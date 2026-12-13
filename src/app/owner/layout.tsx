import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { OwnerNav } from "@/components/nav";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (user.role !== "SALON_OWNER") redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/");
  const salon = await db.salon.findUnique({ where: { ownerId: user.id } });
  if (!salon) redirect("/");
  const pending = await db.booking.count({ where: { salonId: salon.id, status: "PENDING" } });
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-[92px]">
      {children}
      <OwnerNav pending={pending} />
    </div>
  );
}
