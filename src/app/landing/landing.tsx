"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SalonFlipCard } from "@/components/salon-flip-card";
import { SalonCardBack, SalonCardFront, type CardSalon } from "@/components/salon-card-faces";
import { useLocale } from "@/components/t";
import { ThemeToggle } from "@/components/theme-toggle";
import { MapView } from "@/components/map-view";
import {
  IconCalendar, IconCard, IconCash, IconChart, IconCheck, IconClock, IconFlip,
  IconClose, IconHeart, IconPin, IconSearch, IconStamp, IconStar, IconStore, IconUsers, IconWhatsApp,
} from "@/components/icons";
import { QR_SVG, WHATSAPP_DEMO } from "./qr";
import "./landing.css";

type Props = {
  salon: CardSalon;
  /** up to three real providers from the database, for the phone on the first screen */
  samples: { name: string; area: string; from: number }[];
  /** every approved provider that carries coordinates, for the map */
  pins: { slug: string; name: string; lat: number; lng: number; rating: number; area: string; country: string; price: string }[];
  providers: number;
  countries: number;
  rating: number;
  salonPrice: number;
};

/** one observer for the whole page: every element that should fade up carries data-rv */
function useReveal() {
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = [...el.querySelectorAll<HTMLElement>("[data-rv]")];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      items.forEach((i) => i.classList.add("in"));
      return;
    }
    // the hidden state is opt-in: the styles only hide [data-rv] under .rv-ready, so a page
    // that never hydrates keeps its content visible instead of going blank
    el.classList.add("rv-ready");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      },
      { threshold: 0.16, rootMargin: "0px 0px -6% 0px" },
    );
    items.forEach((i) => io.observe(i));
    // and a timer puts everything back after two seconds whatever happens: a browser that
    // never calls the observer must not leave the page half invisible
    const safety = window.setTimeout(() => items.forEach((i) => i.classList.add("in")), 2200);
    return () => {
      io.disconnect();
      window.clearTimeout(safety);
    };
  }, []);
  return root;
}

/** one scroll listener for the page: writes a single variable the parallax pieces read */
function useParallax(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = -1;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        // only rewrite when it actually moved, and never past the first screen
        if (Math.abs(y - last) < 2 || y > 1600) return;
        last = y;
        el.style.setProperty("--sy", String(y));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [root]);
}

/** a number that counts up the first time it is seen */
function useCountUp(target: number, decimals = 0) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setValue(target);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / 1200);
          setValue(Number((target * (1 - Math.pow(1 - p, 3))).toFixed(decimals)));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, decimals]);
  return { ref, value };
}

function Stat({ target, decimals = 0, suffix = "", label }: { target: number; decimals?: number; suffix?: string; label: string }) {
  const { ref, value } = useCountUp(target, decimals);
  return (
    <div className="lp-stat">
      <b>
        <span className="num" ref={ref}>{value.toFixed(decimals)}</span>
        {suffix}
      </b>
      <span>{label}</span>
    </div>
  );
}


/** what each feature card opens: the real flow, not a teaser line */
const SHEETS: Record<string, { title: string; lead: string; rows: [string, string][] }> = {
  offers: { title: "العروض والخصومات", lead: "الصالون بتحط العرض من لوحة التحكم، وبيظهر على ظهر البطاقة وعلى شاشة الصالون، والعميلة بتشوفه قبل ما تحجز.", rows: [["بيظهر فين", "ظهر البطاقة + الصفحة + البحث"], ["مين بيكتبه", "صاحبة الصالون، وبتقدر تخفيه"], ["البادج", "نسبة أو كلمة: «-20%» أو «باقة»"]] },
  calendar: { title: "مفيش تعارض في المواعيد", lead: "المواعيد الفاضية بس هي اللي بتتعرض. الميعاد المحجوز بيتشال من القايمة في نفس اللحظة، فمستحيل يتحجز مرتين.", rows: [["الميعاد", "بيتقفل لحظة الحجز، وبيتفتح لو اتلغي"], ["المدة", "بتتحسب من الخدمة، فالمواعيد بعدها بتتزحزح"], ["الكوافيرة", "كل واحدة ليها مواعيدها"]] },
  whatsapp: { title: "التأكيد على واتساب", lead: "رسالة واحدة بتوصل للصالون فيها الخدمة والميعاد والكوافيرة، وردّ الصالون بيرجع للعميلة على نفس المحادثة.", rows: [["للصالون", "الاسم، الخدمة، الميعاد، الملاحظات"], ["للعميلة", "تأكيد أو اعتذار، وتذكير قبل الميعاد"], ["بعد الزيارة", "شكر وتقييم، والأختام بتتحدّث"]] },
  pay: { title: "الدفع في المكان", lead: "مفيش دفع أونلاين ومفيش رسوم حجز على العميلة: بتدفعي في الصالون كاش أو كارت، والصالون بيسجل الدفعة.", rows: [["كاش", "من غير أي عمولة"], ["كارت", "1% على الصالون بس"], ["الإيصال", "بيتبعت على واتساب بعد التسجيل"]] },
  stamps: { title: "كارت الأختام والمكافآت", lead: "كل زيارة ختم. لما الكارت يكمل، العميلة بتاخد الخدمة ببلاش، والصالون بيشوف مين قربت تكمّل.", rows: [["عدد الأختام", "10 أختام للكارت"], ["المكافأة", "خدمة ببلاش عند الاكتمال"], ["العداد", "ظاهر للعميلة وللصالون"]] },
  wheel: { title: "عجلة الحظ", lead: "للعميلة اللي مش عارفة تختار: العجلة بتلف وبتوقف على خدمة أو عرض من خدمات الصالون نفسها.", rows: [["بتختار من إيه", "خدمات الصالون وعروضه"], ["بعد اللفة", "بتفتح الحجز على الخدمة"], ["الفايدة", "بتعرّفها خدمات مش بتطلبها"]] },
  catalogue: { title: "كتالوج الخدمات بأسعارها", lead: "كل خدمة ليها سعر ومدة ومكان. العميلة بتشوف السعر النهائي قبل الحجز، والصالون بيعدّل من لوحته.", rows: [["السعر", "بالعملة المحلية للبلد"], ["المدة", "بتحدد المواعيد بعدها"], ["المكان", "في الصالون أو عند العميلة"]] },
  search: { title: "البحث والترند", lead: "بحث بالخدمة أو باسم الصالون، وقايمة بأكتر الخدمات طلبًا حواليك، ومفضلة بترجع لها في أي وقت.", rows: [["البحث", "بالخدمة أو الاسم أو الحي"], ["الترند", "أكتر الخدمات طلبًا في منطقتك"], ["المفضلة", "المحفوظات في مكان واحد"]] },
  dashboard: { title: "لوحة التحكم والتقارير", lead: "حجوزات اليوم، الإيراد، العمولات، والفريق — كله في شاشة واحدة لصاحبة الصالون، والأدمن بيشوف المنصة كلها.", rows: [["حجوزات اليوم", "قبول أو اعتذار بضغطة"], ["الإيراد", "كاش وكارت، والعمولة محسوبة"], ["الفريق", "كل كوافيرة وحجوزاتها"]] },
};


