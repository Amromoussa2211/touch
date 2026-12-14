/** Small flag marks drawn as SVG, so they render the same on every device and font stack. */
export function FlagMark({ code, size = 20 }: { code: string; size?: number }) {
  const h = Math.round((size * 2) / 3);
  const common = { width: size, height: h, viewBox: "0 0 30 20", className: "shrink-0 rounded-[3px]", "aria-hidden": true as const };
  if (code === "EG") {
    return (
      <svg {...common}>
        <rect width="30" height="6.7" fill="#CE1126" />
        <rect y="6.7" width="30" height="6.6" fill="#fff" />
        <rect y="13.3" width="30" height="6.7" fill="#000" />
        <path d="M15 7.6l1.9 1.4-1.4 2.4h-1l-1.4-2.4z" fill="#C09300" />
      </svg>
    );
  }
  if (code === "SA") {
    return (
      <svg {...common}>
        <rect width="30" height="20" fill="#006C35" />
        <path d="M6 6.5h18M6 8.6h14" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M6 14.6h18" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M24 13.2v2.8" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (code === "AE") {
    return (
      <svg {...common}>
        <rect width="30" height="6.7" fill="#00732F" />
        <rect y="6.7" width="30" height="6.6" fill="#fff" />
        <rect y="13.3" width="30" height="6.7" fill="#000" />
        <rect width="8" height="20" fill="#FF0000" />
      </svg>
    );
  }
  // CY
  return (
    <svg {...common}>
      <rect width="30" height="20" fill="#fff" />
      <path d="M12 6.2c3.4-.6 6.2.4 6.6 2.4.4 2-2 4-5 4.6-3 .6-5.4-.2-5.8-2.2-.4-2 1.4-4.2 4.2-4.8z" fill="#D4762B" />
      <path d="M7 15.6c2.4-1.2 5-1.6 7.6-1.2M17 14.4c2 .3 3.6 1 4.8 2" stroke="#4E7A33" strokeWidth="1" strokeLinecap="round" fill="none" />
    </svg>
  );
}
