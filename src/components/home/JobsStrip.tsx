// Homepage section 5, Jobs: "Connected map" (owner's pick, 26 Dec 2026). One layout for light and dark mode;
// the colours are the --jm-* values in index.css and follow the site's own theme button.
//   phones    = headline, country choice, map, count, button, in one column.
//   computers = headline, country choice with counts, and button on the left; the map on the right.
// (Before this: Y04 light cards / Y11 dark terminal, owner's pick 10 Dec 2026; see git history.)
//
// Everything is live from the Jobs API (the same requests the Jobs page makes, src/lib/careers.ts):
//   all open to the country · work from home · located in the country · new today, and on wide screens
//   the three kinds of work beside the map (MAP_FIELDS), named as on the Jobs page and opening it on them.
// If a request fails, that number is left out; nothing is ever made up.
// The numbers and the map are only asked for when the section comes near the screen (it is far down the page).
// The country choice uses the same browser key as the Jobs page (tt_careers_country), so the Jobs page
// opens on the country the visitor picked here.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Pause, Play } from "lucide-react";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { cn } from "@/lib/utils";
import {
  COUNTRY_NAME, EMPTY_STATE, FIELDS, jobsUrl, writeState,
  type BoardState, type Country, type Field, type JobPage,
} from "@/lib/careers";

// The jobs board's address. Written out (not CAREERS_BASE): only the board itself may link through
// CAREERS_BASE (scripts/test-careers.mts keeps the old preview address from leaking onto the site).
const JOBS_PAGE = "/careers";

const COUNTRY_KEY = "tt_careers_country"; // must match COUNTRY_KEY in src/pages/careers/CareersBoard.tsx
const COUNTRIES: Country[] = ["GH", "NG"];

type StripData = { total: number | null; remote: number | null; local: number | null; today: number | null };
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
      getPage(country, {}, 1),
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
      };
    });
    p.catch(() => cache.delete(country)); // try again on the next visit
    cache.set(country, p);
  }
  return p;
}

/** The kinds of work beside the map (owner's choice, 26 Dec 2026). Their numbers are asked for only when the
 *  labels can be seen (WIDE), and only for the chosen country, to stay far below the server's request limit. */
const MAP_FIELDS: Field[] = ["tech", "data", "support"];
const WIDE = "(min-width: 1280px)"; // Tailwind's xl, where JobsMap.tsx shows the labels
type FieldCounts = Partial<Record<Field, number>>;
const fieldCache = new Map<Country, Promise<FieldCounts>>();

function loadFields(country: Country): Promise<FieldCounts> {
  let p = fieldCache.get(country);
  if (!p) {
    p = Promise.allSettled(MAP_FIELDS.map((f) => getPage(country, { fields: [f] }, 1))).then((all) => {
      if (all.some((r) => r.status === "rejected")) fieldCache.delete(country); // ask again next time
      const counts: FieldCounts = {};
      all.forEach((r, i) => {
        if (r.status === "fulfilled") counts[MAP_FIELDS[i]] = r.value.total;
      });
      return counts;
    });
    fieldCache.set(country, p);
  }
  return p;
}

/** The Jobs page, opened on a choice (its own address format, src/lib/careers.ts). */
const boardLink = (s: Partial<BoardState>) => `${JOBS_PAGE}?${writeState({ ...EMPTY_STATE, ...s })}`;

const fmt = (n: number) => n.toLocaleString("en-GB");

function rememberCountry(c: Country) {
  try {
    window.localStorage.setItem(COUNTRY_KEY, c);
  } catch {
    /* private mode: just not remembered */
  }
}

function Flag({ country }: { country: Country }) {
  const size = "h-5 w-[30px] min-[390px]:h-6 min-[390px]:w-9 rounded-[4px]";
  return country === "GH" ? (
    <span aria-hidden="true" className="inline-flex flex-none">
      <GhanaFlag className={size} />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className={cn("inline-block flex-none ring-1 ring-black/10", size)}
      style={{ background: "linear-gradient(90deg,#008751 0 33.3%,#fff 33.3% 66.6%,#008751 66.6%)" }}
    />
  );
}

/** Work from home · in the country · new today. Any number we don't have is left out. */
function Facts({ country, d, className }: { country: Country; d?: StripData; className?: string }) {
  const facts = d
    ? [
        d.remote != null ? `${fmt(d.remote)} from home` : null,
        d.local != null ? `${fmt(d.local)} in ${COUNTRY_NAME[country]}` : null,
        // Left out when it is 0: "0 new today" reads like the board is broken (audit, 10 Dec 2026).
        d.today ? `${fmt(d.today)} new today` : null,
      ].filter(Boolean)
    : [];
  return <p className={cn("jm-soft min-h-5 text-[13px] font-medium", className)}>{facts.join(" · ")}</p>;
}