const MARKETS = [
  { code: "EG", label: "مصر", center: [30.0444, 31.2357] as [number, number], zoom: 10 },
  { code: "AE", label: "الإمارات", center: [24.4539, 54.3773] as [number, number], zoom: 9 },
  { code: "SA", label: "السعودية", center: [24.7136, 46.6753] as [number, number], zoom: 9 },
  { code: "CY", label: "قبرص", center: [35.1856, 33.3823] as [number, number], zoom: 9 },
];

/** real, recognisable pro products a salon would stock. Names are theirs; the prices are
 *  demo prices in the local currency, and the packaging is drawn, never photographed. */
const WHEEL_PRIZES = ["منيكير مجاني", "خصم 20%", "باديكير -50%", "رموش 30%", "ماسك مجاني", "هدية"];
const WHEEL_COLORS = ["#8B5CF6", "#A78BFA", "#BE5F72", "#6D3FD6", "#C4B5FD", "#E4819A"];

/** one loyalty stamp: an eye with lashes, drawn inline so it stays crisp in both themes.
 *  Empty is an outline with no pupil; filled is solid with the pupil in. */
function Stamp() {
  return (
    <svg viewBox="0 0 24 24" className="stamp" aria-hidden>
      <path className="lash" d="M6 5.5 L7.5 8 M12 4.2 L12 7 M18 5.5 L16.5 8" />
      <path className="eye" d="M2.4 13.4 C5 9.2 8.4 7.4 12 7.4 C15.6 7.4 19 9.2 21.6 13.4 C19 17.4 15.6 19 12 19 C8.4 19 5 17.4 2.4 13.4 Z" />
      <circle className="pupil" cx="12" cy="13.2" r="3.1" />
    </svg>
  );
}

const PRODUCTS = [
  { brand: "Olaplex", name: "No.3 Hair Perfector", ar: "علاج منزلي لتقوية الشعر", price: 1950, c1: "#232323", c2: "#4a4a4a", fg: "#fff" },
  { brand: "Kérastase", name: "Nutritive 8H Magic Night Serum", ar: "سيروم ليلي للشعر الجاف", price: 2400, c1: "#d8b45a", c2: "#8a6b12", fg: "#2b1f05" },
  { brand: "ghd", name: "Platinum+ Styler", ar: "مكواة شعر احترافية", price: 9800, c1: "#141414", c2: "#3d3d3d", fg: "#fff" },
  { brand: "OPI", name: "Nail Lacquer · Bubble Bath", ar: "طلاء أظافر ثابت", price: 620, c1: "#f6cfd9", c2: "#c98ba0", fg: "#5a2333" },
  { brand: "CeraVe", name: "Moisturising Cream", ar: "كريم مرطب بحمض الهيالورونيك", price: 480, c1: "#2f6fb5", c2: "#123f73", fg: "#fff" },
  { brand: "Benefit", name: "They're Real! Mascara", ar: "ماسكارا لتكثيف الرموش", price: 1250, c1: "#e4007c", c2: "#8e004e", fg: "#fff" },
];

function Tick({ children }: { children: ReactNode }) {
  return (
    <div>
      <span className="lp-tick"><IconCheck size={11} /></span>
      <span>{children}</span>
    </div>
  );
}

