// Homepage section 5, the Jobs strip. Two looks, picked by the owner on 10 Dec 2026:
//   light mode = design Y04 "Ghana | Nigeria side by side": both countries with their own live count, one tap opens that country's jobs.
//   dark mode  = design Y11 "Terminal": a command-line window types out today's numbers and the newest jobs.
// Both looks are in the page; Tailwind's dark: class shows one (same as the tools section).
// (The earlier Y20 calendar version is saved in DOCS/home-preview-saved/2026-12-10-y04-y11/before/.)
//
// Everything is live from the Jobs API (the same requests the Jobs page makes, src/lib/careers.ts):
//   all open to the country · work from home · located in the country · new today · the 3 newest jobs.
// If a request fails, that number is left out; nothing is ever made up.
// The numbers are only asked for when the section comes near the screen (it is far down the page).
// The country choice uses the same browser key as the Jobs page (tt_careers_country), so the Jobs page
// opens on the country the visitor picked here.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { cn } from "@/lib/utils";
import {
  COUNTRY_NAME, EMPTY_STATE, isJobId, jobsUrl, postedAgo,
  type BoardState, type Country, type Job, type JobPage,
} from "@/lib/careers";

// The jobs board's address. Written out (not CAREERS_BASE): only the board itself may link through
// CAREERS_BASE (scripts/test-careers.mts keeps the old preview address from leaking onto the site).
const JOBS_PAGE = "/careers";

const COUNTRY_KEY = "tt_careers_country"; // must match COUNTRY_KEY in src/pages/careers/CareersBoard.tsx
const COUNTRIES: Country[] = ["GH", "NG"];

type StripData = { total: number | null; remote: number | null; local: number | null; today: number | null; jobs: Job[] };
const cache = new Map<Country, Promise<StripData>>();

function getPage(country: Country, s: Partial<BoardState>, limit: number): Promise<JobPage> {
  return fetch(jobsUrl(country, { ...EMPTY_STATE, ...s }, limit), { headers: { Accept: "application/json" } }).then((r) =>
    r.ok ? r.json() : Promise.reject(new Error(String(r.status)))
  );
}

function loadStrip(country: Country): Promise<StripData> {
  let p = cache.get(country);
  if (!p) {
    p = Promise.allSettled([
      getPage(country, {}, 3),
      getPage(country, { kind: "remote" }, 1),
      getPage(country, { kind: "local" }, 1),
      getPage(country, { posted: "day" }, 1),
    ]).then(([all, remote, local, today]) => {
      if ([all, remote, local, today].every((r) => r.status === "rejected")) throw new Error("jobs unavailable");
      const n = (r: PromiseSettledResult<JobPage>) => (r.status === "fulfilled" ? r.value.total : null);
      return {
        total: n(all),
        remote: n(remote),
        local: n(local),
        today: n(today),
        jobs: all.status === "fulfilled" ? all.value.items.slice(0, 3) : [],
      };
    });
    p.catch(() => cache.delete(country)); // try again on the next visit
    cache.set(country, p);
  }
  return p;
}

const fmt = (n: number) => n.toLocaleString("en-GB");

function rememberCountry(c: Country) {
  try {
    window.localStorage.setItem(COUNTRY_KEY, c);
  } catch {
    /* private mode: just not remembered */
  }
}

function NigeriaFlag({ className = "w-4 h-[11px]" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block rounded-[1px] ring-1 ring-slate-200 dark:ring-slate-600", className)}
      style={{ background: "linear-gradient(90deg,#008751 0 33%,#fff 33% 66%,#008751 66%)" }}
    />
  );
}

function Flag({ country, big = false }: { country: Country; big?: boolean }) {
  const size = big ? "w-[22px] h-[15px]" : "w-4 h-[11px]";
  return country === "GH" ? (
    <span aria-hidden="true" className="inline-flex">
      <GhanaFlag className={cn(size, "rounded-[1px]")} />
    </span>
  ) : (
    <NigeriaFlag className={size} />
  );
}

/* ------------------------------------------------------------------ */
/* LIGHT MODE: Y04 "Ghana | Nigeria side by side"                      */
/* ------------------------------------------------------------------ */

