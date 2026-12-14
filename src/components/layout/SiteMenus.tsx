import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  ChevronRight,
  Code2,
  FileText,
  Globe,
  Headphones,
  Laptop,
  ListChecks,
  Mail,
  Plane,
  Search,
  Shield,
  Signal,
  Smartphone,
  Sparkles,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { allTools, getToolById, searchTools } from "@/data/tools";
import {
  COUNTRY_CHANGE_EVENT,
  COUNTRY_NAME,
  EMPTY_STATE,
  FIELDS as CAREER_FIELDS,
  jobsUrl,
  type BoardState,
  type Country,
  type Field,
  type JobPage,
} from "@/lib/careers";
import { cn } from "@/lib/utils";

/**
 * The site-wide top menu (used by Header.tsx on every page).
 * Owner-approved 5 items (4 Dec 2026), order changed by the owner on 10 Dec 2026:
 *   Guides · Online Safety · Tools · Data & Deals · Jobs
 * Events, DigiStore, LOL.exe and the smaller topic pages are linked from the footer.
 * Each dropdown is the owner's pick from the 5 Dec 2026 menu designs (named below).
 */

export type NavKey = "guides" | "safety" | "tools" | "deals" | "jobs";
export interface SiteNavItem {
  key: NavKey;
  label: string;
  href: string;
  icon: LucideIcon;
  isLive?: boolean;
  hasMenu?: boolean;
}

export const SITE_NAV: SiteNavItem[] = [
  { key: "guides", label: "Guides", href: "/blog", icon: BookOpen, hasMenu: true },
  { key: "safety", label: "Online Safety", href: "/security", icon: Shield, isLive: true },
  { key: "tools", label: "Tools", href: "/tools", icon: Zap, hasMenu: true },
  { key: "deals", label: "Data & Deals", href: "/data-bundles/ghana", icon: Signal, hasMenu: true },
  { key: "jobs", label: "Jobs", href: "/careers", icon: Briefcase, hasMenu: true },
];

// ---------------------------------------------------------------------------
// "Data & Deals" menu = design D28 "SIM cards".
// Network colours are the same as `networks.*.color` in src/data/ghanaDataBundles.json. They are
// copied here on purpose: that file is 117 KB and the header is on every page.
const SIM_CARDS = [
  { name: "MTN", label: "MTN Data Bundles", href: "/data-bundles/ghana/mtn", bg: "#FFCC00", fg: "#111827" },
  { name: "Telecel", label: "Telecel Data Bundles", href: "/data-bundles/ghana/telecel", bg: "#E60000", fg: "#ffffff" },
  { name: "AT", label: "AT Data Bundles", href: "/data-bundles/ghana/at", bg: "#0057B8", fg: "#ffffff" },
];
const SIM_SHAPE = "polygon(0 0, 74% 0, 100% 20%, 100% 100%, 0 100%)";
const SIM_CHIP = { background: "linear-gradient(135deg, #fde68a, #d97706)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.25)" };

const DARK_BUTTON =
  "mt-2 flex items-center justify-center gap-2 h-11 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 transition-colors";

