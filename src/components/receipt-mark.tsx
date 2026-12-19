/**
 * The mark at the top of a receipt says what actually happened.
 *
 * It used to be one green circle with a tick on every receipt, so a cancelled order
 * looked as successful as a delivered one. Now the caller passes the state and this
 * draws the tick only when the thing really finished: a completed or confirmed order,
 * a confirmed or completed booking, a recorded transfer. Anything still in the air gets
 * a clock, anything cancelled gets an x in a colour that cannot be read as success, and
 * anything that ended with nobody recording what happened gets a dash: not a success, and
 * not a failure either.
 */
export type ReceiptState = "done" | "waiting" | "cancelled" | "neutral";

const LOOK: Record<ReceiptState, { bg: string; ring: string }> = {
  done: { bg: "#12864A", ring: "rgba(18,134,74,.45)" },
  waiting: { bg: "#B7791F", ring: "rgba(183,121,31,.4)" },
  cancelled: { bg: "#B42318", ring: "rgba(180,35,24,.35)" },
  neutral: { bg: "#8A7A80", ring: "rgba(138,122,128,.35)" },
};

function Glyph({ state }: { state: ReceiptState }) {
  if (state === "done") {
    return <path d="M4.5 12.5l5 5 10-11" />;
  }
  if (state === "waiting") {
    return (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    );
  }
  if (state === "neutral") {
    return <path d="M7 12h10" />;
  }
  return <path d="M6 6l12 12M18 6L6 18" />;
}

export function ReceiptMark({ state }: { state: ReceiptState }) {
  const look = LOOK[state];
  return (
    <span
      className="mx-auto flex h-12 w-12 items-center justify-center rounded-full text-white"
      style={{ background: look.bg, boxShadow: `0 10px 18px -8px ${look.ring}` }}
      data-receipt-state={state}
    >
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Glyph state={state} />
      </svg>
    </span>
  );
}