/** The flowing lines behind the section: blue at the top left, gold at the bottom right. Decoration only. */
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round((v + (b[i] - v) * t) * 10) / 10);
const wave = (n: number, from: number[], to: number[]) =>
  Array.from({ length: n }, (_, i) => {
    const [mx, my, ...c] = mix(from, to, i / (n - 1));
    return `M${mx} ${my}C${c.join(" ")}`;
  });
const BLUE_WAVE = wave(15, [-10, 190, 50, 60, 95, 92, 190, 98, 280, 104, 310, 50, 345, -10], [-10, 60, 20, 40, 60, 34, 90, 26, 130, 14, 150, 4, 170, -10]);
const GOLD_WAVE = wave(17, [0, 250, 110, 130, 190, 200, 290, 170, 390, 140, 410, 40, 520, 6], [60, 270, 160, 190, 230, 262, 330, 240, 420, 220, 450, 130, 520, 104]);

function Waves() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg viewBox="0 0 350 210" className="jm-waves-blue absolute left-0 top-0 w-[210px] md:w-[300px] xl:w-[420px]" focusable="false">
        {BLUE_WAVE.map((d, i) => (
          <path key={i} d={d} className="jm-wave-blue" style={{ opacity: 0.75 - i * 0.045 }} />
        ))}
      </svg>
      <svg viewBox="0 0 510 260" className="jm-waves-gold absolute bottom-0 right-0 w-[230px] md:w-[400px] xl:w-[600px]" focusable="false">
        <path d={GOLD_WAVE[0]} className="jm-wave-gold jm-wave-shine" />
        {GOLD_WAVE.map((d, i) => (
          <path key={i} d={d} className="jm-wave-gold" style={{ opacity: i ? 0.5 - i * 0.024 : 0.95 }} />
        ))}
      </svg>
    </div>
  );
}

type MapComponent = typeof import("./JobsMap").JobsMap;