export function DataDealsMenu({ onPick }: { onPick?: () => void }) {
  return (
    <div className="w-[380px] rounded-2xl border border-border bg-card text-card-foreground shadow-xl p-3.5">
      <div className="flex gap-2.5">
        {SIM_CARDS.map((s) => (
          <Link
            key={s.href}
            to={s.href}
            onClick={onPick}
            aria-label={s.label}
            className="flex-1 h-[150px] rounded-[10px] p-3 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:outline-none"
            style={{ background: s.bg, color: s.fg, clipPath: SIM_SHAPE }}
          >
            <span aria-hidden="true" className="w-10 h-[30px] rounded-md" style={SIM_CHIP} />
            <span>
              <span className="block text-[19px] font-black leading-tight">{s.name}</span>
              <span className="text-[11.5px] font-bold opacity-90">Data bundles</span>
            </span>
          </Link>
        ))}
      </div>
      <Link to="/data-bundles/ghana" onClick={onPick} className={cn(DARK_BUTTON, "mt-3")}>
        Compare all networks <ArrowRight className="w-4 h-4" />
      </Link>
      <Link
        to="/broadband/ghana/mtn-fibre"
        onClick={onPick}
        className="mt-2 flex items-center gap-2 px-1 py-1.5 text-sm font-bold text-foreground hover:text-primary transition-colors"
      >
        <Wifi className="w-4 h-4 text-amber-600" /> MTN Fibre Broadband
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// "Tools" menu = design T08 "Search inside the menu".
// QUICK PICKS: the five tools shown under the search box. Owner decides this list; change ids here only.
// Never label these "popular" / "most used" on the page. Chosen 5 Dec 2026 from the server's own visit
// logs (22 Nov–5 Dec, direct page loads, bots removed): the five tools with the most different visitors.
const TOOL_QUICK_PICKS: { id: string; name: string; colour: string; icon?: LucideIcon }[] = [
  { id: "ghana-tax-calculator", name: "Ghana Tax Calculator", colour: "text-green-600" },
  { id: "ecg-bill-estimator", name: "ECG Bill Estimator", colour: "text-amber-600" },
  { id: "ghana-scam-checker", name: "Ghana Scam Checker", colour: "text-red-600" },
  { id: "job-tracker", name: "Job Application Tracker", colour: "text-blue-600" },
  { id: "this-day-in-history", name: "This Day in History", colour: "text-violet-600" },
];
const QUICK_PICK_TOOLS = TOOL_QUICK_PICKS.flatMap((p) => {
  const t = getToolById(p.id);
  return t ? [{ ...p, href: t.href, icon: p.icon ?? t.icon }] : [];
});

export function ToolsMenu({ onPick }: { onPick?: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const query = q.trim();
  const results = query ? searchTools(query).slice(0, 6) : [];
  const go = (href: string) => {
    onPick?.();
    navigate(href);
  };
  return (
    <div className="w-[320px] rounded-2xl border border-border bg-card text-card-foreground p-3 shadow-xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) go(results[0].href);
          else go("/tools");
        }}
      >
        <label className="flex items-center gap-2 h-11 px-3 rounded-xl border-[1.5px] border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-muted-foreground focus-within:border-amber-500">
          <Search className="w-[17px] h-[17px] shrink-0" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search tools"
            placeholder={`Search ${allTools.length} free tools…`}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[15px] font-medium text-foreground placeholder:text-muted-foreground"
          />
        </label>
      </form>
      {query ? (
        <div className="pt-2">
          {results.length > 0 ? (
            results.map((t) => (
              <Link
                key={t.id}
                to={t.href}
                onClick={onPick}
                className="flex items-center gap-2.5 px-1.5 py-2 rounded-lg text-sm font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <t.icon className="w-[17px] h-[17px] shrink-0 text-amber-600" />
                <span className="truncate">{t.title}</span>
              </Link>
            ))
          ) : (
            <p className="px-1.5 py-3 text-sm text-muted-foreground">No tool with that name. Try another word.</p>
          )}
        </div>
      ) : (
        <>
          <div className="px-1.5 pt-3 pb-1 text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground">QUICK PICKS</div>
          {QUICK_PICK_TOOLS.map((t) => (
            <Link
              key={t.id}
              to={t.href}
              onClick={onPick}
              className="flex items-center gap-2.5 px-1.5 py-2 rounded-lg text-sm font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <t.icon className={cn("w-[17px] h-[17px] shrink-0", t.colour)} />
              {t.name}
            </Link>
          ))}
        </>
      )}
      <Link to="/tools" onClick={onPick} className={DARK_BUTTON}>
        See all {allTools.length} free tools <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// "Guides" menu = design G06 "Big easy rows". Real topic names and pages.
const GUIDE_ROWS = [
  { name: "Money & Fintech", line: "MoMo, banks, saving and getting paid", href: "/smart-income", icon: Wallet, tint: "bg-green-600/10 text-green-600" },
  { name: "Remote Work", line: "Finding and doing online work from Ghana", href: "/remote-work", icon: Laptop, tint: "bg-blue-600/10 text-blue-600" },
  { name: "AI & Productivity", line: "Using AI and apps to get more done", href: "/ai-tech", icon: Sparkles, tint: "bg-violet-600/10 text-violet-600" },
  { name: "Phones & Internet", line: "Phones, data and staying connected", href: "/phones", icon: Smartphone, tint: "bg-amber-600/10 text-amber-600" },
  { name: "Africa Tech Updates", line: "Tech news from across Africa", href: "/news", icon: Globe, tint: "bg-red-600/10 text-red-600" },
  { name: "Ghana Arrival Kit", line: "Visiting Ghana? Phone, money and scam checks", href: "/visit-ghana", icon: Plane, tint: "bg-teal-600/10 text-teal-600" },
];

export function GuidesMenu({ onPick }: { onPick?: () => void }) {
  return (
    <div className="w-[370px] rounded-2xl border border-border bg-card text-card-foreground p-2.5 shadow-xl">
      {GUIDE_ROWS.map((g) => (
        <Link
          key={g.href}
          to={g.href}
          onClick={onPick}
          className="flex items-center gap-3 min-h-[52px] px-2 py-1.5 rounded-xl hover:bg-muted transition-colors"
        >
          <span className={cn("w-9 h-9 rounded-full flex items-center justify-center shrink-0", g.tint)}>
            <g.icon className="w-[18px] h-[18px]" />
          </span>
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-[14.5px] font-bold text-foreground">{g.name}</span>
            <span className="text-[11.5px] text-muted-foreground">{g.line}</span>
          </span>
          <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
        </Link>
      ))}
      <Link to="/blog" onClick={onPick} className={DARK_BUTTON}>
        All guides <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// "Jobs" menu = design K09: J17 kente rows by area of work + the J19 Ghana | Nigeria switch +
// three small grey pills for the CV, cover letter and tracker tools.
// Counts are read live from the Jobs API (same requests the Jobs page makes), only once the menu
// is opened; if they can't load, the numbers are simply left out (never made up).
// Must match COUNTRY_KEY in src/pages/careers/CareersBoard.tsx: picking a country here is the same
// choice as on the Jobs page, so the Jobs page opens on that country.
const JOBS_COUNTRY_KEY = "tt_careers_country";
const KENTE = ["#f59e0b", "#16a34a", "#dc2626", "#0f172a"];
const KENTE_STRIP =
  "repeating-linear-gradient(90deg,#f59e0b 0 14px,#16a34a 14px 28px,#dc2626 28px 42px,#0f172a 42px 48px)";
const JOB_AREAS: { field: Field; icon: LucideIcon; colour: string }[] = [
  { field: "tech", icon: Code2, colour: "text-blue-600" },
  { field: "sales", icon: BarChart3, colour: "text-green-600" },
  { field: "data", icon: Sparkles, colour: "text-violet-600" },
  { field: "support", icon: Headphones, colour: "text-amber-600" },
  { field: "finance", icon: Wallet, colour: "text-teal-600" },
];
const JOB_HELP = [
  { short: "CV", name: "Resume Builder", href: "/tools/resume-builder", icon: FileText, colour: "text-green-600" },
  { short: "Cover letter", name: "Cover Letter Generator", href: "/tools/cover-letter-generator", icon: Mail, colour: "text-violet-600" },
  { short: "Tracker", name: "Job Application Tracker", href: "/tools/job-tracker", icon: ListChecks, colour: "text-blue-600" },
];
type JobCounts = { total: number; fields: Partial<Record<Field, number>> };
const jobCountsCache = new Map<Country, Promise<JobCounts>>();
function loadJobCounts(country: Country): Promise<JobCounts> {
  let p = jobCountsCache.get(country);
  if (!p) {
    const count = (s: Partial<BoardState>) =>
      fetch(jobsUrl(country, { ...EMPTY_STATE, ...s }, 1), { headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((page: JobPage) => page.total);
    p = Promise.all([count({}), ...JOB_AREAS.map((a) => count({ fields: [a.field] }))]).then(([total, ...rest]) => ({
      total,
      fields: Object.fromEntries(JOB_AREAS.map((a, i) => [a.field, rest[i]])),
    }));
    p.catch(() => jobCountsCache.delete(country)); // try again next time the menu opens
    jobCountsCache.set(country, p);
  }
  return p;
}
const fmtCount = (n: number) => n.toLocaleString("en-GB");

/** Ghana | Nigeria choice (shared with the Jobs page) + live job counts, for both menus. */
function useJobsCountry() {
  const [country, setCountry] = useState<Country>("GH");
  const [counts, setCounts] = useState<Partial<Record<Country, JobCounts>>>({});
  useEffect(() => {
    try {
      if (window.localStorage.getItem(JOBS_COUNTRY_KEY) === "NG") setCountry("NG");
    } catch {
      /* private mode: Ghana */
    }
  }, []);
  useEffect(() => {
    let live = true;
    loadJobCounts(country)
      .then((c) => live && setCounts((old) => ({ ...old, [country]: c })))
      .catch(() => { /* numbers are a nice-to-have */ });
    return () => { live = false; };
  }, [country]);
  const pick = (c: Country) => {
    if (c === country) return;
    setCountry(c);
    try {
      window.localStorage.setItem(JOBS_COUNTRY_KEY, c);
    } catch {
      /* private mode: just not remembered */
    }
    // If the Jobs page is already open, it switches too (it reads the saved choice only on opening).
    window.dispatchEvent(new CustomEvent(COUNTRY_CHANGE_EVENT, { detail: c }));
  };
  return { country, pick, c: counts[country] };
}

function CountrySwitch({ country, pick }: { country: Country; pick: (c: Country) => void }) {
  return (
    <div role="group" aria-label="Jobs open to people in" className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
      {(["GH", "NG"] as Country[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => pick(k)}
          aria-pressed={country === k}
          className={cn(
            "flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg text-[13px] font-extrabold transition-colors",
            country === k
              ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
              : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
          )}
        >
          {k === "GH" ? (
            <GhanaFlag className="w-4 h-[11px] rounded-[1px]" />
          ) : (
            <span
              aria-hidden="true"
              className="inline-block w-4 h-[11px] rounded-[1px] ring-1 ring-slate-200"
              style={{ background: "linear-gradient(90deg,#008751 0 33%,#fff 33% 66%,#008751 66%)" }}
            />
          )}
          {COUNTRY_NAME[k]}
        </button>
      ))}
    </div>
  );
}

export function JobsMenu({ onPick }: { onPick?: () => void }) {
  const { country, pick, c } = useJobsCountry();
  return (
    <div className="w-[360px] rounded-2xl border border-border bg-card text-card-foreground p-3 shadow-xl">
      <CountrySwitch country={country} pick={pick} />
      <div aria-hidden="true" className="h-2 rounded my-2.5" style={{ background: KENTE_STRIP }} />
      {JOB_AREAS.map((a, i) => {
        const n = c?.fields[a.field];
        return (
          <Link
            key={a.field}
            to={`/careers?field=${a.field}`}
            onClick={onPick}
            className="flex items-center gap-2.5 h-9 px-2.5 mb-1.5 rounded-lg border-[1.5px] border-slate-200 dark:border-slate-700 hover:border-slate-300 hover:bg-muted/60 transition-colors"
            style={{
              borderLeft: `10px solid ${KENTE[i % 4]}`,
              backgroundImage: `linear-gradient(90deg, ${KENTE[i % 4]}14 0 30%, transparent 30%)`,
            }}
          >
            <a.icon className={cn("w-4 h-4 shrink-0", a.colour)} />
            <span className="flex-1 text-[13.5px] font-bold text-foreground">{CAREER_FIELDS[a.field]}</span>
            {n != null && <span className="text-xs font-extrabold text-muted-foreground">{fmtCount(n)}</span>}
          </Link>
        );
      })}
      <Link to="/careers" onClick={onPick} className={DARK_BUTTON}>
        {c ? `See all ${fmtCount(c.total)} jobs` : "See all jobs"} <ArrowRight className="w-4 h-4" />
      </Link>
      <div className="flex justify-center gap-1.5 mt-2.5">
        {JOB_HELP.map((h) => (
          <Link
            key={h.href}
            to={h.href}
            onClick={onPick}
            title={h.name}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11.5px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <h.icon className={cn("w-3 h-3", h.colour)} />
            {h.short}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** The desktop dropdown for one menu item (null for items without one). */
export function DesktopMenu({ navKey, onPick }: { navKey: NavKey; onPick: () => void }) {
  switch (navKey) {
    case "guides":
      return <GuidesMenu onPick={onPick} />;
    case "tools":
      return <ToolsMenu onPick={onPick} />;
    case "deals":
      return <DataDealsMenu onPick={onPick} />;
    case "jobs":
      return <JobsMenu onPick={onPick} />;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// PHONE MENU (owner, 12 Dec 2026, board PhoneMenu1 M1-M5): five big rows, each closed until tapped
// (Header.tsx draws the rows). One look for every section: plain link lines, then a "See all ..." line.
// No big black buttons. The computer dropdowns above are unchanged.

/** Each row's plain line and colours (icon tile, and the round arrow when the row is open). */
export const PHONE_ROWS: Record<NavKey, { line: string; tile: string; open: string }> = {
  guides: {
    line: "Plain-words help with money, work, AI and phones",
    tile: "bg-amber-600/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    open: "bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950",
  },
  safety: {
    line: "Scam alerts and how to stay safe",
    tile: "bg-rose-600/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
    open: "bg-rose-600 text-white dark:bg-rose-500",
  },
  tools: {
    line: `${allTools.length} free tools, no sign-up`,
    tile: "bg-amber-600/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    open: "bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950",
  },
  deals: {
    line: "Compare MTN, Telecel and AT bundles",
    tile: "bg-green-600/10 text-green-600 dark:bg-green-500/15 dark:text-green-400",
    open: "bg-green-600 text-white dark:bg-green-500 dark:text-slate-950",
  },
  jobs: {
    line: "Jobs open to people in Ghana and Nigeria",
    tile: "bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    open: "bg-blue-600 text-white dark:bg-blue-500",
  },
};

const PHONE_LINK = "flex items-center gap-3 min-h-[46px] px-1 text-[15.5px] font-semibold text-foreground hover:text-primary transition-colors";

function PhoneSeeAll({ to, onPick, children }: { to: string; onPick: () => void; children: ReactNode }) {
  return (
    <Link
      to={to}
      onClick={onPick}
      className="flex items-center gap-2 min-h-[46px] px-1 mt-0.5 border-t border-border text-[15px] font-extrabold text-blue-600 dark:text-amber-400"
    >
      {children} <ArrowRight className="w-4 h-4" />
    </Link>
  );
}

function PhoneTools({ onPick }: { onPick: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const query = q.trim();
  const results = query ? searchTools(query).slice(0, 6) : [];
  const list = query ? results.map((t) => ({ id: t.id, href: t.href, icon: t.icon, name: t.title, colour: "text-amber-600" })) : QUICK_PICK_TOOLS;
  return (
    <>
      <form
        role="search"
        className="pt-1 pb-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onPick();
          navigate(results[0] ? results[0].href : "/tools");
        }}
      >
        <label className="flex items-center gap-2.5 h-[46px] px-3.5 rounded-xl border-[1.5px] border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-muted-foreground focus-within:border-amber-500">
          <Search className="w-[18px] h-[18px] shrink-0" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search tools"
            placeholder={`Search ${allTools.length} free tools…`}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-base font-medium text-foreground placeholder:text-muted-foreground"
          />
        </label>
      </form>
      {query && results.length === 0 ? (
        <p className="px-1 py-3 text-sm text-muted-foreground">No tool with that name. Try another word.</p>
      ) : (
        list.map((t) => (
          <Link key={t.id} to={t.href} onClick={onPick} className={PHONE_LINK}>
            <t.icon className={cn("w-[18px] h-[18px] shrink-0", t.colour)} />
            <span className="truncate">{t.name}</span>
          </Link>
        ))
      )}
      <PhoneSeeAll to="/tools" onPick={onPick}>See all {allTools.length} free tools</PhoneSeeAll>
    </>
  );
}

function PhoneJobs({ onPick }: { onPick: () => void }) {
  const { country, pick, c } = useJobsCountry();
  return (
    <>
      <div className="pt-1 pb-1.5">
        <CountrySwitch country={country} pick={pick} />
      </div>
      {JOB_AREAS.map((a) => {
        const n = c?.fields[a.field];
        return (
          <Link key={a.field} to={`/careers?field=${a.field}`} onClick={onPick} className={PHONE_LINK}>
            <a.icon className={cn("w-[18px] h-[18px] shrink-0", a.colour)} />
            <span className="flex-1">{CAREER_FIELDS[a.field]}</span>
            {n != null && <span className="text-[13.5px] font-extrabold text-muted-foreground">{fmtCount(n)}</span>}
          </Link>
        );
      })}
      <div className="flex flex-wrap gap-2 px-1 pt-1.5 pb-2">
        {JOB_HELP.map((h) => (
          <Link
            key={h.href}
            to={h.href}
            onClick={onPick}
            title={h.name}
            className="flex items-center gap-1.5 h-9 px-3 rounded-full bg-slate-100 dark:bg-slate-800 text-[13.5px] font-bold text-foreground"
          >
            <h.icon className={cn("w-[15px] h-[15px]", h.colour)} />
            {h.short}
          </Link>
        ))}
      </div>
      <PhoneSeeAll to="/careers" onPick={onPick}>{c ? `See all ${fmtCount(c.total)} jobs` : "See all jobs"}</PhoneSeeAll>
    </>
  );
}

/** The links that open under one row of the phone menu. */
export function PhonePanel({ navKey, onPick }: { navKey: NavKey; onPick: () => void }) {
  switch (navKey) {
    case "guides":
      return (
        <>
          {GUIDE_ROWS.map((g) => (
            <Link key={g.href} to={g.href} onClick={onPick} className={PHONE_LINK}>
              <g.icon className={cn("w-[18px] h-[18px] shrink-0", g.tint.split(" ").find((t) => t.startsWith("text-")))} />
              {g.name}
            </Link>
          ))}
          <PhoneSeeAll to="/blog" onPick={onPick}>See all guides</PhoneSeeAll>
        </>
      );
    case "safety":
      return (
        <>
          <Link to="/tools/ghana-scam-checker" onClick={onPick} className={PHONE_LINK}>
            <Search className="w-[18px] h-[18px] shrink-0 text-rose-600" />
            Is it a scam?
          </Link>
          <Link to="/scam-alerts" onClick={onPick} className={PHONE_LINK}>
            <Bell className="w-[18px] h-[18px] shrink-0 text-rose-600" />
            Latest scam alerts
          </Link>
          <PhoneSeeAll to="/security" onPick={onPick}>See all Online Safety</PhoneSeeAll>
        </>
      );
    case "tools":
      return <PhoneTools onPick={onPick} />;
    case "deals":
      return (
        <>
          {SIM_CARDS.map((sc) => (
            <Link key={sc.href} to={sc.href} onClick={onPick} className={PHONE_LINK}>
              <span aria-hidden="true" className="w-5 h-[26px] shrink-0 rounded" style={{ background: sc.bg, clipPath: SIM_SHAPE }} />
              {sc.name} data bundles
            </Link>
          ))}
          <Link to="/broadband/ghana/mtn-fibre" onClick={onPick} className={PHONE_LINK}>
            <Wifi className="w-[18px] h-[18px] shrink-0 text-amber-600" />
            MTN Fibre Broadband
          </Link>
          <PhoneSeeAll to="/data-bundles/ghana" onPick={onPick}>Compare all networks</PhoneSeeAll>
        </>
      );
    case "jobs":
      return <PhoneJobs onPick={onPick} />;
    default:
      return null;
  }
}
