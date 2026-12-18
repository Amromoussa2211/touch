"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { T } from "./t";
import { IconCalendar, IconCash, IconChart, IconHeart, IconHome, IconReceipt, IconSearch, IconStar, IconStore, IconUser, IconUsers } from "./icons";

type Tab = { href: string; label: string; icon: (p: { size?: number }) => React.ReactNode; badge?: number };

function Nav({ tabs, dark, wide }: { tabs: Tab[]; dark?: boolean; wide?: boolean }) {
  const path = usePathname();
  return (
    <nav
      className={`fixed inset-x-0 bottom-0 z-40 mx-auto flex h-[74px] w-full max-w-[430px] items-start gap-1 border-t px-2 pt-2 ${wide ? "md:max-w-[1100px]" : ""} ${
        dark ? "border-white/10 bg-[#251419] text-white/70" : "border-line bg-card text-muted"
      }`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {tabs.map((t) => {
        const active = path === t.href || (t.href !== "/" && path.startsWith(t.href + "/"));
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`relative flex flex-1 flex-col items-center gap-1 pt-1 text-[13px] font-semibold ${
              active ? (dark ? "text-white" : "text-rosedeep") : ""
            }`}
          >
            {t.badge ? (
              <span className="absolute -top-1 left-1/2 z-10 -translate-x-1 min-w-[16px] rounded-full border-2 border-white bg-rose px-1 text-center text-[13px] font-bold text-rosefg">
                {t.badge}
              </span>
            ) : null}
            {t.icon({ size: 21 })}
            <span className={active ? "font-bold" : ""}><T ar={t.label} /></span>
          </Link>
        );
      })}
    </nav>
  );
}

export function CustomerNav({ pending }: { pending: number }) {
  return (
    <Nav
      tabs={[
        { href: "/", label: "الرئيسية", icon: (p) => <IconHome {...p} /> },
        { href: "/search", label: "البحث", icon: (p) => <IconSearch {...p} /> },
        { href: "/shop", label: "المتجر", icon: (p) => <IconStore {...p} /> },
        { href: "/bookings", label: "الحجوزات", icon: (p) => <IconCalendar {...p} />, badge: pending || undefined },
        { href: "/account", label: "حسابي", icon: (p) => <IconUser {...p} /> },
      ]}
    />
  );
}

export function OwnerNav({ pending }: { pending: number }) {
  return (
    <Nav
      tabs={[
        { href: "/owner", label: "الحجوزات", icon: (p) => <IconCalendar {...p} />, badge: pending || undefined },
        { href: "/owner/card", label: "البطاقة", icon: (p) => <IconStore {...p} /> },
        { href: "/owner/customers", label: "العملاء", icon: (p) => <IconUsers {...p} /> },
        { href: "/owner/products", label: "المتجر", icon: (p) => <IconStore {...p} /> },
        { href: "/owner/subscription", label: "الحساب", icon: (p) => <IconReceipt {...p} /> },
      ]}
    />
  );
}

export function AdminNav() {
  return (
    <Nav
      dark
      wide
      tabs={[
        { href: "/admin", label: "المنصة", icon: (p) => <IconChart {...p} /> },
        { href: "/admin/salons", label: "الصالونات", icon: (p) => <IconStore {...p} /> },
        { href: "/admin/requests", label: "الطلبات", icon: (p) => <IconHeart {...p} /> },
        { href: "/admin/money", label: "الفلوس", icon: (p) => <IconCash {...p} /> },
        { href: "/admin/invoices", label: "الفواتير", icon: (p) => <IconReceipt {...p} /> },
        { href: "/admin/users", label: "المستخدمين", icon: (p) => <IconUsers {...p} /> },
      ]}
    />
  );
}

export function Shell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-[calc(108px+env(safe-area-inset-bottom))]">{children}{nav}</div>
  );
}
