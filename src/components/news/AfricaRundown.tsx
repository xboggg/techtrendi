import { useEffect, useLayoutEffect, type CSSProperties } from "react";
import { parseRundownStories } from "@/lib/rundownStories";
import "./africaRundown.css";

/**
 * Page layout for "The Rundown: Ghana & Africa", the daily 6pm Ghana/Africa tech briefing
 * (slug "africa-rundown-..."), chosen by the owner on 9 Dec 2026 from designs A01-A20:
 *  - Light mode = A18 "6pm sunset". The top banner follows the visitor's own clock:
 *    6am-6pm the sun banner, 6pm-6am the night banner (moon, stars, lit windows).
 *    The stories underneath stay on the same light page with white cards all day.
 *  - Dark mode (the site's switch) = A03 "6PM BULLETIN": a radio-bulletin look. It is only a look; there is no audio.
 * Both looks are in the page and CSS picks one (html.dark), so nothing flashes on load.
 * Day or night is set before the first paint by index.html and kept right here (it can turn 6pm while open).
 * Used by NewsArticle; these pages are noindex like the world Rundown (src/config/seoPruning.ts).
 *
 * Safety: every HTML string put into the page below comes from parseRundownStories, which runs the
 * article through DOMPurify first (the same as RundownTabloid). Never pass raw article HTML here.
 */

interface AfricaRundownProps {
  title: string;
  content: string;
  createdAt: string;
}

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function isNightHour(d: Date) {
  const h = d.getHours();
  return h < 6 || h >= 18;
}

/** Keep html[data-tt-night] in step with the visitor's clock while this page is open. */
function useNightBanner() {
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      if (isNightHour(new Date())) root.setAttribute("data-tt-night", "");
      else root.removeAttribute("data-tt-night");
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => {
      window.clearInterval(id);
      root.removeAttribute("data-tt-night");
    };
  }, []);
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra",
  });
}

/** "The Rundown: Ghana & Africa - December 8: Banks, Towers & AI" -> "Banks, Towers & AI". */
function dayTheme(title: string) {
  const rest = title.replace(/^The Rundown\s*:?\s*Ghana\s*(?:&|&amp;|and)\s*Africa\s*[-–—:]\s*/i, "");
  const theme = rest.replace(/^[A-Z][a-z]+\s+\d{1,2}\s*:\s*/, "").trim();
  return theme || rest.trim() || title;
}

const hasText = (html: string) => html.replace(/<[^>]+>/g, "").trim().length > 0;

// ---------- the picture in the banner (same in every render, so the prerendered page matches) ----------
// [left %, width %, height %]
const SKYLINE: [number, number, number][] = [
  [0, 9, 40], [8, 6, 62], [13, 10, 30], [22, 5, 75], [27, 12, 45], [38, 7, 55],
  [44, 14, 28], [57, 6, 68], [62, 11, 38], [72, 8, 58], [79, 13, 33], [91, 9, 50],
];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const r = seeded(5);
  const out: { x: number; y: number; s: number; dur: number; delay: number }[] = [];
  for (let k = 0; out.length < 48 && k < 400; k++) {
    const x = r() * 100, y = r() * 70, delay = r() * 3;
    if (x < 56 && y < 64) continue; // keep the words clear
    out.push({ x, y, s: 1 + (k % 3), dur: 2.5 + (k % 5) * 0.7, delay });
  }
  return out;
})();

const WINDOWS = (() => {
  const r = seeded(7);
  return Array.from({ length: 9 }, (_, k) => {
    const b = SKYLINE[Math.floor(r() * SKYLINE.length)];
    return { left: b[0] + 1 + r() * (b[1] - 2), bottom: 6 + r() * (b[2] - 14), dur: 5 + (k % 4), delay: r() * 4 };
  });
})();

const pct = (n: number) => `${Math.round(n * 100) / 100}%`;

function Skyline({ night }: { night: boolean }) {
  const color = night ? "#0b0a1f" : "#3b0764";
  return (
    <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 md:h-[60px]">
      {SKYLINE.map(([x, w, h], k) => {
        const style: CSSProperties = { left: `${x}%`, width: `${w}%`, height: `${h}%`, background: color };
        if (night) {
          const a = ["cc", "99", "77", "aa"][k % 4];
          style.backgroundImage =
            `repeating-linear-gradient(90deg,transparent 0 3px,${color} 3px 8px),` +
            `repeating-linear-gradient(0deg,${color} 0 4px,#fcd34d${a} 4px 7px)`;
          style.backgroundPosition = "2px 3px";
        }
        return <span key={k} className="absolute bottom-0" style={style} />;
      })}
      {night && WINDOWS.map((w, k) => (
        <span
          key={`w${k}`}
          className="ar-window absolute w-1 h-1 bg-amber-200"
          style={{ left: pct(w.left), bottom: pct(w.bottom), boxShadow: "0 0 6px #fbbf24", animationDuration: `${w.dur}s`, animationDelay: `${w.delay.toFixed(2)}s` }}
        />
      ))}
    </div>
  );
}