function CountryCard({ country, d, failed }: { country: Country; d?: StripData; failed: boolean }) {
  const gh = country === "GH";
  const name = COUNTRY_NAME[country];
  const loading = !d && !failed;
  const facts = d
    ? [
        d.remote != null ? `${fmt(d.remote)} from home` : null,
        d.local != null ? `${fmt(d.local)} in ${name}` : null,
        // Left out when it is 0: "0 new today" reads like the board is broken (audit, 10 Dec 2026).
        d.today ? `${fmt(d.today)} new today` : null,
      ].filter(Boolean)
    : [];
  return (
    <Link
      to={JOBS_PAGE}
      onClick={() => rememberCountry(country)}
      className={cn(
        "group flex flex-col gap-1.5 md:gap-2.5 p-3.5 md:px-6 md:py-5 rounded-2xl border-[1.5px] transition-shadow hover:shadow-md",
        gh
          ? "border-amber-300 bg-[linear-gradient(135deg,#fef3c7,#fff_60%)]"
          : "border-green-300 bg-[linear-gradient(135deg,#dcfce7,#fff_60%)]"
      )}
    >
      <span className="flex items-center gap-2 text-sm md:text-base font-black text-slate-900">
        <Flag country={country} big />
        In {name}
      </span>
      {d?.total != null ? (
        <span className="block text-[32px] md:text-[46px] leading-none font-black tracking-[-0.03em] tabular-nums text-slate-900">
          {fmt(d.total)}
        </span>
      ) : loading ? (
        <span aria-hidden="true" className="block h-8 md:h-[46px] w-32 md:w-44 rounded-lg bg-slate-200/80 animate-pulse" />
      ) : null}
      <span className="text-[13px] md:text-sm font-bold leading-snug text-slate-900">
        {d?.total != null ? "jobs you can apply for from " : "Jobs you can apply for from "}
        {name}
      </span>
      {facts.length > 0 && (
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] md:text-[12.5px] font-bold text-slate-600">
          {facts.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </span>
      )}
      <span className={cn("inline-flex items-center gap-1.5 text-[13.5px] font-black", gh ? "text-amber-700" : "text-green-700")}>
        See {name} jobs
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

function LightLook({ data, failed }: { data: Partial<Record<Country, StripData>>; failed: Partial<Record<Country, boolean>> }) {
  return (
    <div className="dark:hidden flex flex-col gap-3 md:gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-[11px] md:text-xs font-extrabold tracking-[0.14em] text-green-700">JOBS</span>
        <h2 className="text-xl md:text-2xl font-black tracking-tight leading-tight text-slate-900">
          <span className="md:hidden">Pick your country</span>
          <span className="hidden md:inline">Pick your country. The jobs are waiting.</span>
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4">
        {COUNTRIES.map((c) => (
          <CountryCard key={c} country={c} d={data[c]} failed={!!failed[c]} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DARK MODE: Y11 "Terminal"                                           */
/* ------------------------------------------------------------------ */

// Lines appear one after another, like a command being typed out. Only when the visitor allows motion.
const TERMINAL_CSS =
  "@keyframes ttTermIn{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}" +
  "@keyframes ttTermBlink{0%,49%{opacity:1}50%,100%{opacity:0}}" +
  "@media (prefers-reduced-motion:no-preference){" +
  ".tt-term-line{animation:ttTermIn .35s ease-out both}" +
  ".tt-term-cursor{animation:ttTermBlink 1.1s step-end infinite}}";

function CountrySwitch({ country, onPick }: { country: Country; onPick: (c: Country) => void }) {
  return (
    <div role="group" aria-label="Jobs open to people in" className="inline-flex gap-0.5 p-[3px] rounded-full bg-slate-800 self-start">
      {COUNTRIES.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onPick(k)}
          aria-pressed={country === k}
          className={cn(
            "inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-full text-xs font-extrabold transition-colors",
            country === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-300 hover:text-white"
          )}
        >
          <Flag country={k} />
          {COUNTRY_NAME[k]}
        </button>
      ))}
    </div>
  );
}

function Terminal({ country, d, failed, now }: { country: Country; d?: StripData; failed: boolean; now: Date | null }) {
  const name = COUNTRY_NAME[country];
  const loading = !d && !failed;
  const counts = d
    ? [
        d.total != null ? `${fmt(d.total)} open` : null,
        d.remote != null ? `${fmt(d.remote)} from home` : null,
        d.local != null ? `${fmt(d.local)} in ${name}` : null,
      ].filter(Boolean)
    : [];
  // Each line gets a growing delay, so they appear in order. key={country} on the caller replays it on a switch.
  let step = 0;
  const delay = () => ({ animationDelay: `${(step++) * 0.22}s` });
  return (
    <div className="rounded-xl bg-[#020617] border border-[#1e293b] overflow-hidden min-w-0">
      <div className="h-6 flex items-center gap-1.5 px-2.5 bg-[#111827]" aria-hidden="true">
        <span className="w-[9px] h-[9px] rounded-full bg-[#f87171]" />
        <span className="w-[9px] h-[9px] rounded-full bg-[#fbbf24]" />
        <span className="w-[9px] h-[9px] rounded-full bg-[#4ade80]" />
        <span className="ml-2 text-[10.5px] text-slate-500 font-mono">jobs — techtrendi</span>
      </div>
      <div className="px-3 py-2.5 md:px-[18px] md:py-3.5 font-mono text-[11px] md:text-[13px] leading-[1.7] text-slate-200">
        <span className="tt-term-line block truncate" style={delay()}>
          <span className="text-amber-500" aria-hidden="true">$ </span>
          jobs --open-to {name.toLowerCase()} --new today
        </span>
        {loading && (
          <span className="tt-term-line block text-slate-500" style={delay()}>
            loading…
          </span>
        )}
        {failed && !d && (
          <span className="tt-term-line block text-slate-400" style={delay()}>
            Could not load the numbers. Open the job board below.
          </span>
        )}
        {counts.length > 0 && (
          <span className="tt-term-line block truncate text-green-400" style={delay()}>
            <span aria-hidden="true">✓ </span>
            {counts.join(" · ")}
          </span>
        )}
        {!!d?.today && (
          <span className="tt-term-line block truncate text-green-400" style={delay()}>
            <span aria-hidden="true">✓ </span>
            {fmt(d.today)} new today
          </span>
        )}
        {d?.jobs.map((j, i) => {
          const when = now ? postedAgo(j.posted_at, now) : "";
          return (
            <Link
              key={j.id}
              to={isJobId(j.id) ? `${JOBS_PAGE}?job=${j.id}` : JOBS_PAGE}
              onClick={() => rememberCountry(country)}
              className={cn("tt-term-line truncate hover:underline decoration-slate-500", i === 2 ? "hidden md:block" : "block")}
              style={delay()}
            >
              {when && <span className="text-green-400">[{when}] </span>}
              {j.title}
              {j.company && <span className="text-slate-400"> — {j.company}</span>}
            </Link>
          );
        })}
        <span className="tt-term-line block" style={delay()} aria-hidden="true">
          <span className="text-amber-500">$ </span>
          <span className="tt-term-cursor inline-block w-2 h-3.5 bg-slate-200 align-middle" />
        </span>
      </div>
    </div>
  );
}

function DarkLook({
  country, onPick, d, failed, now,
}: { country: Country; onPick: (c: Country) => void; d?: StripData; failed: boolean; now: Date | null }) {
  const button = (
    <Link
      to={JOBS_PAGE}
      onClick={() => rememberCountry(country)}
      className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-white text-slate-900 hover:bg-slate-200 text-sm font-extrabold transition-colors"
    >
      Open the job board <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </Link>
  );
  return (
    <div className="hidden dark:block">
      <style>{TERMINAL_CSS}</style>
      <div className="flex flex-col gap-2.5 md:grid md:grid-cols-[250px_minmax(0,1fr)] md:gap-7 md:items-center">
        <div className="flex flex-col gap-2.5 md:gap-3">
          <span className="hidden md:block text-xs font-extrabold tracking-[0.14em] text-green-400">JOBS</span>
          {/* Only one of the two looks is ever shown, so only one of the two headings is read out */}
          <h2 className="text-lg md:text-2xl font-black tracking-tight leading-tight text-white">Today&#8217;s jobs, fresh from the server</h2>
          <CountrySwitch country={country} onPick={onPick} />
          <div className="hidden md:flex">{button}</div>
        </div>
        <Terminal key={country} country={country} d={d} failed={failed} now={now} />
        <div className="md:hidden flex flex-col">{button}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function JobsStrip() {
  const ref = useRef<HTMLElement>(null);
  const [country, setCountry] = useState<Country>("GH");
  const [now, setNow] = useState<Date | null>(null);
  const [near, setNear] = useState(false);
  const [data, setData] = useState<Partial<Record<Country, StripData>>>({});
  const [failed, setFailed] = useState<Partial<Record<Country, boolean>>>({});

  useEffect(() => {
    setNow(new Date());
    try {
      if (window.localStorage.getItem(COUNTRY_KEY) === "NG") setCountry("NG");
    } catch {
      /* private mode: Ghana */
    }
  }, []);

  // Ask for the numbers only when the section is close to the screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Both countries: the light look shows them side by side, and the dark look's switch then answers at once.
  useEffect(() => {
    if (!near) return;
    let live = true;
    for (const c of COUNTRIES) {
      loadStrip(c)
        .then((d) => live && setData((old) => ({ ...old, [c]: d })))
        .catch(() => live && setFailed((old) => ({ ...old, [c]: true })));
    }
    return () => {
      live = false;
    };
  }, [near]);

  const pick = (c: Country) => {
    setCountry(c);
    rememberCountry(c);
  };

  return (
    <section
      ref={ref}
      id="jobs"
      aria-label="Jobs"
      className="py-8 md:py-10 bg-white border-t border-slate-200 dark:bg-[#0f172a] dark:border-[#1e293b]"
    >
      <div className="container">
        <LightLook data={data} failed={failed} />
        <DarkLook country={country} onPick={pick} d={data[country]} failed={!!failed[country]} now={now} />
      </div>
    </section>
  );
}
