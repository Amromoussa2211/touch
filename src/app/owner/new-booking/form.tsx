"use client";

import { useActionState, useState } from "react";
import { addManualBooking } from "@/lib/owner-actions";
import type { FormState } from "@/lib/admin-crud";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { IconCash, IconCard, IconCheck } from "@/components/icons";

const field =
  "h-[42px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-bold text-ink placeholder:font-semibold placeholder:text-soft outline-none";

function Row({ label, children, hint, error }: { label: React.ReactNode; children: React.ReactNode; hint?: React.ReactNode; error?: string }) {
  return (
    <label className="mt-2.5 block">
      <span className="text-[13px] font-bold text-soft">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[13px] font-semibold text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{error}</span> : null}
    </label>
  );
}

type Service = { id: string; name: string; price: number; durationMin: number };

/**
 * The salon's own booking form. Everything it needs is already in the page's data: the
 * services it can offer, its team, and the minute it is standing in — the server turns
 * the date and time into the salon's own clock, never the browser's.
 */
export function ManualBookingForm({
  services,
  team,
  nowLocal,
  phoneHint,
  phonePlaceholder,
}: {
  services: Service[];
  team: { id: string; name: string }[];
  nowLocal: string;
  phoneHint: string;
  phonePlaceholder: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(addManualBooking, {});
  // the paid question is three answers, not a checkbox: it was not taken yet, or it was,
  // in cash or on the salon's own terminal — which is what decides the commission
  const [paid, setPaid] = useState<"no" | "CASH" | "CARD">("no");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const e = state.errors ?? {};
  const v = state.values ?? {};
  const service = services.find((s) => s.id === serviceId) ?? services[0];

  return (
    <form action={action} className="mt-3 space-y-2 rounded-2xl bg-card p-3 shadow-soft">
      <input type="hidden" name="paid" value={paid} />

      <Row label={<T ar="اسم العميلة" />} error={e.name}>
        <input name="name" defaultValue={v.name ?? ""} placeholder="الاسم" className={field} />
      </Row>

      <Row label={<T ar="رقم موبايلها" />} hint={phoneHint} error={e.phone}>
        <input name="phone" defaultValue={v.phone ?? ""} inputMode="numeric" dir="ltr" placeholder={phonePlaceholder} className={`${field} num`} />
      </Row>

      <Row label={<T ar="الخدمة" />} error={e.serviceId}>
        <select name="serviceId" value={serviceId} onChange={(ev) => setServiceId(ev.target.value)} className={field}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.durationMin} <T ar="دقيقة" />
            </option>
          ))}
        </select>
      </Row>

      <Row label={<T ar="مع مين" />} error={e.staffId}>
        <select name="staffId" defaultValue={v.staffId ?? ""} className={field}>
          <option value="">أي كوافيرة متاحة</option>
          {team.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Row>

      <Row label={<T ar="التاريخ والوقت" />} hint={<T ar="من دلوقتي ورايح — الحجز اللي فات وقته مش بيتسجل" />} error={e.startsAt}>
        <input type="datetime-local" name="startsAt" defaultValue={v.startsAt ?? nowLocal} min={nowLocal} className={`${field} num`} />
      </Row>

      <div className="mt-2.5">
        <div className="text-[13px] font-bold text-soft"><T ar="الدفع" /></div>
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {[
            { k: "no" as const, t: "لسه متدفعش", icon: <IconCheck size={13} /> },
            { k: "CASH" as const, t: "كاش", icon: <IconCash size={13} /> },
            { k: "CARD" as const, t: "كارت", icon: <IconCard size={13} /> },
          ].map((m) => (
            <button
              key={m.k}
              type="button"
              onClick={() => setPaid(m.k)}
              className={`flex h-[42px] items-center justify-center gap-1.5 rounded-xl border text-[13px] font-bold ${
                paid === m.k ? "border-rose bg-blush2 text-rosedeep" : "border-line bg-card text-soft"
              }`}
            >
              {m.icon}
              <T ar={m.t} />
            </button>
          ))}
        </div>
        {e.paid ? <div className="mt-1 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.paid}</div> : null}
      </div>

      {service ? (
        <div className="mt-2 flex items-center justify-between rounded-xl bg-blush px-2.5 py-1.5 text-[13px]">
          <span className="font-bold text-ink2">{service.name}</span>
          <b className="num font-extrabold text-rosedeep"><Price p={service.price} /></b>
        </div>
      ) : null}

      <button
        disabled={pending}
        className={`mt-1 flex h-[46px] w-full items-center justify-center rounded-xl text-[13px] font-extrabold ${
          pending ? "bg-sheets text-soft" : "grad-rose text-white"
        }`}
      >
        {pending ? <T ar="بنسجل…" /> : <T ar="سجلي الحجز" />}
      </button>

      <div className="text-[13px] font-semibold leading-relaxed text-soft">
        <T ar="الحجز بيتسجل باسم الصالون — العميلة هتلاقيه في حجوزاتها، وبيتحسبله ختم وعمولة زي أي حجز تاني. الدفع بيتسجل مع الحجز لو الزيارة حصلت، أو وقت الزيارة." />
      </div>
    </form>
  );
}
