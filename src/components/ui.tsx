import Link from "next/link";
import type { ReactNode } from "react";
import { IconStar, IconWhatsApp } from "./icons";
import { T } from "./t";
import { formatEGP } from "@/lib/money";
import { Price } from "@/components/l10n";

export function Rate({ value, size = 11 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-[3px] font-extrabold text-ink" style={{ fontSize: size }}>
      <IconStar size={size - 1} className="text-warn" />
      <span className="num">{value.toFixed(1)}</span>
    </span>
  );
}

export function SectionHead({ title, action, href }: { title: string; action?: string; href?: string }) {
  return (
    <div className="flex items-baseline justify-between px-[22px] pt-4 pb-2.5">
      <h3 className="text-[15px] font-bold"><T ar={title} /></h3>
      {action && href ? (
        <Link href={href} className="text-[13px] font-bold text-rosedeep">
          <T ar={action} />
        </Link>
      ) : null}
    </div>
  );
}

export function Btn({
  children,
  tone = "rose",
  className = "",
  type = "submit",
  disabled,
}: {
  children: ReactNode;
  tone?: "rose" | "sage" | "ghost" | "dark";
  className?: string;
  type?: "submit" | "button";
  disabled?: boolean;
}) {
  const tones = {
    rose: "grad-rose text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]",
    sage: "grad-sage text-white shadow-[0_12px_24px_-12px_rgba(85,96,63,.7)]",
    ghost: "bg-card text-ink border border-line shadow-soft",
    dark: "bg-sel text-selfg",
  } as const;
  return (
    <button
      type={type}
      disabled={disabled}
      className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14.5px] font-bold disabled:opacity-50 ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

export function BtnLink({
  children,
  href,
  tone = "rose",
  className = "",
  external,
}: {
  children: ReactNode;
  href: string;
  tone?: "rose" | "sage" | "ghost" | "dark" | "wa";
  className?: string;
  external?: boolean;
}) {
  const tones = {
    rose: "grad-rose text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]",
    sage: "grad-sage text-white shadow-[0_12px_24px_-12px_rgba(85,96,63,.7)]",
    ghost: "bg-card text-ink border border-line shadow-soft",
    dark: "bg-sel text-selfg",
    wa: "bg-wa text-white shadow-[0_12px_24px_-12px_rgba(31,168,85,.8)]",
  } as const;
  const cls = `flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14.5px] font-bold ${tones[tone]} ${className}`;
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

export function Chip({ children, active, href }: { children: ReactNode; active?: boolean; href?: string }) {
  const cls = `tap44 flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold ${
    active ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
  }`;
  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  }
  return <span className={cls}>{children}</span>;
}

export function Pill({
  children,
  tone = "rose",
}: {
  children: ReactNode;
  tone?: "rose" | "green" | "amber" | "grey" | "sage" | "red";
}) {
  const tones = {
    rose: "bg-rosesoft text-rosedeep",
    green: "bg-oksoft text-ok",
    amber: "bg-ambersoft text-warn",
    grey: "bg-neutralsoft text-soft",
    sage: "bg-sagesoft text-sagedeep",
    red: "bg-dangersoft text-danger",
  } as const;
  return <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px] font-extrabold ${tones[tone]}`}>{children}</span>;
}

export function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`num ${className}`}><Price p={value} /></span>;
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="px-[22px] py-10 text-center text-[13px] text-muted">
      <T ar={text} />
    </div>
  );
}

export function TopBar({ title, sub, back, right }: { title: string; sub?: string; back?: string; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-[500] flex items-center gap-3 bg-blush/95 px-[22px] pt-3 pb-1 backdrop-blur">
      {back ? (
        <Link href={back} className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-ink shadow-soft">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-bold"><T ar={title} /></h2>
        {sub ? (
          <div className="text-[13px] font-semibold text-soft">
            <T ar={sub} />
          </div>
        ) : null}
      </div>
      {right}
    </div>
  );
}

export function WaButton({ href, label = "افتحي واتساب" }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-wa font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(31,168,85,.8)]"
    >
      <IconWhatsApp size={18} />
      {label}
    </a>
  );
}