export function Landing({ salon, samples, pins, providers, countries, rating, salonPrice }: Props) {
  const locale = useLocale();
  const root = useReveal();
  useParallax(root);
  const [tight, setTight] = useState(false);
  const [sheet, setSheet] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const busiest = (() => {
    const c: Record<string, number> = {};
    for (const p of pins) c[p.country] = (c[p.country] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "AE";
  })();
  const [market, setMarket] = useState(busiest);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelPrize, setWheelPrize] = useState<string | null>(null);

  useEffect(() => {
    const on = () => setTight(window.scrollY > 10);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  function spinWheel() {
    const i = Math.floor(Math.random() * WHEEL_PRIZES.length);
    setWheelPrize(null);
    setWheelAngle((a) => a + 360 * 4 + (360 - i * 60 - (a % 360)));
    window.setTimeout(() => setWheelPrize(WHEEL_PRIZES[i]), 3300);
  }

  const activeMarket = MARKETS.find((m) => m.code === market) ?? MARKETS[0];
  const shownPins = pins
    .filter((p) => p.country === market)
    .map((p) => ({ slug: p.slug, name: p.name, lat: p.lat, lng: p.lng, rating: p.rating, area: p.area, priceLabel: p.price }));

  return (
    <div className="lp" dir="rtl" ref={root}>
      {/* ---------------- nav ---------------- */}
      <header className={"lp-nav" + (tight ? " tight" : "")}>
        <div className="lp-wrap row">
          <div className="flex items-center gap-2.5">
            <span className="lp-mark">ل</span>
            <b style={{ fontFamily: "var(--font-kufi)", fontSize: 17 }}>لمسة</b>
            <span className="chip" style={{ fontSize: 11, padding: "5px 9px" }}>Touch</span>
          </div>
          <nav className="lp-nav-links">
            <a href="#how">إزاي بتشتغل</a>
            <a href="#card">البطاقة</a>
            <a href="#plans">للصالونات</a>
            <a href="#features">المميزات</a>
            <a href="#numbers">الأرقام</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <a className="btn btn-main" href={WHATSAPP_DEMO} target="_blank" rel="noreferrer" style={{ height: 44, padding: "0 18px", fontSize: 13.5 }}>
              <IconWhatsApp size={15} /> احجز ديمو
            </a>
          </div>
        </div>
      </header>

      {/* ---------------- hero ---------------- */}
      <section className="lp-hero">
        <div className="lp-wrap lp-hero-grid">
          <div>
            <span className="eyebrow" data-rv><span className="lp-dot" /> صالونات وسبا وكوافيرات · مصر والوطن العربي</span>
            <h1 className="lp-h1" data-rv style={{ "--d": "60ms" } as CSSProperties}>
              صالونك القريب،
              <br />
              <span className="grad">على بعد لمسة</span>
            </h1>
            <p className="lp-sub" data-rv style={{ "--d": "120ms" } as CSSProperties}>
              لمسة بتجمع صالونات وسبا وكوافيرات في مصر والوطن العربي في مكان واحد: شوفي الخدمات والأسعار والعروض،
              اختاري الميعاد والكوافيرة، وادفعي في المكان. من غير مكالمات ولا انتظار ولا رسوم على العميلة.
            </p>
            <div className="lp-cta" data-rv style={{ "--d": "180ms" } as CSSProperties}>
              <a className="btn btn-main" href={WHATSAPP_DEMO} target="_blank" rel="noreferrer">
                <IconWhatsApp size={17} /> احجز ديمو على واتساب
              </a>
              <a className="btn btn-ghost" href="#how">
                <IconFlip size={15} /> شوفي إزاي بتشتغل
              </a>
            </div>
            <div className="lp-trust" data-rv style={{ "--d": "240ms" } as CSSProperties}>
              <span className="chip"><IconCheck size={12} /> 14 يوم تجربة</span>
              <span className="chip"><IconCheck size={12} /> الكوافيرة الحرة ببلاش</span>
              <span className="chip"><IconCheck size={12} /> الدفع في المكان</span>
            </div>
          </div>

          <div className="lp-stage" data-rv="zoom" style={{ "--d": "120ms" } as CSSProperties}>
            <div className="lp-glow" />
            <div className="lp-phone">
              <div className="lp-notch" />
              <div className="lp-screen">
                <div className="lp-status"><span>9:41</span><span>●●●</span></div>
                <div className="lp-greet">أهلاً نور</div>
                <div className="lp-search">
                  <IconSearch size={12} />
                  <span className="q">صالون قريب مني<i className="lp-caret" /></span>
                </div>
                <div className="lp-chips"><i>منيكير</i><i>رموش</i><i>شعر</i><i>سبا</i></div>
                <div className="lp-cards">
                  {(samples.length ? samples : [
                    { name: "صالون ليلى بيوتي", area: "مدينة نصر", from: 150 },
                    { name: "استوديو نور", area: "المعادي", from: 200 },
                    { name: "سارة فتحي · رموش", area: "بتيجي لك البيت", from: 350 },
                  ]).slice(0, 3).map((c) => (
                    <div className="lp-card" key={c.name}>
                      <span className="thumb" />
                      <span><b>{c.name}</b><em>{c.area}</em></span>
                      <span className="price">من {c.from}</span>
                    </div>
                  ))}
                </div>
                <div className="lp-toast"><IconCheck size={11} /> الحجز اتأكد على واتساب · السبت 7:30 م</div>
                <div className="lp-tabbar"><i className="on" /><i /><i /><i /></div>
              </div>
            </div>

            <div className="lp-float a">
              <div className="k">عرض النهاردة</div>
              <div className="v">خصم 20% على أول زيارة</div>
            </div>
            <div className="lp-float b">
              <div className="k">كارت الأختام</div>
              <div className="v">7 من 10</div>
              <div className="lp-stamps">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                  <span key={i} style={{ "--d": i * 0.42 + "s" } as CSSProperties}>
                    <Stamp />
                  </span>
                ))}
              </div>
            </div>
            <div className="lp-float c">
              <div className="k">تقييم الصالون</div>
              <div className="v"><IconStar size={11} /> 4.9 · 128 تقييم</div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- marquee ---------------- */}
      <div className="lp-marquee" aria-hidden>
        <div className="lp-track">
          {[0, 1, 2, 3].map((k) => (
            <span key={k}>
منيكير · باديكير · رموش · مكياج · شعر · صبغة · حواجب · بشرة · مساج · سبا · عرايس · أظافر
            </span>
          ))}
        </div>
      </div>

      {/* ---------------- the problem, in one line ---------------- */}
      <section className="lp-sec" style={{ paddingBottom: 0 }}>
        <div className="lp-wrap">
          <div className="lp-problem" data-rv>
            <span className="mark"><IconSearch size={18} /></span>
            <p>
              تدوري على صالون؟ <b>صفحات واتصالات ومواعيد</b> ومش عارفة فاضي ولا محجوز… ووقتك بيضيع قبل ما تبدأي.
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- how it works ---------------- */}
      <section className="lp-sec" id="how">
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconClock size={12} /> إزاي بتشتغل</span>
            <h2>من البحث للحجز في 3 خطوات</h2>
            <p>من غير مكالمات ولا انتظار رد. كل حاجة واضحة قبل ما تروحي.</p>
          </div>

          <div className="lp-steps">
            <div className="lp-step" data-rv style={{ "--d": "0ms" } as CSSProperties}>
              <span className="n">1</span>
              <h3>ابحثي على الخريطة</h3>
              <p>صالونات وكوافيرات حواليك بمسافة حقيقية، وتقييمات، وأسعار مكتوبة مش «على حسب».</p>
              <div className="lp-art">
                <div className="lp-mapart">
                  <svg viewBox="0 0 300 134" preserveAspectRatio="none" aria-hidden>
                    <rect className="water" x="212" y="0" width="88" height="134" />
                    <rect className="block" x="14" y="16" width="58" height="40" rx="6" />
                    <rect className="block" x="88" y="10" width="66" height="30" rx="6" />
                    <rect className="block" x="14" y="76" width="70" height="42" rx="6" />
                    <rect className="block" x="104" y="60" width="54" height="58" rx="6" />
                    <rect className="block" x="176" y="24" width="26" height="40" rx="5" />
                    <path className="street" d="M0 64 H300" />
                    <path className="street main" d="M96 0 V134" />
                    <path className="street" d="M0 108 H300" />
                    <path className="street" d="M176 0 V134" />
                    <path className="route" d="M40 118 L96 118 L96 64 L196 64 L196 34" />
                    <g className="pin"><circle className="halo" cx="40" cy="118" r="7" /><circle className="core" cx="40" cy="118" r="3.6" /></g>
                    <g className="pin"><circle className="halo" cx="96" cy="64" r="7" style={{ animationDelay: "0.6s" }} /><circle className="core" cx="96" cy="64" r="3.6" /></g>
                    <g className="pin"><circle className="halo" cx="196" cy="34" r="7" style={{ animationDelay: "1.2s" }} /><circle className="core" cx="196" cy="34" r="3.6" /></g>
                  </svg>
                </div>
              </div>
            </div>

            <div className="lp-step" data-rv style={{ "--d": "90ms" } as CSSProperties}>
              <span className="n">2</span>
              <h3>اختاري الخدمة والميعاد</h3>
              <p>المواعيد الفاضية بتبان على طول، واختاري الكوافيرة اللي تحبيها أو سيبها «أي كوافيرة».</p>
              <div className="lp-art">
                <div className="lp-slots">
                  {["10:00", "11:30", "12:00", "1:00", "2:30", "3:00", "4:00", "5:30"].map((t, i) => (
                    <i key={t} className={i === 3 ? "pick" : i % 2 ? "free" : ""}>{t}</i>
                  ))}
                </div>
              </div>
            </div>

            <div className="lp-step" data-rv style={{ "--d": "180ms" } as CSSProperties}>
              <span className="n">3</span>
              <h3>ادفعي في المكان</h3>
              <p>الحجز يتأكد على واتساب برسالة فيها كل التفاصيل، وتدفعي في الصالون كاش أو كارت.</p>
              <div className="lp-art">
                <div className="lp-chat">
                  <div className="lp-bubble me">عايزة أحجز منيكير السبت 7:30</div>
                  <div className="lp-bubble her">تمام يا نور، حجزنا لك مع سارة</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- the card: the app's own card, both faces ---------------- */}
      <section className="lp-sec lp-card-sec" id="card">
        <div className="lp-wrap">
          <div className="lp-card-panel">
            <div className="lp-card-stage" data-rv="zoom">
              <span className="halo" />
              <div className="lp-card-holder">
                <div className="flipwrap">
                  <SalonFlipCard
                    kind="salon"
                    autoFlipMs={5200}
                    front={<SalonCardFront salon={salon} locale={locale} nameAs="h2" />}
                    back={<SalonCardBack salon={salon} locale={locale} />}
                  />
                </div>
              </div>
            </div>

            <div>
              <span className="eyebrow" data-rv><IconFlip size={12} /> البطاقة</span>
              <h2 data-rv style={{ marginTop: 12, fontSize: "clamp(23px,3.1vw,34px)", fontWeight: 800 }}>
                بطاقة واحدة لكل صالون وكل كوافيرة
              </h2>
              <p style={{ marginTop: 12, fontSize: 14.5, lineHeight: 1.85, color: "var(--ink2)" }} data-rv>
                دي نفس البطاقة اللي جوّه التطبيق، بنفس البيانات وبنفس الشكل: قدّامها مين هي وخدماتها وأسعارها،
                وورّاها العروض وكل وسيلة تواصل بشعارها.
              </p>
              <div className="lp-card-list">
                <div data-rv style={{ "--d": "80ms" } as CSSProperties}>
                  <span className="lp-tick"><IconCard size={11} /></span>
                  <span>الخدمات بأسعارها، والتقييم، والمسافة، وحالة «مفتوح دلوقتي».</span>
                </div>
                <div data-rv style={{ "--d": "150ms" } as CSSProperties}>
                  <span className="lp-tick"><IconStamp size={11} /></span>
                  <span>العروض والخصومات على ظهر البطاقة، وعدّاد العروض المتاحة.</span>
                </div>
                <div data-rv style={{ "--d": "220ms" } as CSSProperties}>
                  <span className="lp-tick"><IconWhatsApp size={11} /></span>
                  <span>واتساب وإيميل وموقع وإنستجرام وتيك توك وإكس وفيسبوك — بالشعار، للي تكتبه بس.</span>
                </div>
                <div data-rv style={{ "--d": "290ms" } as CSSProperties}>
                  <span className="lp-tick"><IconPin size={11} /></span>
                  <span>العنوان والحي، والمقر لو كوافيرة بتستقبل عندها.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- the real map ---------------- */}
      <section className="lp-sec" id="map" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconPin size={12} /> على الخريطة</span>
            <h2>{pins.length ? pins.length + " مزوّد خدمة على الخريطة" : "مزوّدين على الخريطة"}</h2>
            <p>كل صالون وكوافيرة ليها دبوس في مكانها، والمسافة بتتحسب من مكانك. اختاري البلد وشوفي اللي حواليك.</p>
          </div>
          <div className="lp-market-row" data-rv>
            {MARKETS.map((m) => (
              <button key={m.code} type="button" className={"lp-market" + (market === m.code ? " on" : "")} onClick={() => setMarket(m.code)}>
                {m.label}
                <span className="n">{pins.filter((p) => p.country === m.code).length}</span>
              </button>
            ))}
          </div>
          <div className="lp-map-box" data-rv="zoom">
            {shownPins.length ? (
              <MapView key={market} pins={shownPins} center={activeMarket.center} zoom={activeMarket.zoom} />
            ) : (
              <div className="lp-map-empty">مفيش مزوّدين على الخريطة في {activeMarket.label} لحد دلوقتي</div>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- the marketplace is more than salons ---------------- */}
      <section className="lp-sec" id="more" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconStore size={12} /> أكتر من صالون</span>
            <h2>كوافيرات البيت، وسبا، ومتجر منتجات</h2>
            <p>لمسة مش صالونات وبس: كوافيرة تيجي لك البيت، سبا نسائي، ومنتجات العناية في متجر جوه التطبيق.</p>
          </div>
          <div className="lp-cats">
            <div className="lp-cat" data-rv>
              <span className="badge"><IconPin size={12} /> كوافيرة حرة</span>
              <h3>بتيجي لك البيت</h3>
              <p>كوافيرة مستقلة، من غير اشتراك شهري، بتحدد أسعارها ومواعيدها، وبتستقبل الحجز عندها أو في بيتك.</p>
              <div className="art">
                <svg className="lp-stylist" viewBox="0 0 200 96" aria-hidden>
                  <circle className="glowdot" cx="150" cy="26" r="26" />
                  <g className="hair">
                    <path d="M58 78 C44 62 44 34 62 24 C78 15 100 18 108 34 C114 46 112 62 104 78 Z" fill="#2b1a3f" />
                  </g>
                  <path d="M64 78 C64 60 74 48 86 48 C98 48 108 60 108 78 Z" fill="#f3d7c4" />
                  <circle cx="86" cy="38" r="17" fill="#f7e0cf" />
                  <path d="M78 34 q5 -3 10 0" stroke="#2b1a3f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  <path d="M92 34 q5 -3 10 0" stroke="#2b1a3f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  <path d="M76 40 q4 3 8 0" stroke="#2b1a3f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                  <path d="M90 40 q4 3 8 0" stroke="#2b1a3f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                  <path d="M82 47 q4 3 8 0" stroke="#c96a7d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                  <g className="brush">
                    <rect x="128" y="30" width="4" height="26" rx="2" fill="#6d3fd6" />
                    <rect x="126" y="20" width="8" height="12" rx="4" fill="#c4b5fd" />
                  </g>
                  <circle className="spark" cx="140" cy="18" r="2.4" fill="#a78bfa" />
                  <circle className="spark s2" cx="118" cy="12" r="1.8" fill="#e4819a" />
                  <circle className="spark s3" cx="152" cy="48" r="1.6" fill="#8b5cf6" />
                </svg>
              </div>
            </div>
            <div className="lp-cat" data-rv style={{ "--d": "90ms" } as CSSProperties}>
              <span className="badge"><IconHeart size={12} /> سبا نسائي</span>
              <h3>سبا ومساج</h3>
              <p>سبا نسائي بجلساته ومدده وسعره، بيتحجز بنفس الطريقة، والدفع في المكان زي الصالون.</p>
              <div className="art">
                <svg className="lp-spa" viewBox="0 0 200 96" aria-hidden>
                  <ellipse cx="100" cy="84" rx="52" ry="6" fill="rgba(139,92,246,.14)" />
                  <g className="stones">
                    <ellipse cx="78" cy="74" rx="18" ry="7" fill="#cdbdf0" />
                    <ellipse cx="104" cy="66" rx="14" ry="6" fill="#b9a4e6" />
                    <ellipse cx="96" cy="56" rx="10" ry="5" fill="#a78bfa" />
                  </g>
                  <g className="candle">
                    <rect x="134" y="56" width="22" height="26" rx="4" fill="#f6e9ff" />
                    <rect x="134" y="56" width="22" height="26" rx="4" fill="none" stroke="rgba(139,92,246,.35)" />
                    <path className="flame" d="M145 54 C141 48 145 42 145 38 C147 43 151 47 148 54 Z" fill="#f7b267" />
                    <path className="flame core" d="M145 52 C143 48 145 45 145 43 C146 46 148 48 146 52 Z" fill="#ffe6a7" />
                  </g>
                  <g className="steamlines" stroke="rgba(139,92,246,.55)" strokeWidth="2.4" strokeLinecap="round" fill="none">
                    <path className="s1" d="M52 44 q6 -8 0 -16" />
                    <path className="s2" d="M64 40 q6 -8 0 -16" />
                    <path className="s3" d="M42 40 q6 -8 0 -16" />
                  </g>
                </svg>
              </div>
            </div>
            <div className="lp-cat" data-rv style={{ "--d": "180ms" } as CSSProperties}>
              <span className="badge"><IconCard size={12} /> متجر</span>
              <h3>منتجات العناية</h3>
              <p>الصالون بيعرض منتجاته في متجره، والعميلة بتضيف للسلة وتستلم عند الزيارة أو بالتوصيل.</p>
              <div className="art"><div className="shelf"><i /><i /><i /></div></div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- the shop ---------------- */}
      <section className="lp-sec" id="shop" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconCard size={12} /> المتجر</span>
            <h2>منتجات الصالون، بنفس اللي بيستخدموه</h2>
            <p>منتجات احترافية حقيقية تعرضها الصالونات في متجرها جوه التطبيق. الأسعار هنا أسعار تجريبية للديمو، مش أسعار السوق.</p>
          </div>
          <div className="lp-shop">
            {PRODUCTS.map((p, i) => (
              <div className="lp-product" key={p.brand + p.name} data-rv style={{ "--d": (i % 3) * 70 + "ms" } as CSSProperties}>
                <div className="pack" style={{ background: `linear-gradient(150deg, ${p.c1}, ${p.c2})`, color: p.fg }}>
                  <span className="brand">{p.brand}</span>
                  <span className="bottle" aria-hidden />
                  <span className="nm">{p.name}</span>
                </div>
                <div className="meta">
                  <span className="ar">{p.ar}</span>
                  <span className="price num">{p.price} ج.م</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- plans ---------------- */}
      <section className="lp-sec" id="plans" style={{ paddingTop: 20 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconStore size={12} /> للصالونات والكوافيرات</span>
            <h2>اشتراك واحد واضح، من غير مفاجآت</h2>
            <p>سعر واحد للصالون، وببلاش للكوافيرة الحرة. العمولة على الدفع بالكارت بس، والكاش من غير أي عمولة.</p>
          </div>

          <div className="lp-price-grid">
            <div className="lp-price main" data-rv="right">
              <span className="tag"><IconStar size={11} /> 14 يوم تجربة قبل الاشتراك</span>
              <div className="lp-amount">
                <b className="num">{salonPrice}</b>
                <span>ج.م / شهريًا</span>
              </div>
              <p className="muted" style={{ marginTop: 10, fontSize: 13, lineHeight: 1.8 }}>
                للصالونات والسبا. لوحة تحكم كاملة، وحجوزات، وكارت أختام لعميلاتك.
              </p>
              <ul>
                <li><IconCheck size={13} /> حجوزات اليوم، قبول واعتذار بضغطة</li>
                <li><IconCheck size={13} /> عروض وخصومات على ظهر البطاقة</li>
                <li><IconCheck size={13} /> فريق ومواعيد كل كوافيرة</li>
                <li><IconCheck size={13} /> 1% على مدفوعات الكارت بس — الكاش من غير عمولة</li>
              </ul>
            </div>

            <div className="lp-price" data-rv="left">
              <span className="chip" style={{ background: "rgba(139,92,246,.12)", borderColor: "transparent", color: "var(--c2)" }}>
                <IconHeart size={11} /> للكوافيرة الحرة
              </span>
              <div className="lp-amount" style={{ color: "var(--c2)" }}>
                <b className="num">0</b>
                <span style={{ color: "var(--mut)" }}>ج.م / شهريًا</span>
              </div>
              <p style={{ marginTop: 10, fontSize: 13, lineHeight: 1.8, color: "var(--ink2)" }}>
                من غير اشتراك شهري خالص. سجّلي، حددي أسعارك ومواعيدك، واستقبلي حجوزات البيت.
              </p>
              <ul style={{ color: "var(--ink2)" }}>
                <li><IconCheck size={13} /> صفحة وبطاقة خاصة بيها</li>
                <li><IconCheck size={13} /> هي اللي تحدد سعرها ومواعيدها</li>
                <li><IconCheck size={13} /> عندها أو بتيجي للعميلة في البيت</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- features ---------------- */}
      <section className="lp-sec" id="features" style={{ paddingTop: 20 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconChart size={12} /> المميزات</span>
            <h2>كل اللي محتاجاه في مكان واحد</h2>
            <p>للعميلة وللصالون وللكوافيرة، من أول ما تدوري لحد ما تدفعي.</p>
          </div>
          <div className="lp-feats">
            {[
              { k: "catalogue", ic: <IconCard size={18} />, t: "كتالوج خدمات بأسعار", d: "كل خدمة بسعرها ومدتها، مفيش «على حسب» ولا مفاجآت في الآخر." },
              { k: "offers", ic: <IconStamp size={18} />, t: "عروض وخصومات", d: "عروض الصالون بتظهر على ظهر البطاقة، وبادج واضح للخصم." },
              { k: "calendar", ic: <IconCalendar size={18} />, t: "مواعيد من غير تعارض", d: "المواعيد الفاضية بس هي اللي بتتعرض، فمفيش حجزين في نفس الوقت." },
              { k: "whatsapp", ic: <IconWhatsApp size={18} />, t: "تأكيد على واتساب", d: "رسالة واحدة للصالون فيها كل التفاصيل، والتأكيد بيرجعلك على نفس المحادثة." },
              { k: "pay", ic: <IconCash size={18} />, t: "الدفع في المكان", d: "كاش أو كارت في الصالون. مفيش رسوم حجز على العميلة." },
              { k: "stamps", ic: <IconHeart size={18} />, t: "كارت أختام ومكافآت", d: "كل زيارة ختم، ولما الكارت يكمل تاخدي الخدمة ببلاش." },
              { k: "wheel", ic: <IconFlip size={18} />, t: "عجلة الحظ", d: "مش عارفة تختاري إيه؟ العجلة بتختارلك خدمة أو عرض من الصالون." },
              { k: "search", ic: <IconSearch size={18} />, t: "بحث وترند", d: "بحث بالخدمة أو الصالون، وأكثر الخدمات طلبًا حواليك." },
              { k: "dashboard", ic: <IconUsers size={18} />, t: "لوحة تحكم وتقارير", d: "حجوزات، إيراد، عمولات، وفريق — كله في شاشة واحدة لصاحبة الصالون." },
            ].map((f, i) => (
              <button type="button" className="lp-feat" key={f.k} data-rv onClick={() => setSheet(f.k)} style={{ "--d": (i % 3) * 80 + "ms" } as CSSProperties}>
                <span className="ic">{f.ic}</span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
                <span className="more">شوفي إزاي بتشتغل ←</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- numbers, from the app's own database ---------------- */}
      <section className="lp-sec" id="numbers" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-numbers" data-rv="zoom">
            <span className="eyebrow" style={{ background: "rgba(255,255,255,.14)", borderColor: "transparent", color: "#e7dcff" }}>
              أرقام واضحة، من غير مفاجآت
            </span>
            <h2 style={{ marginTop: 14, fontSize: "clamp(22px,3vw,32px)", fontWeight: 800 }}>
              {providers > 0 ? countries + " دول · " + providers + " مزوّد خدمة" : "سعر واحد واضح، من غير مفاجآت"}
            </h2>
            <p style={{ marginTop: 10, fontSize: 13.5, color: "#cbbce8" }}>
              الأرقام دي بتتقرا من قاعدة بيانات التطبيق نفسها، مش من سلايد.
            </p>
            <div className="lp-stats">
              <Stat target={providers} suffix="+" label="مزوّد خدمة معتمد" />
              <Stat target={countries} label="دول" />
              <Stat target={rating} decimals={1} label="متوسط تقييم المزوّدين" />
              <Stat target={salonPrice} label="ج.م اشتراك الصالون شهريًا" />
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- the screens, drawn live ---------------- */}
      <section className="lp-sec" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-sec-head" data-rv>
            <span className="eyebrow"><IconChart size={12} /> جوه التطبيق</span>
            <h2>شكل الشاشات</h2>
            <p>حركة حقيقية من التطبيق: عجلة الحظ، لوحة التحكم، وكارت الأختام.</p>
          </div>
          <div className="lp-screens">
            <div className="lp-screen-card" data-rv>
              <h3>عجلة الحظ</h3>
              <p>للحيرانة: العجلة بتختار خدمة أو عرض.</p>
              <div className="lp-wheel-wrap">
                <svg className="lp-wheel-big" viewBox="0 0 100 100" style={{ transform: `rotate(${wheelAngle}deg)` }} aria-hidden>
                  {WHEEL_PRIZES.map((prize, i) => (
                    <g key={prize}>
                      <path d="M50 50 L50 4 A46 46 0 0 1 89.8 27 Z" fill={WHEEL_COLORS[i]} transform={"rotate(" + i * 60 + " 50 50)"} />
                      <text x="50" y="21" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#fff" transform={"rotate(" + (i * 60 + 30) + " 50 50)"}>
                        {prize}
                      </text>
                    </g>
                  ))}
                  <circle cx="50" cy="50" r="7.5" fill="#fff" />
                  <circle cx="50" cy="50" r="3" fill="#6D3FD6" />
                </svg>
                <button type="button" className="lp-spin" onClick={() => spinWheel()}>
                  <IconFlip size={14} /> لفي العجلة
                </button>
                <p className="lp-prize">{wheelPrize ? "وقفت على: " + wheelPrize : "اضغطي ولفي، والعجلة تختارلك"}</p>
              </div>
            </div>
            <div className="lp-screen-card" data-rv style={{ "--d": "90ms" } as CSSProperties}>
              <h3>لوحة التحكم</h3>
              <p>حجوزات وإيراد وعمولات في شاشة واحدة.</p>
              <div className="lp-slot-art">
                <div className="lp-bars">
                  {[38, 62, 46, 78, 58, 88].map((h, i) => (
                    <i key={i} style={{ height: h + "%" }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="lp-screen-card" data-rv style={{ "--d": "180ms" } as CSSProperties}>
              <h3>كارت الأختام</h3>
              <p>كل زيارة ختم، والكارت لما يكمل الخدمة ببلاش.</p>
              <div className="lp-slot-art">
                <div className="lp-stampgrid">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                    <span key={i} style={{ "--d": i * 0.3 + "s" } as CSSProperties}>
                      <Stamp />
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="lp-sec" style={{ paddingTop: 10 }}>
        <div className="lp-wrap">
          <div className="lp-close" data-rv="zoom">
            <div>
              <span className="eyebrow"><span className="lp-dot" /> ديمو مباشر</span>
              <h2 style={{ marginTop: 12 }}>جرّب لمسة بنفسك</h2>
              <p>
                ابعت لعمرو على واتساب وهو هيفتحلك نسخة الديمو ويوريك كل حاجة: من الحجز عند العميلة لحد لوحة الأدمن.
                أو امسح الكود بكاميرا الموبايل.
              </p>
              <div className="row">
                <a className="btn btn-main" href={WHATSAPP_DEMO} target="_blank" rel="noreferrer">
                  <IconWhatsApp size={17} /> افتح واتساب
                </a>
                <a className="lp-tel" href="tel:+201143236791"><IconWhatsApp size={14} /> 0114 323 6791</a>
              </div>
            </div>
            <div className="lp-qr-wrap">
              <div>
                <div className="lp-qr">
                  <div style={{ width: "100%", height: "100%" }} dangerouslySetInnerHTML={{ __html: QR_SVG }} />
                </div>
                <div className="cap">امسحي الكود بكاميرا الموبايل<br /><span style={{ fontWeight: 600, color: "var(--mut)" }}>هيفتح واتساب برسالة جاهزة</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- the sheet a feature card opens ---------------- */}
      {sheet ? (
        <div className="lp-modal-back" role="dialog" aria-modal="true" onClick={() => setSheet(null)}>
          <div className="lp-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="close" onClick={() => setSheet(null)} aria-label="إغلاق">
              <IconClose size={14} />
            </button>
            {SHEETS[sheet] ? (
              <>
                <h3>{SHEETS[sheet].title}</h3>
                <p>{SHEETS[sheet].lead}</p>
                <div className="demo">
                  {SHEETS[sheet].rows.map((r) => (
                    <div className="row" key={r[0]}><span>{r[0]}</span><span className="pill">{r[1]}</span></div>
                  ))}
                </div>
                {sheet === "wheel" ? (
                  <>
                    <svg className="spinner" viewBox="0 0 100 100" aria-hidden style={spinning ? undefined : { animationPlayState: "paused" }}>
                      {["#8B5CF6", "#A78BFA", "#BE5F72", "#6D3FD6", "#C4B5FD", "#E4819A"].map((c, i) => (
                        <path key={c} d="M50 50 L50 4 A46 46 0 0 1 89.8 27 Z" fill={c} transform={"rotate(" + i * 60 + " 50 50)"} />
                      ))}
                      <circle cx="50" cy="50" r="7" fill="#fff" />
                    </svg>
                    <p style={{ textAlign: "center", fontWeight: 800 }}>العجلة بتلف… وهتوقف على خدمة من خدمات الصالون</p>
                  </>
                ) : null}
                <a className="btn btn-main" href={WHATSAPP_DEMO} target="_blank" rel="noreferrer" style={{ marginTop: 18, width: "100%" }}>
                  <IconWhatsApp size={16} /> عايز أشوفها في الديمو
                </a>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      <footer className="lp-foot">
        <div className="lp-wrap row">
          <div className="flex items-center gap-2.5">
            <span className="lp-mark" style={{ width: 30, height: 30, borderRadius: 10, fontSize: 14 }}>ل</span>
            <b style={{ fontFamily: "var(--font-kufi)", fontSize: 14 }}>لمسة · Touch</b>
          </div>
          <small>صالونات وسبا وكوافيرات · مصر والوطن العربي</small>
          <small>© 2026 لمسة</small>
        </div>
      </footer>
    </div>
  );
}
