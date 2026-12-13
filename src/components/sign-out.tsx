import { logout } from "@/lib/auth-actions";
import { T } from "@/components/t";

/**
 * The way out of a signed-in session, for the surfaces that are not the customer
 * account: the salon owner and the independent stylist land on /owner, whose
 * "الحساب" tab is the subscription view, and until now nothing there could end a
 * session. Same control and same action as the customer account screen.
 */
export function SignOut({ name, phone }: { name: string; phone: string }) {
  return (
    <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
      <div className="text-[13px] font-bold"><T ar="الحساب المسجل" /></div>
      <div className="mt-0.5 text-[13px] font-semibold text-muted">
        {name} · <span dir="ltr" className="num">{phone}</span>
      </div>
      <form action={logout} className="mt-2.5">
        <button className="h-11 w-full rounded-xl border border-line bg-card2 text-[13px] font-bold text-soft">
          <T ar="تسجيل الخروج" />
        </button>
      </form>
    </div>
  );
}
