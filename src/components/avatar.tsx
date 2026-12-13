import { Photo } from "@/components/photo";

/** One place for how a person's photo (or their default avatar) looks. */
export function Avatar({
  url,
  name,
  size = 44,
  ring = true,
  className = "",
}: {
  url?: string | null;
  name: string;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const dim = { width: size, height: size };
  const ringCls = ring ? "ring-[2.5px] ring-white shadow-soft" : "";

  if (url) {
    return <Photo src={url} alt={name} width={size} height={size} sizes={`${size}px`} className={`shrink-0 rounded-full object-cover ${ringCls} ${className}`} />;
  }

  return (
    <span
      style={{ ...dim, fontSize: Math.round(size * 0.36) }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rosesoft to-rose font-kufi font-bold text-white ${ringCls} ${className}`}
    >
      {name.trim().slice(0, 1)}
    </span>
  );
}
