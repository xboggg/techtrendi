import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DaySky, NightSky } from "@/components/news/AfricaSky";
import { useNightBanner } from "@/hooks/useNightBanner";
import { africaRundownTheme } from "@/lib/rundownStories";
import type { RundownEdition } from "@/components/home/RundownLive";

/**
 * Homepage: the "Ghana & Africa" tab of The Rundown box (owner's pick 9 Dec 2026, board H1-H4).
 * Light mode = a small copy of the article page's A18 banner (sun 6am-6pm, night from 6pm, by the
 * visitor's clock) over the page's light cream. Dark mode = the page's "6PM BULLETIN" look.
 * Both looks are drawn and the site's dark class picks one. Loads after mount like RundownLive.
 */

type Look = "world" | "light" | "dark";
const MAX_TOPICS = 10;

function topicsFrom(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return Array.from(doc.querySelectorAll("h3"))
    .map((h) => (h.textContent || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, MAX_TOPICS);
}

const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Accra" });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });

function Topics({ items, slug, num, text, pending }: { items: string[]; slug: string; num: string; text: string; pending: string }) {
  return (
    <div className="lg:flex-1">
      <ol className="flex flex-col gap-0.5 pb-2" aria-label="Today's topics">
        {items.length === 0
          ? [0, 1, 2, 3, 4].map((i) => <li key={i} className={`h-6 my-0.5 rounded animate-pulse ${pending}`} />)
          : items.map((t, i) => (
            <li key={i}>
              <Link to={`/news/${slug}`} className={`flex gap-2.5 rounded-lg px-2 py-1.5 -mx-2 text-[13.5px] leading-snug transition-colors ${text}`}>
                <span className={`w-5 shrink-0 text-right font-black tabular-nums ${num}`}>{i + 1}</span>
                <span>{t}</span>
              </Link>
            </li>
          ))}
      </ol>
    </div>
  );
}

function Earlier({ editions, dateClass, textClass, border }: { editions: RundownEdition[]; dateClass: string; textClass: string; border: string }) {
  if (editions.length === 0) return null;
  return (
    <div className={`mt-auto pt-3 border-t ${border} flex flex-col gap-1.5 shrink-0`}>
      {editions.slice(0, 4).map((e) => (
        <Link key={e.id} to={`/news/${e.slug}`} className={`flex items-center gap-1.5 text-sm font-semibold ${textClass}`}>
          <span className={`shrink-0 ${dateClass}`}>{shortDay(e.created_at)}</span>
          <span className="opacity-40">·</span>
          <span className="truncate">{africaRundownTheme(e.title)}</span>
        </Link>
      ))}
    </div>
  );
}

// `content` is optional: a caller that already has the article text can pass it and skip the fetch.
type AfricaEdition = RundownEdition & { content?: string };

export function AfricaRundownBox({ editions, tabs }: { editions: AfricaEdition[]; tabs?: (look: Look) => ReactNode }) {
  useNightBanner();
  const [today, ...earlier] = editions;
  const [topics, setTopics] = useState<string[]>([]);

  const todayId = today?.id;
  const todayContent = today?.content;
  useEffect(() => {
    if (todayContent) { setTopics(topicsFrom(todayContent)); return; }
    if (!todayId) return;
    let alive = true;
    supabase.from("news").select("content").eq("id", todayId).maybeSingle()
      .then(({ data }) => {
        if (alive && data?.content) setTopics(topicsFrom(data.content));
      }, () => { /* topics stay as placeholders; the links still work */ });
    return () => { alive = false; };
  }, [todayId, todayContent]);

  if (!today) return null;
  const theme = africaRundownTheme(today.title);
  const day = dayLabel(today.created_at);
  const href = `/news/${today.slug}`;

  return (
    <div className="ar-root h-full">
      {/* ===== Light mode: A18 sky (sun by day, night from 6pm) on cream ===== */}
      <div className="dark:hidden h-full rounded-3xl p-[2px]" style={{ background: "linear-gradient(160deg,#f97316,#be185d 45%,#4338ca)" }}>
        <div className="relative h-full overflow-hidden rounded-[22px] bg-[#fff7ed] flex flex-col">
          <div className="relative h-[164px] shrink-0 overflow-hidden">
            <DaySky variant="box" />
            <NightSky variant="box" />
            <div className="relative px-4 pt-4 md:px-6 md:pt-5 text-white flex flex-col gap-2.5">
              {tabs?.("light")}
              <div className="flex flex-col gap-0.5 max-w-[78%]">
                <span className="text-[10px] font-black tracking-[0.12em] uppercase text-amber-200 whitespace-nowrap">The Rundown · Ghana &amp; Africa</span>
                <Link to={href} className="text-lg md:text-xl font-black leading-tight hover:underline underline-offset-2">{theme}</Link>
                <span className="text-[11px] font-bold text-orange-50/90">{day} · your 6pm briefing</span>
              </div>
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col gap-3 px-4 pt-3 pb-4 md:px-6 md:pb-5">
            <Topics items={topics} slug={today.slug} num="text-orange-700" text="text-stone-700 hover:bg-orange-100 hover:text-orange-900" pending="bg-orange-100" />
            <Link to={href} className="shrink-0 self-start inline-flex items-center gap-2 rounded-full bg-orange-700 hover:bg-orange-800 text-white font-bold text-sm px-5 py-2.5 transition-colors">
              Read today&apos;s Rundown <ArrowRight className="w-4 h-4" />
            </Link>
            <Earlier editions={earlier} dateClass="text-orange-700" textClass="text-stone-700 hover:text-orange-800" border="border-orange-200" />
          </div>
        </div>
      </div>

      {/* ===== Dark mode: the 6PM BULLETIN look ===== */}
      <div className="hidden dark:block h-full rounded-3xl p-[2px]" style={{ background: "linear-gradient(160deg,#dc2626,#fbbf24 40%,#312e81)" }}>
        <div className="relative h-full overflow-hidden rounded-[22px] text-white px-4 py-4 md:px-6 md:py-5 flex flex-col gap-3" style={{ background: "linear-gradient(160deg,#1e1b4b,#0f172a 60%)" }}>
          {tabs?.("dark")}
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-black tracking-[0.14em]">
              <span className="ar-lamp w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true" />6PM BULLETIN
            </span>
            <span aria-hidden="true" className="flex items-center gap-[3px] h-[18px]">
              {Array.from({ length: 12 }, (_, k) => (
                <span key={k} className="ar-bar w-[3px] h-full rounded-sm bg-amber-400"
                  style={{ animationDuration: `${(0.9 + (k % 4) * 0.17).toFixed(2)}s`, animationDelay: `${((k % 5) * 0.11).toFixed(2)}s` }} />
              ))}
            </span>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <span className="text-[10px] font-black tracking-[0.12em] uppercase text-indigo-300">The Rundown · Ghana &amp; Africa · {day}</span>
            <Link to={href} className="text-xl md:text-[22px] font-black leading-tight hover:underline underline-offset-2">{theme}</Link>
          </div>
          <Topics items={topics} slug={today.slug} num="text-amber-400" text="text-slate-300 hover:bg-white/[0.07] hover:text-white" pending="bg-white/5" />
          <Link to={href} className="shrink-0 self-start inline-flex items-center gap-2 rounded-full bg-amber-400 hover:bg-amber-300 text-indigo-950 font-bold text-sm px-5 py-2.5 transition-colors">
            Read today&apos;s Rundown <ArrowRight className="w-4 h-4" />
          </Link>
          <Earlier editions={earlier} dateClass="text-amber-400" textClass="text-slate-200 hover:text-white" border="border-white/10" />
        </div>
      </div>
    </div>
  );
}

export default AfricaRundownBox;
