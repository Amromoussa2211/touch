"use client";

import { useEffect, useRef, useState } from "react";

type Props = { providers: number; countries: number; rating: number };

/** counts up when the number scrolls into view; jumps straight to the value if motion is off */
function useCounter(target: number, on: boolean) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !on) {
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
          const p = Math.min(1, (t - t0) / 1100);
          const eased = 1 - Math.pow(1 - p, 3);
          setValue(Math.round(target * eased));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, on]);
  return { value, ref };
}

export function Landing({ providers, countries, rating }: Props) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [motionOn, setMotionOn] = useState(true);

  useEffect(() => {
    const saved = (localStorage.getItem("touch-landing-theme") as "dark" | "light" | null) ?? "dark";
    setTheme(saved);
    setMotionOn(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("touch-landing-theme", next);
  };

  // sections fade in as they enter the viewport
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const providerCount = useCounter(providers, motionOn);
  const countryCount = useCounter(countries, motionOn);
  const ratingCount = useCounter(Math.round(rating * 10), motionOn);

  return (
    <div className={`lp ${theme === "light" ? "lp-light" : ""}`} dir="rtl">
      <style>{`
        .lp{
          --bg:#140A10; --bg2:#1E1017; --card:#221219; --line:rgba(255,255,255,.09);
          --fg:#FBEEF1; --fg2:#D9C2C9; --muted:#9C8189;
          --rose:#E4819A; --rose2:#BE5F72; --deep:#8E3A4C; --gold:#E0BE86;
          background:
            radial-gradient(1100px 620px at 80% -8%, rgba(139,92,246,.30), transparent 62%),
            radial-gradient(900px 520px at 8% 12%, rgba(224,190,134,.13), transparent 60%),
            linear-gradient(180deg, var(--bg) 0%, var(--bg2) 55%, #120810 100%);
          color:var(--fg); min-height:100dvh; overflow-x:hidden;
          font-family:var(--font-sans);
        }
        .lp-light{
          --bg:#FFF7F5; --bg2:#FBE9E6; --card:#FFFFFF; --line:rgba(58,34,41,.10);
          --fg:#3A2229; --fg2:#5C3E47; --muted:#8B6F76;
          --rose:#BE5F72; --rose2:#9E4457; --deep:#7E3242; --gold:#A9884F;
          background:
            radial-gradient(900px 520px at 82% -6%, rgba(139,92,246,.18), transparent 62%),
            linear-gradient(180deg,#FFF9F7 0%, var(--bg2) 100%);
        }
        .lp h1,.lp h2,.lp h3{font-family:var(--font-kufi); line-height:1.32; margin:0}
        .lp a{text-decoration:none; color:inherit}
        .lp .wrap{max-width:1120px; margin:0 auto; padding:0 22px}
        .lp .eyebrow{font-size:11px; font-weight:800; letter-spacing:.14em; color:var(--rose); text-transform:uppercase}
        .lp .card{background:var(--card); border:1px solid var(--line); border-radius:22px}
        .lp .btn{display:inline-flex; align-items:center; justify-content:center; gap:8px; height:52px; padding:0 26px; border-radius:16px; font-weight:800; font-size:15px; font-family:var(--font-kufi);
          transition:transform .18s ease, box-shadow .18s ease, filter .18s ease; will-change:transform; position:relative; overflow:hidden}
        .lp .btn:hover{transform:translateY(-2px)}
        .lp .btn:active{transform:translateY(0) scale(.985)}
        .lp .btn-main{background:linear-gradient(135deg,var(--rose) 0%, var(--deep) 100%); color:#fff; box-shadow:0 18px 36px -18px rgba(139,92,246,.9)}
        .lp .btn-main:hover{box-shadow:0 24px 44px -18px rgba(139,92,246,1); filter:saturate(1.08)}
        .lp .btn-main::after{content:""; position:absolute; inset:0; background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.34) 50%,transparent 80%);
          transform:translateX(-120%); transition:transform .7s ease}
        .lp .btn-main:hover::after{transform:translateX(120%)}
        .lp .btn-ghost{border:1px solid var(--line); color:var(--fg); background:transparent}
        .lp .btn-ghost:hover{border-color:var(--rose); color:var(--rose)}
        .lp .chip{display:inline-flex; align-items:center; gap:6px; padding:6px 12px; border-radius:999px; border:1px solid var(--line); font-size:11.5px; font-weight:700; color:var(--fg2)}

        /* reveal on scroll */
        .lp [data-reveal]{opacity:0; transform:translateY(26px); transition:opacity .7s cubic-bezier(.2,.7,.2,1), transform .7s cubic-bezier(.2,.7,.2,1)}
        .lp [data-reveal].is-in{opacity:1; transform:none}

        /* the phone */
        .lp .phone{width:268px; height:548px; border-radius:42px; padding:9px; background:linear-gradient(160deg,#3B2029,#170C12);
          box-shadow:0 40px 80px -30px rgba(0,0,0,.85), inset 0 0 0 1px rgba(255,255,255,.08); position:relative;
          animation:float 6.5s ease-in-out infinite}
        .lp .screen{width:100%; height:100%; border-radius:34px; overflow:hidden; background:linear-gradient(180deg,#2A141C,#1A0D13); position:relative}
        .lp .sweep{position:absolute; inset:0; background:linear-gradient(115deg,transparent 18%,rgba(255,255,255,.06) 42%,rgba(255,255,255,.075) 52%,transparent 82%);
          transform:translateX(-60%); animation:sweep 5.5s ease-in-out infinite}
        @keyframes float{0%,100%{transform:translateY(0) rotate(-1.2deg)}50%{transform:translateY(-14px) rotate(1.2deg)}}
        @keyframes sweep{0%,100%{transform:translateX(-70%)}55%{transform:translateX(70%)}}
        @keyframes pulseDot{0%,100%{opacity:.35; transform:scale(.9)}50%{opacity:1; transform:scale(1.15)}}
        @keyframes riseIn{from{opacity:0; transform:translateY(14px)}to{opacity:1; transform:none}}
        .lp .float-card{animation:riseIn .9s ease both}
        .lp .dot{animation:pulseDot 2.4s ease-in-out infinite}
        .lp .glow{position:absolute; filter:blur(60px); opacity:.55; pointer-events:none}

        @media (prefers-reduced-motion: reduce){
          .lp [data-reveal]{opacity:1 !important; transform:none !important; transition:none !important}
          .lp .phone,.lp .sweep,.lp .dot,.lp .float-card{animation:none !important}
          .lp .btn,.lp .btn::after{transition:none !important}
        }
        @media (max-width:520px){
          .lp .nav-cta{height:38px !important; padding:0 12px !important; font-size:12px !important; white-space:nowrap}
          .lp .theme-btn{height:38px !important; padding:0 10px !important; font-size:12px !important; white-space:nowrap}
          .lp .brand-chip{display:none !important}
        }
        @media (max-width:820px){
          .lp .hero-grid{grid-template-columns:1fr !important; gap:34px !important}
          .lp .phone{width:232px; height:474px}
        }
      `}</style>

      {/* ---------------- nav ---------------- */}
      <header className="sticky top-0 z-40" style={{ backdropFilter: "blur(14px)", background: "color-mix(in srgb, var(--bg) 72%, transparent)", borderBottom: "1px solid var(--line)" }}>
        <div className="wrap flex items-center justify-between" style={{ height: 68 }}>
          <div className="flex items-center gap-2.5">
            <span
              className="grid place-items-center"
              style={{ width: 36, height: 36, borderRadius: 12, background: "linear-gradient(135deg,var(--rose),var(--deep))", color: "#fff", fontFamily: "var(--font-kufi)", fontWeight: 800 }}
            >
              ل
            </span>
            <b style={{ fontFamily: "var(--font-kufi)", fontSize: 17 }}>لمسة</b>
            <span className="chip brand-chip" style={{ marginInlineStart: 6 }}>Touch</span>
          </div>
          <nav className="hidden items-center gap-6 md:flex" style={{ fontSize: 13, fontWeight: 700, color: "var(--fg2)" }}>
            <a href="#how">إزاي بيشتغل</a>
            <a href="#salons">للصالونات</a>
            <a href="#stylists">للكوافيرات</a>
            <a href="#numbers">الأرقام</a>
          </nav>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="btn btn-ghost theme-btn" style={{ height: 40, padding: "0 14px", fontSize: 12.5, borderRadius: 12, whiteSpace: "nowrap" }} aria-label="تبديل الوضع">
              {theme === "dark" ? "☀︎ لايت" : "☾ دارك"}
            </button>
            <a href="/" className="btn btn-main nav-cta" style={{ height: 40, padding: "0 18px", fontSize: 13, borderRadius: 12, whiteSpace: "nowrap" }}>
              جربي التطبيق
            </a>
          </div>
        </div>
      </header>

      {/* ---------------- hero ---------------- */}
      <section className="relative">
        <div className="glow" style={{ width: 420, height: 420, background: "var(--rose2)", top: -120, insetInlineEnd: -80 }} />
        <div className="wrap hero-grid grid items-center" style={{ gridTemplateColumns: "1.15fr .85fr", gap: 48, paddingTop: 74, paddingBottom: 60 }}>
          <div data-reveal>
            <span className="eyebrow">صالونات وسبا · مصر والسعودية والإمارات وقبرص</span>
            <h1 style={{ fontSize: "clamp(30px,5.2vw,54px)", marginTop: 14, fontWeight: 800 }}>
              لمسة — احجزي صالونك
              <br />
              من موبايلك.
            </h1>
            <p style={{ marginTop: 18, fontSize: "clamp(14px,1.6vw,17px)", lineHeight: 1.85, color: "var(--fg2)", maxWidth: 520 }}>
              اختاري الصالون والخدمة، حددي الميعاد والكوافيرة، والتأكيد بيوصل على واتساب. مفيش تطبيق تنزّليه ومفيش حساب بنكي —
              بتدفعي في الصالون زي ما انتِ متعودة.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="/" className="btn btn-main">جربي التطبيق</a>
              <a href="#salons" className="btn btn-ghost">سجلي صالونك</a>
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              <span className="chip"><span className="dot" style={{ width: 7, height: 7, borderRadius: 99, background: "#5FD08B", display: "inline-block" }} /> حجز فوري</span>
              <span className="chip">تأكيد على واتساب</span>
              <span className="chip">كارت أختام ومكافآت</span>
            </div>
          </div>

          {/* phone mockup */}
          <div className="flex justify-center" data-reveal>
            <div className="relative">
              <div className="glow" style={{ width: 260, height: 260, background: "var(--rose)", inset: "auto -40px -30px auto" }} />
              <div className="phone">
                <div className="screen">
                  <div className="sweep" />
                  <div style={{ padding: 16 }}>
                    <div style={{ fontSize: 10, color: "var(--muted)", fontWeight: 700 }}>القاهرة · المعادي</div>
                    <div style={{ fontFamily: "var(--font-kufi)", fontSize: 15, fontWeight: 800, marginTop: 4 }}>صالون ليلى بيوتي</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
                      {["منيكير", "رموش", "شعر"].map((t) => (
                        <span key={t} style={{ fontSize: 9, padding: "4px 8px", borderRadius: 99, background: "rgba(228,129,154,.16)", color: "var(--rose)", fontWeight: 700 }}>{t}</span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, padding: "6px 16px" }}>
                    {[1, 2, 3].map((i) => (
                      <div key={i} style={{ flex: 1, height: 52, borderRadius: 12, background: i === 2 ? "linear-gradient(135deg,var(--rose),var(--deep))" : "rgba(255,255,255,.07)" }} />
                    ))}
                  </div>
                  <div className="float-card" style={{ margin: "10px 16px", padding: 12, borderRadius: 16, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.10)", animationDelay: ".35s" }}>
                    <div style={{ fontSize: 9.5, color: "var(--muted)", fontWeight: 700 }}>الكوافيرة</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                      <span style={{ width: 26, height: 26, borderRadius: 99, background: "linear-gradient(135deg,var(--rose),var(--deep))" }} />
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 800 }}>سارة فتحي</div>
                        <div style={{ fontSize: 9, color: "var(--muted)", fontWeight: 700 }}>رموش · ★ 4.8</div>
                      </div>
                    </div>
                  </div>
                  <div className="float-card" style={{ margin: "0 16px", padding: 12, borderRadius: 16, background: "rgba(95,208,139,.14)", border: "1px solid rgba(95,208,139,.3)", animationDelay: ".7s" }}>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: "#8BE3AE" }}>الحجز اتأكد على واتساب</div>
                    <div style={{ fontSize: 9, color: "var(--muted)", fontWeight: 700, marginTop: 3 }}>السبت ١٢ ديسمبر · ٧:٣٠ م</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, margin: "10px 16px" }}>
                    <div style={{ flex: 1, padding: 10, borderRadius: 14, background: "rgba(255,255,255,.06)" }}>
                      <div style={{ fontSize: 9, color: "var(--muted)", fontWeight: 700 }}>المدة</div>
                      <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 3 }}>٦٠ دقيقة</div>
                    </div>
                    <div style={{ flex: 1, padding: 10, borderRadius: 14, background: "rgba(255,255,255,.06)" }}>
                      <div style={{ fontSize: 9, color: "var(--muted)", fontWeight: 700 }}>الدفع</div>
                      <div style={{ fontSize: 12.5, fontWeight: 800, marginTop: 3 }}>في الصالون</div>
                    </div>
                  </div>
                  <div style={{ position: "absolute", insetInline: 0, bottom: 0, height: 54, borderTop: "1px solid rgba(255,255,255,.09)", background: "rgba(18,9,14,.9)", display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 22px" }}>
                    {["⌂", "⌕", "◷", "☺"].map((g, i) => (
                      <span key={g} style={{ fontSize: 15, color: i === 0 ? "var(--rose)" : "rgba(255,255,255,.30)" }}>{g}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- how it works ---------------- */}
      <section id="how" className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
        <div data-reveal>
          <span className="eyebrow">إزاي بيشتغل</span>
          <h2 style={{ fontSize: "clamp(22px,3vw,32px)", marginTop: 10 }}>تلات خطوات وبس</h2>
        </div>
        <div className="mt-8 grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))" }}>
          {[
            { n: "١", t: "اختاري الصالون والخدمة", d: "شوفي الصالونات القريبة منك على الخريطة، افتحي البطاقة، وشوفي الفريق والأسعار والتقييمات." },
            { n: "٢", t: "حددي الميعاد والكوافيرة", d: "اختاري اليوم والساعة، واختاري الكوافيرة اللي تحبيها أو سيبها «أي كوافيرة متاحة»." },
            { n: "٣", t: "أكدي على واتساب", d: "رسالة واحدة بتوصل للصالون فيها كل التفاصيل، والتأكيد بيجيلك على نفس المحادثة." },
          ].map((s, i) => (
            <div key={s.n} className="card" data-reveal style={{ padding: 22, transitionDelay: `${i * 90}ms` }}>
              <div style={{ width: 40, height: 40, borderRadius: 14, display: "grid", placeItems: "center", background: "rgba(228,129,154,.16)", color: "var(--rose)", fontFamily: "var(--font-kufi)", fontWeight: 800, fontSize: 17 }}>{s.n}</div>
              <h3 style={{ fontSize: 16.5, marginTop: 14 }}>{s.t}</h3>
              <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.85, color: "var(--fg2)" }}>{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- for salons ---------------- */}
      <section id="salons" className="wrap" style={{ paddingTop: 40, paddingBottom: 40 }}>
        <div className="card" data-reveal style={{ padding: "clamp(22px,4vw,40px)", background: "linear-gradient(140deg, rgba(139,92,246,.20), rgba(20,10,16,.35))" }}>
          <div className="grid items-center gap-8" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
            <div>
              <span className="eyebrow">للصالونات والسبا</span>
              <h2 style={{ fontSize: "clamp(22px,3vw,32px)", marginTop: 10 }}>لوحة تحكم كاملة… واشتراك واحد</h2>
              <p style={{ marginTop: 12, fontSize: 14, lineHeight: 1.9, color: "var(--fg2)" }}>
                حجوزات اليوم، قبول واعتذار بضغطة، تسجيل الدفع، كارت أختام للعميلة، وملف كامل لكل عميلة.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="chip">٤٩٩ ج.م شهريًا</span>
                <span className="chip">١٪ عمولة على الدفع بالكارت بس</span>
                <span className="chip">الكاش من غير عمولة</span>
              </div>
              <a href="/join/stylist" className="btn btn-main mt-7">سجلي ككوافيرة حرة</a>
            </div>
            <div className="grid gap-3">
              {[
                { l: "الاشتراك الشهري", v: "٤٩٩ ج.م" },
                { l: "عمولة الدفع بالكارت", v: "١٪" },
                { l: "عمولة الكاش", v: "٠" },
              ].map((r) => (
                <div key={r.l} className="flex items-center justify-between" style={{ padding: "16px 18px", borderRadius: 16, background: "rgba(255,255,255,.05)", border: "1px solid var(--line)" }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "var(--fg2)" }}>{r.l}</span>
                  <b style={{ fontFamily: "var(--font-kufi)", fontSize: 18, color: "var(--rose)" }}>{r.v}</b>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- for stylists ---------------- */}
      <section id="stylists" className="wrap" style={{ paddingTop: 24, paddingBottom: 40 }}>
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))" }}>
          <div className="card" data-reveal style={{ padding: 24 }}>
            <span className="eyebrow">للكوافيرات المستقلات</span>
            <h2 style={{ fontSize: 24, marginTop: 10 }}>من غير اشتراك شهري</h2>
            <p style={{ marginTop: 10, fontSize: 13.5, lineHeight: 1.9, color: "var(--fg2)" }}>
              سجّلي نفسك، حددي أسعارك ومواعيدك، واستقبلي حجوزات البيت. مفيش رسوم شهرية على الكوافيرة المستقلة.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="chip">بدون اشتراك</span>
              <span className="chip">هي اللي تحط سعرها</span>
              <span className="chip">حجز منزلي</span>
            </div>
          </div>
          <div className="card" data-reveal style={{ padding: 24, transitionDelay: "90ms" }}>
            <span className="eyebrow">للعميلة</span>
            <h2 style={{ fontSize: 24, marginTop: 10 }}>مفيش رسوم على الحجز</h2>
            <p style={{ marginTop: 10, fontSize: 13.5, lineHeight: 1.9, color: "var(--fg2)" }}>
              سعر الخدمة كله بيروح للصالون. لمسة مش بتاخد منك حاجة، وبتدفعي في الصالون كاش أو كارت.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="chip">بدون رسوم حجز</span>
              <span className="chip">كارت أختام</span>
              <span className="chip">تقييمات حقيقية</span>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- numbers ---------------- */}
      <section id="numbers" className="wrap" style={{ paddingTop: 30, paddingBottom: 60 }}>
        <div className="grid gap-4 text-center" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }} data-reveal>
          {[
            { v: countryCount.value, l: "دول", suffix: "" },
            { v: providerCount.value, l: "مزوّد خدمة معتمد", suffix: "+" },
            { v: ratingCount.value / 10, l: "متوسط تقييم المزوّدين", suffix: "" },
            { v: 499, l: "اشتراك الصالون شهريًا (ج.م)", suffix: "" },
          ].map((s) => (
            <div key={s.l} className="card" style={{ padding: "26px 18px" }}>
              <div ref={s.l === "دول" ? countryCount.ref : s.l.startsWith("مزوّد") ? providerCount.ref : s.l.startsWith("متوسط") ? ratingCount.ref : undefined} style={{ fontFamily: "var(--font-kufi)", fontSize: 34, fontWeight: 800, color: "var(--rose)" }}>
                {Number.isInteger(s.v) ? s.v : s.v.toFixed(1)}
                {s.suffix}
              </div>
              <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>{s.l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- closing ---------------- */}
      <section className="wrap" style={{ paddingBottom: 80 }}>
        <div className="card text-center" data-reveal style={{ padding: "clamp(28px,5vw,52px)", background: "linear-gradient(140deg, rgba(139,92,246,.24), rgba(20,10,16,.4))" }}>
          <h2 style={{ fontSize: "clamp(22px,3.4vw,34px)" }}>جاهزة تجربي لمسة؟</h2>
          <p style={{ marginTop: 12, fontSize: 14, color: "var(--fg2)" }}>افتحي التطبيق، اختاري صالونك، واحجزي في أقل من دقيقة.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a href="/" className="btn btn-main">جربي التطبيق</a>
            <a href="/join/stylist" className="btn btn-ghost">سجلي ككوافيرة حرة</a>
          </div>
          <div style={{ marginTop: 28, fontSize: 11.5, color: "var(--muted)", fontWeight: 700 }}>
            لمسة · Touch — فكرة وتنفيذ: عمرو موسى
          </div>
        </div>
      </section>
    </div>
  );
}
