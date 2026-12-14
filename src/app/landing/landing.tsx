"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { SalonFlipCard } from "@/components/salon-flip-card";
import { SalonCardBack, SalonCardFront, type CardSalon } from "@/components/salon-card-faces";
import { useLocale } from "@/components/t";
import {
  IconCalendar, IconCard, IconCash, IconChart, IconCheck, IconClock, IconFlip,
  IconHeart, IconPin, IconSearch, IconStamp, IconStar, IconStore, IconUsers, IconWhatsApp,
} from "@/components/icons";
import { QR_SVG, WHATSAPP_DEMO } from "./qr";
import "./landing.css";

type Props = {
  salon: CardSalon;
  /** up to three real providers from the database, for the phone on the first screen */
  samples: { name: string; area: string; from: number }[];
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
    return () => io.disconnect();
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

function Tick({ children }: { children: ReactNode }) {
  return (
    <div>
      <span className="lp-tick"><IconCheck size={11} /></span>
      <span>{children}</span>
    </div>
  );
}

export function Landing({ salon, samples, providers, countries, rating, salonPrice }: Props) {
  const locale = useLocale();
  const root = useReveal();
  useParallax(root);
  const [tight, setTight] = useState(false);

  useEffect(() => {
    const on = () => setTight(window.scrollY > 10);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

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
          <a className="btn btn-main" href={WHATSAPP_DEMO} target="_blank" rel="noreferrer" style={{ height: 44, padding: "0 18px", fontSize: 13.5 }}>
            <IconWhatsApp size={15} /> احجز ديمو
          </a>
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
              <div className="lp-stamps"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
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
                <div className="lp-map">
                  <span className="lp-pin p1" />
                  <span className="lp-pin p2" />
                  <span className="lp-pin p3" />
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
              { ic: <IconCard size={18} />, t: "كتالوج خدمات بأسعار", d: "كل خدمة بسعرها ومدتها، مفيش «على حسب» ولا مفاجآت في الآخر." },
              { ic: <IconStamp size={18} />, t: "عروض وخصومات", d: "عروض الصالون بتظهر على ظهر البطاقة، وبادج واضح للخصم." },
              { ic: <IconCalendar size={18} />, t: "مواعيد من غير تعارض", d: "المواعيد الفاضية بس هي اللي بتتعرض، فمفيش حجزين في نفس الوقت." },
              { ic: <IconWhatsApp size={18} />, t: "تأكيد على واتساب", d: "رسالة واحدة للصالون فيها كل التفاصيل، والتأكيد بيرجعلك على نفس المحادثة." },
              { ic: <IconCash size={18} />, t: "الدفع في المكان", d: "كاش أو كارت في الصالون. مفيش رسوم حجز على العميلة." },
              { ic: <IconHeart size={18} />, t: "كارت أختام ومكافآت", d: "كل زيارة ختم، ولما الكارت يكمل تاخدي الخدمة ببلاش." },
              { ic: <IconFlip size={18} />, t: "عجلة الحظ", d: "مش عارفة تختاري إيه؟ العجلة بتختارلك خدمة أو عرض من الصالون." },
              { ic: <IconSearch size={18} />, t: "بحث وترند", d: "بحث بالخدمة أو الصالون، وأكثر الخدمات طلبًا حواليك." },
              { ic: <IconUsers size={18} />, t: "لوحة تحكم وتقارير", d: "حجوزات، إيراد، عمولات، وفريق — كله في شاشة واحدة لصاحبة الصالون." },
            ].map((f, i) => (
              <div className="lp-feat" key={f.t} data-rv style={{ "--d": (i % 3) * 80 + "ms" } as CSSProperties}>
                <span className="ic">{f.ic}</span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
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
              <div className="lp-slot-art">
                <svg className="lp-wheel" viewBox="0 0 100 100" aria-hidden>
                  {[
                    "#8B5CF6", "#A78BFA", "#BE5F72", "#6D3FD6", "#C4B5FD", "#E4819A",
                  ].map((c, i) => (
                    <path key={c} d="M50 50 L50 4 A46 46 0 0 1 89.8 27 Z" fill={c} transform={"rotate(" + i * 60 + " 50 50)"} />
                  ))}
                  <circle cx="50" cy="50" r="7" fill="#fff" />
                </svg>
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
                    <i key={i} style={{ animationDelay: i * 0.12 + "s" }} />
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