function DaySky() {
  return (
    <div aria-hidden="true" className="ar-day absolute inset-0" style={{ background: "linear-gradient(180deg,#4338ca 0%,#be185d 42%,#f97316 78%,#fcd34d 100%)" }}>
      <span className="ar-cloud absolute left-[42%] top-3 w-36 h-10 rounded-full bg-amber-200 opacity-50 blur-md hidden md:block" />
      <span className="ar-cloud absolute left-[60%] md:left-[52%] top-[120px] w-24 h-7 rounded-full bg-amber-200 opacity-40 blur-md" style={{ animationDuration: "18s", animationDelay: "2s" }} />
      <span className="ar-cloud absolute left-[80%] top-5 w-28 h-8 rounded-full bg-amber-200 opacity-50 blur-md hidden md:block" style={{ animationDelay: "1s" }} />
      <span
        className="ar-sun absolute rounded-full right-[10%] top-[150px] w-11 h-11 md:right-[22%] md:top-10 md:w-[92px] md:h-[92px]"
        style={{ background: "radial-gradient(circle,#fff7cc,#fbbf24 55%,#f59e0b)", boxShadow: "0 0 60px 10px rgba(251,191,36,.7)" }}
      />
      <Skyline night={false} />
    </div>
  );
}

function NightSky() {
  return (
    <div aria-hidden="true" className="ar-night absolute inset-0" style={{ background: "linear-gradient(180deg,#020617 0%,#0f1238 45%,#2e1065 82%,#4c1d95 100%)" }}>
      {STARS.map((s, k) => (
        <span
          key={k}
          className="ar-star absolute rounded-full bg-white"
          style={{ left: pct(s.x), top: pct(s.y), width: s.s, height: s.s, boxShadow: `0 0 ${s.s * 2}px #fff`, animationDuration: `${s.dur.toFixed(1)}s`, animationDelay: `${s.delay.toFixed(2)}s` }}
        />
      ))}
      <span className="ar-shoot absolute left-1/2 top-3.5 w-[110px] h-0.5 rounded hidden md:block" style={{ background: "linear-gradient(90deg,rgba(255,255,255,0),#fff)" }} />
      <span
        className="ar-moon absolute rounded-full right-[8%] top-[150px] w-10 h-10 md:right-[24%] md:top-8 md:w-[74px] md:h-[74px]"
        style={{ boxShadow: "inset -0.2em 0.08em 0 0 #fef3c7", fontSize: "clamp(40px, 9vw, 74px)", filter: "drop-shadow(0 0 14px rgba(254,243,199,.55))" }}
      />
      <Skyline night />
    </div>
  );
}

