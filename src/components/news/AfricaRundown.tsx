import { africaRundownTheme, parseRundownStories } from "@/lib/rundownStories";
import { useNightBanner } from "@/hooks/useNightBanner";
import { DaySky, NightSky } from "./AfricaSky";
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

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra",
  });
}

const hasText = (html: string) => html.replace(/<[^>]+>/g, "").trim().length > 0;

/** Story text block. `html` must come from parseRundownStories (already cleaned by DOMPurify). */
function StoryHtml({ html, className }: { html: string; className: string }) {
  return <div className={`ar-body ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

// ---------- the page ----------
export function AfricaRundown({ title, content, createdAt }: AfricaRundownProps) {
  useNightBanner();
  const { intro, stories } = parseRundownStories(content); // DOMPurify-cleaned
  const theme = africaRundownTheme(title);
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

        {/* Starts BELOW the banner (no negative margin): an overlap hid the skyline's bottom row (Edmund, 9 Dec). */}
        <div className="relative mt-4 md:mt-5 px-3 md:px-8 pb-6 md:pb-8 flex flex-col gap-3 md:gap-4">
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
