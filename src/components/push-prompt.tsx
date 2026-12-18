"use client";

import { useCallback, useEffect, useState } from "react";
import { IconBell, IconCheck, IconClose } from "./icons";
import { T } from "./t";

type State = "checking" | "off" | "on" | "busy" | "blocked" | "ios" | "unsupported";

/** who is reading the banner: a customer waits for the salon, a salon waits for a request */
export type PushAudience = "customer" | "owner" | "stylist" | "admin";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * The notification switch. It is always on screen, in both states, and it shows
 * the state of THIS device: whether this browser really holds a push
 * subscription, not whether the account has one somewhere else. Turning it off
 * unsubscribes this browser and removes its row; turning it on subscribes again
 * and writes the row again.
 *
 * It never asks for permission by itself: the browser prompt only appears when
 * someone taps the switch, on a screen where a notification is expected. When the
 * browser has blocked notifications there is nothing the switch can do, so it says
 * that in words and points at the browser settings instead of pretending.
 */
export function PushPrompt({
  publicKey,
  subscribed,
  compact = false,
  audience = "customer",
}: {
  publicKey: string;
  /** the account has at least one subscription somewhere: a hint, never the truth for this device */
  subscribed: boolean;
  compact?: boolean;
  /** the wording follows the role: a salon does not wait for the salon to answer */
  audience?: PushAudience;
}) {
  const [state, setState] = useState<State>("checking");
  // the banner is a nudge, not a wall: it can be put away on this device for good
  const [dismissed, setDismissed] = useState(false);
  const DISMISS_KEY = "touch.pushPrompt.dismissed.v1";

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      /* private mode: the banner simply stays */
    }
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* nothing to remember it with */
    }
  }

  /** what this browser actually holds, and keep the server row in step with it */
  const sync = useCallback(async () => {
    if (!publicKey) return setState("unsupported");
    const hasPush = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!hasPush) return setState(isIOS() ? "ios" : "unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    try {
      const reg = (await navigator.serviceWorker.getRegistration("/sw.js")) ?? (await navigator.serviceWorker.getRegistration());
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return setState("off");
      setState("on");
      // a phone that subscribed earlier and came back: the row is made to match it
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub),
      }).catch(() => {});
    } catch {
      setState("off");
    }
  }, [publicKey]);

  useEffect(() => {
    void sync();
  }, [sync]);

  async function turnOn() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub),
      });
      if (!res.ok) throw new Error("subscribe failed");
      setState("on");
    } catch {
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const reg = (await navigator.serviceWorker.getRegistration("/sw.js")) ?? (await navigator.serviceWorker.getRegistration());
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        // the row goes first: if the browser drops the subscription anyway, the
        // server must not keep sending to an endpoint nobody listens on
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      // no subscription in this browser means there is nothing of this device's to
      // remove; another phone's row is hers to keep, so it is left alone
      setState("off");
    } catch {
      setState("on");
    }
  }

  const on = state === "on";
  const busy = state === "busy";

  // the promise the switch makes is different for each role
  const promise: Record<PushAudience, { on: string; off: string }> = {
    customer: {
      on: "هيوصلك رد الصالون وميعادك على الجهاز ده.",
      off: "فعّليها عشان تعرفي رد الصالون وميعادك من غير ما تفتحي التطبيق.",
    },
    owner: {
      on: "هيوصلك كل حجز جديد وطلب من غير ما تفتحي التطبيق.",
      off: "فعّليها عشان تعرفي إن فيه حجز جديد من غير ما تفتحي التطبيق.",
    },
    stylist: {
      on: "هيوصلك كل حجز جديد من العميلات على الجهاز ده.",
      off: "فعّليها عشان تعرفي إن فيه حجز جديد من غير ما تفتحي التطبيق.",
    },
    admin: {
      on: "هيوصلك كل حجز وطلب جديد على المنصة.",
      off: "فعّليها عشان توصلك الحجوزات والطلبات الجديدة على المنصة.",
    },
  };

  const note =
    state === "ios" ? (
      <T ar="على الآيفون الإشعارات بتشتغل من التطبيق اللي على الشاشة الرئيسية: من سفاري اضغطي زر المشاركة ← «إضافة إلى الشاشة الرئيسية»، وبعدها افتحي Touch من الأيقونة." />
    ) : state === "unsupported" ? (
      <T ar="المتصفح ده مش بيدعم الإشعارات. جرّبي كروم أو سفاري." />
    ) : state === "blocked" ? (
      <T ar="المتصفح مانع الإشعارات من إعداداته. افتحيها من إعدادات الموقع في المتصفح، وبعدها ارجعي هنا وفعّليها." />
    ) : on ? (
      <T ar={promise[audience].on} />
    ) : (
      <T ar={promise[audience].off} />
    );

  if (dismissed) return null;

  return (
    <div className={`mx-[22px] ${compact ? "mt-2" : "mt-3"} rounded-2xl bg-card ${compact ? "p-2.5" : "p-3"} shadow-soft`}>
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            on ? "bg-oksoft text-ok" : "bg-blush text-rosedeep"
          }`}
        >
          {on ? <IconCheck size={15} /> : <IconBell size={15} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-bold">
              <T ar="إشعارات الموبايل" />
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[13px] font-extrabold ${
                on ? "bg-oksoft text-ok" : "bg-neutralsoft text-soft"
              }`}
            >
              <T ar={on ? "شغالة" : "مقفولة"} />
            </span>
          </div>
          <div className="mt-0.5 text-[13px] font-semibold leading-relaxed text-muted">{note}</div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="إخفاء"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blush2 text-muted"
        >
          <IconClose size={10} />
        </button>
      </div>

      {state === "ios" || state === "unsupported" || state === "blocked" || state === "checking" ? null : (
        <button
          type="button"
          onClick={on ? turnOff : turnOn}
          disabled={busy}
          className={`mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-extrabold disabled:opacity-60 ${
            on ? "border border-line bg-card text-soft" : "bg-sel text-selfg"
          }`}
        >
          {on ? <IconClose size={12} /> : <IconBell size={12} />}
          <T ar={busy ? "لحظة..." : on ? "اقفليها على الجهاز ده" : "فعّليها على الجهاز ده"} />
        </button>
      )}

      {state === "blocked" ? (
        <div className="mt-2 rounded-xl bg-ambersoft px-2.5 py-1.5 text-[13px] font-bold text-warn">
          <T ar="لو مالقيتيش الإعداد: في سفاري من «أأ» ← إعدادات الموقع، وفي كروم من القفل اللي جنب العنوان." />
        </div>
      ) : null}
    </div>
  );
}
