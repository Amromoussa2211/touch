import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 20) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export const IconHome = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1v-9.5z" />
  </svg>
);

export const IconSearch = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M16.5 16.5L21 21" />
  </svg>
);

export const IconCalendar = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </svg>
);

export const IconUser = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M4.5 20c1-3.6 4-5.6 7.5-5.6s6.5 2 7.5 5.6" />
  </svg>
);

export const IconPin = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.6" />
  </svg>
);

export const IconBell = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6.5 10a5.5 5.5 0 0111 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10z" />
    <path d="M10 19a2 2 0 004 0" />
  </svg>
);

export const IconBack = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M15 5l-7 7 7 7" strokeWidth={2.4} />
  </svg>
);

export const IconChevron = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const IconChevronLeft = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export const IconClose = ({ size, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6 6l12 12M18 6L6 18" strokeWidth={2.6} />
  </svg>
);

export const IconStar = ({ size = 12, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9 2.9-6z" />
  </svg>
);

export const IconHeart = ({ size = 12, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#BE5F72" strokeWidth={2} {...p}>
    <path d="M12 20s-7.5-4.6-7.5-9.6A4.4 4.4 0 0112 7.6a4.4 4.4 0 017.5 2.8c0 5-7.5 9.6-7.5 9.6z" />
  </svg>
);

export const IconFlip = ({ size = 9, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#9E4457" strokeWidth={2.4} strokeLinecap="round" {...p}>
    <path d="M20 12a8 8 0 11-2.6-5.9" />
    <path d="M20 3.5V7h-3.5" />
  </svg>
);

export const IconClock = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const IconCheck = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 12.5l4.5 4.5L19 7" strokeWidth={2.4} />
  </svg>
);

export const IconWhatsApp = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.86.5 3.6 1.44 5.1L2 22l5.2-1.6a9.8 9.8 0 004.84 1.26h.01c5.44 0 9.84-4.4 9.84-9.84C21.9 6.4 17.5 2 12.04 2zm0 17.9a8.1 8.1 0 01-4.12-1.13l-.3-.18-3.08.95.95-3-.19-.31a8.06 8.06 0 01-1.24-4.3c0-4.47 3.64-8.1 8.11-8.1a8.1 8.1 0 018.1 8.11c0 4.47-3.63 8.1-8.1 8.1zm4.45-6.07c-.24-.12-1.44-.71-1.66-.79-.22-.08-.38-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.43-1.34-1.67-.14-.24-.02-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.32-.75-1.8-.2-.48-.4-.42-.55-.42h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.11.16 1.53.1.46-.07 1.44-.59 1.64-1.16.2-.57.2-1.05.14-1.16-.06-.1-.22-.16-.46-.28z" />
  </svg>
);

export const IconCash = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <circle cx="12" cy="12" r="2.6" />
  </svg>
);

export const IconCard = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
    <path d="M2.5 10h19" />
  </svg>
);

export const IconStamp = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 3h6l-1 5h3a2 2 0 012 2v3H5v-3a2 2 0 012-2h3L9 3z" />
    <path d="M5 17h14v3H5z" />
  </svg>
);

export const IconChart = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 20V9M10 20V4M16 20v-7M22 20H2" />
  </svg>
);

export const IconStore = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 9.5V20h16V9.5" />
    <path d="M3 9.5L5 4h14l2 5.5a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0z" />
  </svg>
);

export const IconUsers = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="9" cy="8" r="3.4" />
    <path d="M2.5 19c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" />
    <path d="M16 5.2a3.4 3.4 0 010 6.4M18 14.4c2 .6 3.3 2.2 3.7 4.6" />
  </svg>
);

export const IconReceipt = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z" />
    <path d="M9 8h6M9 12h6" />
  </svg>
);

export const IconFacebook = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M14.5 4.5h-2.2c-1.6 0-2.6 1-2.6 2.7V10H7.6v2.6h2.1V20h2.8v-7.4h2.2l.4-2.6h-2.6V7.6c0-.5.2-.7.8-.7h1.2V4.5z" />
  </svg>
);

export const IconInstagram = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="4" y="4" width="16" height="16" rx="5" />
    <circle cx="12" cy="12" r="3.6" />
    <circle cx="16.6" cy="7.4" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

export const IconTikTok = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M14 4v9.2a3.6 3.6 0 11-3.2-3.6" />
    <path d="M14 4c.4 2.2 2 3.6 4.2 3.8" />
  </svg>
);

export const IconX = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

export const IconMail = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="3" y="6" width="18" height="12" rx="2.5" />
    <path d="M4 7.5l8 5.5 8-5.5" />
  </svg>
);

export const IconPhone = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M7 3.5h2.2l1.4 3.6-1.8 1.4a10 10 0 005.1 5.1l1.4-1.8 3.6 1.4V16c0 2.2-1.8 4-4 4A14.5 14.5 0 013.5 5.5c0-1.1.9-2 2-2z" />
  </svg>
);

export const IconGlobe = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17M12 3.5c2.6 2.3 4 5.3 4 8.5s-1.4 6.2-4 8.5c-2.6-2.3-4-5.3-4-8.5s1.4-6.2 4-8.5z" />
  </svg>
);