export function JobsStrip() {
  const ref = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const [country, setCountry] = useState<Country>("GH");
  const [near, setNear] = useState(false);
  const [data, setData] = useState<Partial<Record<Country, StripData>>>({});
  const [failed, setFailed] = useState<Partial<Record<Country, boolean>>>({});
  const [MapView, setMapView] = useState<MapComponent | null>(null);
  const [drawn, setDrawn] = useState(false); // the lines draw themselves once, the first time the map is seen
  const [onScreen, setOnScreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fields, setFields] = useState<Partial<Record<Country, FieldCounts>>>({});
  const [wide, setWide] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(COUNTRY_KEY) === "NG") setCountry("NG");
    } catch {
      /* private mode: Ghana */
    }
  }, []);

  // Ask for the numbers and the map only when the section is close to the screen.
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

  useEffect(() => {
    if (!near) return;
    let live = true;
    // If the map can't be fetched, the section still works without it. Asked for first, so it never waits behind the numbers.
    import("./JobsMap").then((m) => live && setMapView(() => m.JobsMap)).catch(() => undefined);
    for (const c of COUNTRIES) {
      loadStrip(c)
        .then((d) => live && setData((old) => ({ ...old, [c]: d })))
        .catch(() => live && setFailed((old) => ({ ...old, [c]: true })));
    }
    return () => {
      live = false;
    };
  }, [near]);

  useEffect(() => {
    const mq = window.matchMedia?.(WIDE);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);

  useEffect(() => {
    if (!MapView || !wide) return;
    let live = true;
    loadFields(country).then((f) => live && setFields((old) => ({ ...old, [country]: f })));
    return () => {
      live = false;
    };
  }, [MapView, wide, country]);

  // Draw once when the map is first seen; stop the moving lights whenever it is off the screen.
  useEffect(() => {
    const el = mapRef.current;
    if (!el || !MapView) return;
    if (typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries[entries.length - 1].isIntersecting;
        setOnScreen(seen);
        if (seen) setDrawn(true);
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [MapView]);

  const pick = (c: Country) => {
    setCountry(c);
    rememberCountry(c);
  };

  const count = (c: Country) => (data[c]?.total != null ? fmt(data[c]!.total!) : null);
  const waiting = (c: Country) => !data[c] && !failed[c];
  const name = COUNTRY_NAME[country];

  return (
    <section ref={ref} id="jobs" aria-label="Jobs" className="jobs-map relative overflow-hidden py-7 md:py-10 lg:py-12">
      <Waves />
      <div className="container relative grid gap-3 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:grid-rows-[1fr_auto_1fr] md:gap-x-6 md:gap-y-6 lg:grid-cols-[minmax(0,470px)_minmax(0,1fr)] lg:gap-x-10">
        <div className="md:self-end">
          <h2 className="text-[clamp(25px,8.2vw,34px)] md:text-[32px] lg:text-[44px] font-black leading-[1.08] tracking-[-0.03em]">
            Rooted here.
            <br />
            Working everywhere.
          </h2>
          <p className="jm-soft mt-2 text-[15px] lg:text-lg">
            <span className="block">Jobs you can apply for from Ghana or Nigeria.</span>{" "}
            <span className="block">Most are work from home.</span>
          </p>
        </div>

        <fieldset className="grid min-w-0 grid-cols-2 gap-2.5 md:grid-cols-1 md:gap-3 md:self-center">
          <legend className="sr-only">Show jobs you can apply for from</legend>
          {COUNTRIES.map((c) => (
            <label key={c} className={cn("jm-pick relative flex min-h-[52px] cursor-pointer items-center gap-2 min-[390px]:gap-2.5 rounded-xl px-2.5 min-[390px]:px-3 md:min-h-[76px] md:gap-4 md:rounded-2xl md:px-5", `jm-${c}`)}>
              <input
                type="radio"
                name="jobs-map-country"
                value={c}
                checked={country === c}
                onChange={() => pick(c)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              {/* The very narrowest phones have no room for the flag beside the name */}
              <span className="hidden min-[340px]:inline-flex">
                <Flag country={c} />
              </span>
              <span aria-hidden="true" className="jm-rule hidden h-9 w-px flex-none md:block" />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] min-[390px]:text-base font-bold leading-tight md:text-xl">{COUNTRY_NAME[c]}</span>
                {/* Phones show the count under the map instead */}
                <span className="jm-soft hidden text-[15px] leading-snug tabular-nums md:block">
                  {count(c) ? `${count(c)} jobs` : waiting(c) ? <span aria-hidden="true">…</span> : "See the jobs"}
                </span>
              </span>
              <span aria-hidden="true" className="jm-tick flex h-5 w-5 min-[390px]:h-6 min-[390px]:w-6 flex-none items-center justify-center rounded-full md:h-7 md:w-7">
                {country === c && <Check className="h-4 w-4" strokeWidth={3.5} />}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="relative md:col-start-2 md:row-span-3 md:row-start-1 md:self-center">
          <div
            ref={mapRef}
            data-drawn={drawn}
            data-moving={onScreen && !paused}
            className="jm-map relative mx-auto aspect-[940/700] w-full max-w-[420px] md:max-w-[760px]"
          >
            {MapView && (
              <MapView
                country={country}
                counts={{ GH: count("GH"), NG: count("NG") }}
                labels={MAP_FIELDS.map((f) => {
                  const n = fields[country]?.[f];
                  return { field: f, name: FIELDS[f], count: n != null ? fmt(n) : null, to: boardLink({ fields: [f] }) };
                })}
                homeLink={boardLink({ kind: "remote" })}
                onOpen={() => rememberCountry(country)}
              />
            )}
          </div>
          <div className="jm-soft mx-auto flex max-w-[420px] items-center justify-between gap-3 text-xs md:max-w-[760px]">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="jm-pause -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold"
            >
              {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
              {paused ? "Play motion" : "Pause motion"}
            </button>
            <span className="ml-auto italic">Illustrative connections</span>
          </div>
        </div>

        <div className="md:self-start">
          <p aria-live="polite" className="flex min-h-9 items-center justify-center gap-2.5 text-lg md:hidden">
            <Flag country={country} />
            <span>
              {count(country) ? <b className="text-2xl font-black tabular-nums">{count(country)}</b> : null}
              {count(country) ? " jobs from " : waiting(country) ? "Counting jobs from " : "Jobs from "}
              <b>{name}</b>
            </span>
          </p>
          <Facts country={country} d={data[country]} className="mb-3 text-center md:text-left" />
          <Link
            to={JOBS_PAGE}
            onClick={() => rememberCountry(country)}
            className="jm-cta flex h-[52px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#0a5cf5] px-7 text-[17px] font-bold text-white transition-colors hover:bg-[#084ccc] md:inline-flex md:w-auto"
          >
            Find my next role
            <span className="sr-only">: jobs from {name}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