/** Story text block. `html` must come from parseRundownStories (already cleaned by DOMPurify). */
function StoryHtml({ html, className }: { html: string; className: string }) {
  return <div className={`ar-body ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

// ---------- the page ----------
export function AfricaRundown({ title, content, createdAt }: AfricaRundownProps) {
  useNightBanner();
  const { intro, stories } = parseRundownStories(content); // DOMPurify-cleaned
  const theme = dayTheme(title);
  const date = fmtDate(createdAt);
  const count = `${stories.length} ${stories.length === 1 ? "story" : "stories"}`;
  const showIntro = hasText(intro);

  return (
    <div className="ar-root">
      {/* ===== LIGHT MODE: A18, sun banner by day, night banner from 6pm ===== */}
      <div className="ar-light dark:hidden rounded-2xl overflow-hidden shadow-xl border border-orange-100 bg-[#fff7ed] text-stone-900">
        <div className="relative h-[220px] md:h-[250px] overflow-hidden">
          <DaySky />
          <NightSky />
          <div className="relative px-4 pt-6 md:px-8 md:pt-7 text-white">
            <h1 className="flex flex-col gap-1">
              <span className="text-[11px] md:text-xs font-black tracking-[0.16em] uppercase text-amber-200">The Rundown · Ghana &amp; Africa</span>
              <span className="text-[26px] md:text-4xl font-black leading-[1.05]">Your 6pm tech briefing</span>
            </h1>
            <p className="mt-1.5 text-[13px] md:text-sm font-bold text-orange-50 max-w-[75%] md:max-w-[60%]">{date} · {theme}</p>
          </div>
        </div>

        <div className="relative -mt-3 md:-mt-5 px-3 md:px-8 pb-6 md:pb-8 flex flex-col gap-3 md:gap-4">
          {showIntro && (
            <StoryHtml
              html={intro}
              className="ar-rise rounded-2xl bg-white p-4 md:p-5 text-[15px] md:text-base leading-relaxed text-stone-700 shadow-[0_8px_22px_rgba(190,24,93,.12)] border-t-[3px] border-orange-500"
            />
          )}
          <div className="grid md:grid-cols-2 items-start gap-3 md:gap-4">
            {stories.map((s, i) => (
              <section
                key={i}
                className="ar-rise rounded-2xl bg-white p-4 shadow-[0_8px_22px_rgba(190,24,93,.12)] border-t-[3px] border-orange-500 flex flex-col gap-2"
                style={{ animationDelay: `${Math.min(i, 8) * 0.08}s` }}
              >
                <div className="flex items-start gap-2.5">
                  <span className="shrink-0 rounded-full bg-orange-100 text-orange-800 text-xs font-black px-2 py-0.5 mt-0.5">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="text-base md:text-[17px] font-extrabold leading-snug text-stone-900">{s.heading}</h2>
                </div>
                <StoryHtml html={s.html} className="text-[15px] leading-relaxed text-stone-600" />
              </section>
            ))}
          </div>
          <div className="mt-2 pt-3 border-t border-orange-200 flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-wide text-stone-500">
            <span>TechTrendi · The Rundown</span>
            <span className="text-right">Ghana &amp; Africa, every evening at 6</span>
          </div>
        </div>
      </div>

      {/* ===== DARK MODE: A03, the 6pm bulletin ===== */}
      <div
        className="ar-dark hidden dark:block rounded-2xl overflow-hidden shadow-xl border border-white/10 text-slate-100"
        style={{ background: "linear-gradient(160deg,#1e1b4b,#0f172a 60%)" }}
      >
        <div className="p-4 md:p-8 grid md:grid-cols-[250px_1fr] gap-5 md:gap-8">
          <div className="flex flex-col gap-3 md:sticky md:top-24 self-start">
            <span className="inline-flex self-start items-center gap-2 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-black tracking-[0.14em] text-white">
              <span className="ar-lamp w-2 h-2 rounded-full bg-white" aria-hidden="true" />6PM BULLETIN
            </span>
            <h1 className="flex flex-col gap-1.5">
              <span className="text-[11px] md:text-xs font-black tracking-[0.14em] uppercase text-indigo-300">The Rundown · Ghana &amp; Africa</span>
              <span className="text-[26px] md:text-[32px] font-black leading-[1.05] text-white">{theme}</span>
            </h1>
            <span aria-hidden="true" className="flex items-center gap-[3px] h-6">
              {Array.from({ length: 14 }, (_, k) => (
                <span
                  key={k}
                  className="ar-bar w-1 h-full rounded-sm bg-amber-400"
                  style={{ animationDuration: `${(0.9 + (k % 4) * 0.17).toFixed(2)}s`, animationDelay: `${((k % 5) * 0.11).toFixed(2)}s` }}
                />
              ))}
            </span>
            {showIntro && <StoryHtml html={intro} className="text-[14.5px] leading-relaxed text-slate-300" />}
            <span className="text-xs font-bold text-slate-400">{date} · {count}</span>
          </div>

          <div className="flex flex-col gap-3">
            {stories.map((s, i) => (
              <section
                key={i}
                className="ar-rise flex gap-3 rounded-xl border border-white/10 bg-white/[0.06] p-3.5 md:p-4"
                style={{ animationDelay: `${Math.min(i, 8) * 0.08}s` }}
              >
                <span className="shrink-0 font-mono text-xl md:text-2xl leading-none text-amber-400">{String(i + 1).padStart(2, "0")}</span>
                <div className="flex flex-col gap-1.5 min-w-0">
                  <h2 className="text-base md:text-[17px] font-extrabold leading-snug text-white">{s.heading}</h2>
                  <StoryHtml html={s.html} className="text-[14.5px] leading-relaxed text-slate-300" />
                </div>
              </section>
            ))}
          </div>
        </div>
        <div className="px-4 md:px-8 py-3 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">
          <span>TechTrendi · The Rundown</span>
          <span className="text-right">Ghana &amp; Africa, every evening at 6</span>
        </div>
      </div>
    </div>
  );
}

export default AfricaRundown;
