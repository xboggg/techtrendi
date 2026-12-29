// Homepage tools section (owner, 9 Dec 2026): LIGHT mode = X15 "Colour dial", DARK mode = X04 "Studio mixer".
// Six kinds of people (salary, self-employed, business, job seeker, creator, everyday life). A visitor can turn on
// more than one ("You can be more than one thing"), and the tools of every choice that is on are shown together:
//   - light: each slice of the colour dial is an on/off switch (bright = on, faded = off);
//   - dark: each slider of the mixing desk is an on/off switch (pushed up = on).
// Both looks are in the page and the site's own light/dark switch picks one (dark: classes), so nothing flashes.
// They share one set of choices and one tool list.
//
// Every tool is REAL (src/data/tools.ts: name and link come from there). Badges only where true:
// Ghana only = Ghana Tax, ECG, MoMo · 6 countries = Paycheck Calculator (its own description) ·
// African countries = Business Registration Guide (its own description) · no badge where it depends.
// The choices are remembered on this device only (localStorage), so a returning visitor sees their tools.
// Previous versions: X13 switches in DOCS/home-preview-saved/2026-12-09-x15-x04/before/,
// B02 tax tabs in DOCS/home-preview-saved/2026-12-06-x13-switches/before/.
import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, ArrowRightLeft, BarChart3, Brain, Briefcase, Building, Calculator, ChevronDown, ChevronRight, CircleDollarSign,
  Clock, DollarSign, FileText, Globe2, HandCoins, Hash, Home, Laptop, ListChecks, Mail, MessageSquare, PenLine, Receipt,
  Search, Smartphone, Store, Timer, TrendingUp, Video, Wallet, Youtube, Zap, type LucideIcon,
} from "lucide-react";
import { allTools, getToolById } from "@/data/tools";
import { cn } from "@/lib/utils";

export type Badge = "gh" | "six" | "africa" | "any" | null;
export type ToolPick = { id: string; icon: LucideIcon; colour: string; badge: Badge };

export const TOOLS: Record<string, ToolPick> = {
  tax: { id: "ghana-tax-calculator", icon: Calculator, colour: "#16a34a", badge: "gh" },
  pay: { id: "paycheck-calculator", icon: Wallet, colour: "#0891b2", badge: "six" },
  salcmp: { id: "salary-comparison", icon: TrendingUp, colour: "#7c3aed", badge: null },
  rate: { id: "freelance-rate-calculator", icon: DollarSign, colour: "#0d9488", badge: "any" },
  inv: { id: "invoice-generator", icon: Receipt, colour: "#2563eb", badge: "any" },
  varb: { id: "variable-income-budget", icon: BarChart3, colour: "#d97706", badge: "any" },
  price: { id: "pricing-calculator", icon: CircleDollarSign, colour: "#db2777", badge: "any" },
  contract: { id: "contract-generator", icon: PenLine, colour: "#475569", badge: null },
  reg: { id: "business-registration", icon: Building, colour: "#0f766e", badge: "africa" },
  track: { id: "job-tracker", icon: ListChecks, colour: "#0d9488", badge: "any" },
  cv: { id: "resume-builder", icon: FileText, colour: "#16a34a", badge: "any" },
  cover: { id: "cover-letter-generator", icon: Mail, colour: "#7c3aed", badge: "any" },
  caption: { id: "social-caption-generator", icon: MessageSquare, colour: "#e11d48", badge: "any" },
  hash: { id: "hashtag-analyzer", icon: Hash, colour: "#7c3aed", badge: "any" },
  yt: { id: "youtube-title-optimizer", icon: Youtube, colour: "#dc2626", badge: "any" },
  // No tag ON PURPOSE (checked 10 Dec 2026): it assumes every platform pays you, but some creator pay
  // programmes (TikTok's, for one) are not open in Ghana, so "Works anywhere" would not be true.
  monet: { id: "creator-monetization", icon: HandCoins, colour: "#d97706", badge: null },
  ecg: { id: "ecg-bill-estimator", icon: Zap, colour: "#d97706", badge: "gh" },
  phones: { id: "phone-comparison", icon: Smartphone, colour: "#2563eb", badge: null },
  momo: { id: "momo-fee-calculator", icon: Wallet, colour: "#a16207", badge: "gh" },
  fx: { id: "currency-converter", icon: ArrowRightLeft, colour: "#0891b2", badge: "any" },
  trivia: { id: "tech-trivia-generator", icon: Brain, colour: "#6366f1", badge: "any" },
  sit: { id: "sitting-time-calculator", icon: Timer, colour: "#e11d48", badge: "any" },
  life: { id: "life-progress-bar", icon: Clock, colour: "#9333ea", badge: "any" },
};

type Persona = { id: string; label: string; short: string; icon: LucideIcon; colour: string; tools: string[] };
// Persona colours are one shade deeper than Tailwind's 600 for green, teal and amber (10 Dec 2026), so the
// coloured names and the white words on the switches are easy to read (WCAG AA contrast, Lighthouse).

export const PERSONAS: Persona[] = [
  { id: "salary", label: "I earn a salary", short: "Salary", icon: Briefcase, colour: "#15803d", tools: ["tax", "pay", "salcmp"] },
  { id: "self", label: "I work for myself", short: "Self-employed", icon: Laptop, colour: "#0f766e", tools: ["rate", "inv", "varb"] },
  { id: "biz", label: "I run a business", short: "Business", icon: Store, colour: "#db2777", tools: ["price", "contract", "reg"] },
  { id: "job", label: "I'm looking for a job", short: "Job seeker", icon: Search, colour: "#2563eb", tools: ["track", "cv", "cover"] },
  { id: "creator", label: "I create content", short: "Creator", icon: Video, colour: "#e11d48", tools: ["caption", "hash", "yt", "monet"] },
  // Owner, 9 Dec 2026: Everyday life = exactly these four (ECG, Phones and MoMo taken out of this section).
  { id: "life", label: "Everyday life", short: "Everyday", icon: Home, colour: "#b45309", tools: ["trivia", "sit", "fx", "life"] },
];

// "_v2" (9 Dec 2026): choices saved before the new start switches are ignored, so everyone sees the new start.
export const STORAGE_KEY = "tt_home_who_v2";
// Owner, 9 Dec 2026: three switches start on (job seeker, creator, everyday life) so the section never looks
// empty; it also shows at a glance that more than one can be on. A returning visitor's own choices still win.
export const START_ON = ["job", "creator", "life"];
const PHONE_LIMIT = 6; // phones show 6 tools, then a "Show more" button

function BadgeChip({ kind }: { kind: Badge }) {
  if (!kind) return null;
  if (kind === "gh") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-100 px-2 py-0.5 text-[11px] font-bold text-yellow-900 whitespace-nowrap dark:bg-yellow-500/15 dark:text-yellow-200">
        <span aria-hidden="true" className="inline-block h-2.5 w-3.5 rounded-[1px]" style={{ background: "linear-gradient(#ce1126 0 33%,#fcd116 33% 66%,#006b3f 66%)" }} />
        Ghana only
      </span>
    );
  }
  const text = kind === "six" ? "6 countries" : kind === "africa" ? "African countries" : "Works anywhere";
  const tone =
    kind === "six"
      ? "bg-cyan-100 text-cyan-900 dark:bg-cyan-500/15 dark:text-cyan-200"
      : kind === "africa"
        ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200"
        : "bg-muted text-foreground/70";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap", tone)}>
      <Globe2 className="h-3 w-3" aria-hidden="true" />
      {text}
    </span>
  );
}

function ToolRow({ pick, hiddenOnPhone }: { pick: ToolPick; hiddenOnPhone: boolean }) {
  const tool = getToolById(pick.id);
  if (!tool) return null;
  return (
    <Link
      to={tool.href}
      className={cn(
        "group items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 md:px-3.5 md:py-3 hover:border-primary/40 hover:shadow-sm transition-all",
        "dark:bg-[#111827] dark:border-[#1e293b] dark:hover:border-amber-400/50",
        hiddenOnPhone ? "hidden sm:flex" : "flex"
      )}
    >
      <span
        aria-hidden="true"
        className="w-9 h-9 md:w-[38px] md:h-[38px] rounded-[10px] flex items-center justify-center shrink-0"
        style={{ background: pick.colour + "1f", color: pick.colour }}
      >
        <pick.icon className="w-[18px] h-[18px]" />
      </span>
      <span className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-sm md:text-[14.5px] font-extrabold leading-tight text-foreground group-hover:text-primary dark:group-hover:text-amber-300 transition-colors">
          {tool.title}
        </span>
        <BadgeChip kind={pick.badge} />
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
    </Link>
  );
}

const pressKey = (onToggle: () => void) => (e: KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    onToggle();
  }
};

// ---------- LIGHT: X15 colour dial ----------
// Fixed numbers only (toFixed), so the prerendered page and the browser draw the same dial.
const C = 100; // centre of the 200 x 200 drawing
const R_OUT = 98;
const R_IN = 50; // the white middle covers 25% on each side (inset-[25%])
const f = (n: number) => n.toFixed(2);
const pt = (r: number, deg: number) => {
  const t = (deg * Math.PI) / 180;
  return [C + r * Math.sin(t), C - r * Math.cos(t)];
};
function wedge(a0: number, a1: number) {
  const [x0, y0] = pt(R_OUT, a0);
  const [x1, y1] = pt(R_OUT, a1);
  const [x2, y2] = pt(R_IN, a1);
  const [x3, y3] = pt(R_IN, a0);
  return `M${f(x0)} ${f(y0)}A${R_OUT} ${R_OUT} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${R_IN} ${R_IN} 0 0 0 ${f(x3)} ${f(y3)}Z`;
}

function Dial({ on, toggle, chosen }: { on: string[]; toggle: (id: string) => void; chosen: Persona[] }) {
  return (
    <div className="relative mx-auto w-[230px] sm:w-[300px] lg:w-[360px] aspect-square">
      <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible drop-shadow-[0_14px_30px_rgba(15,23,42,0.2)]">
        {PERSONAS.map((p, i) => {
          const isOn = on.includes(p.id);
          const [ix, iy] = pt(74, i * 60 + 30);
          return (
            <g
              key={p.id}
              role="switch"
              aria-checked={isOn}
              aria-label={p.label}
              tabIndex={0}
              onClick={() => toggle(p.id)}
              onKeyDown={pressKey(() => toggle(p.id))}
              className="cursor-pointer outline-none [&:hover>path]:opacity-90 [&:focus-visible>path]:stroke-slate-900 [&:focus-visible>path]:[stroke-width:2.5]"
            >
              <title>{p.label}</title>
              <path d={wedge(i * 60 + 1, (i + 1) * 60 - 1)} fill={isOn ? p.colour : p.colour + "55"} stroke="#fff" strokeWidth="0.5" className="transition-[fill] duration-200" />
              <p.icon x={f(ix - 7)} y={f(iy - 13)} width={14} height={14} strokeWidth={2.2} color={isOn ? "#ffffff" : "#0f172aaa"} aria-hidden="true" />
              {/* Long names ("Self-employed") go on two lines so they stay inside their slice. */}
              <text x={f(ix)} y={f(iy + 10)} textAnchor="middle" fontSize="7.4" fontWeight="800" fill={isOn ? "#ffffff" : "#0f172acc"} className="hidden sm:inline pointer-events-none select-none">
                {p.short.includes("-")
                  ? p.short.split("-").map((part, j, all) => (
                      <tspan key={j} x={f(ix)} dy={j === 0 ? 0 : 8.4}>
                        {part + (j < all.length - 1 ? "-" : "")}
                      </tspan>
                    ))
                  : p.short}
              </text>
            </g>
          );
        })}
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-[25%] rounded-full bg-white shadow-[inset_0_2px_8px_rgba(0,0,0,0.12)] flex flex-col items-center justify-center text-center px-2">
        <span className="text-[10px] lg:text-[11px] font-black tracking-[0.12em] text-slate-500">YOU ARE</span>
        {chosen.length === 0 ? (
          <span className="text-xs lg:text-sm font-extrabold text-slate-400 leading-tight">Tap a colour</span>
        ) : chosen.length <= 3 ? (
          chosen.map((p) => (
            <span key={p.id} className="text-[13px] sm:text-sm lg:text-[17px] font-black leading-[1.15]" style={{ color: p.colour }}>
              {p.short}
            </span>
          ))
        ) : (
          <span className="text-sm lg:text-[17px] font-black leading-tight text-primary">{chosen.length} things</span>
        )}
      </div>
    </div>
  );
}

// ---------- DARK: X04 studio mixer ----------
function Fader({ persona, on, onToggle }: { persona: Persona; on: boolean; onToggle: () => void }) {
  const c = persona.colour;
  const top = on ? "10%" : "62%";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={persona.label}
      onClick={onToggle}
      className="group flex-1 min-w-0 flex flex-col items-center gap-2 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <span aria-hidden="true" className="relative block w-full h-[130px] sm:h-[190px] lg:h-[250px]">
        <span className="absolute left-1/2 inset-y-0 w-1.5 -ml-[3px] rounded bg-[#1e293b]" />
        {on && <span className="absolute left-1/2 bottom-0 w-1.5 -ml-[3px] rounded" style={{ top, background: c, boxShadow: `0 0 12px ${c}` }} />}
        {[0, 20, 40, 60, 80, 100].map((t) => (
          <span key={t} className="absolute left-[calc(50%+10px)] w-2 h-px bg-[#334155]" style={{ top: `${t}%` }} />
        ))}
        <span
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30px] lg:w-[40px] h-[18px] lg:h-[26px] rounded-[5px] border border-[#64748b] shadow-[0_4px_8px_rgba(0,0,0,0.5)] transition-[top] duration-300 group-hover:brightness-125"
          style={{ top, background: on ? `linear-gradient(${c},#0f172a)` : "linear-gradient(#475569,#1e293b)" }}
        >
          <span className="block mx-1 mt-[7px] lg:mt-[11px] h-0.5" style={{ background: on ? "#ffffff" : "#94a3b8" }} />
        </span>
      </span>
      <persona.icon className="w-4 h-4 lg:w-[18px] lg:h-[18px]" style={{ color: c, filter: "brightness(1.4)" }} aria-hidden="true" />
      <span className="text-[10px] lg:text-[11px] font-extrabold leading-tight text-center" style={{ color: on ? "#ffffff" : "#94a3b8" }}>
        {persona.short}
      </span>
    </button>
  );
}

export function TryToolSection() {
  const [on, setOn] = useState<string[]>(START_ON);
  const [showAll, setShowAll] = useState(false);

  // Bring back the visitor's own choices (after the first paint, so the prerendered page and the browser agree).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(saved)) {
        const valid = saved.filter((id): id is string => typeof id === "string" && PERSONAS.some((p) => p.id === id));
        // An "all off" memory brings back the start switches, so the section never opens empty (owner, 9 Dec 2026).
        if (valid.length > 0) setOn(valid);
      }
    } catch {
      /* private mode or bad value: keep the start choice */
    }
  }, []);

  const toggle = (id: string) => {
    setOn((current) => {
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* not saved; the switches still work */
      }
      return next;
    });
  };

  const chosen = PERSONAS.filter((p) => on.includes(p.id));
  const keys = [...new Set(chosen.flatMap((p) => p.tools))];
  const extra = Math.max(0, keys.length - PHONE_LIMIT);

  return (
    <section
      id="free-tools"
      aria-label="Free tools"
      className="py-12 md:py-16 bg-muted/40 border-y border-border dark:bg-background"
    >
      <div className="container">
        {/* Phone: heading, dial or mixer, tools. Laptop: dial/mixer on the left, tools on the right. */}
        <div className="flex flex-col gap-6 lg:grid lg:gap-x-10 lg:gap-y-4 lg:grid-cols-[400px_minmax(0,1fr)] lg:dark:grid-cols-[430px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
          {/* LIGHT heading (X15 puts it on the right, above the tools) */}
          <div className="dark:hidden lg:col-start-2 lg:row-start-1">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 dark:text-primary">Free tools · Turn the dial</span>
            <h2 className="text-2xl md:text-3xl font-black tracking-tight mt-1">Turn the dial to you</h2>
            <p className="text-sm text-muted-foreground mt-1">Tap every colour that fits you. You can be more than one thing.</p>
          </div>

          {/* LEFT: light = colour dial · dark = mixer */}
          <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:self-center lg:dark:self-start">
            <div className="dark:hidden">
              <Dial on={on} toggle={toggle} chosen={chosen} />
              {/* Phones: names under the dial (the slices only have room for pictures there) */}
              <div className="sm:hidden mt-5 grid grid-cols-3 gap-1.5">
                {PERSONAS.map((p) => {
                  const isOn = on.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={p.label}
                      onClick={() => toggle(p.id)}
                      className={cn(
                        "flex items-center gap-1.5 min-h-9 py-1 px-2 rounded-lg text-left text-[11.5px] leading-tight font-extrabold transition-colors",
                        isOn ? "text-white" : "bg-card text-slate-700 border border-border"
                      )}
                      style={isOn ? { background: p.colour } : undefined}
                    >
                      <span aria-hidden="true" className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: isOn ? "#ffffff" : p.colour }} />
                      <span className="min-w-0">{p.short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden dark:block">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">Free tools · Mixer</span>
              <h2 className="text-2xl md:text-3xl font-black tracking-tight mt-1 text-white">Turn up who you are</h2>
              <p className="text-sm text-slate-400 mt-1">Push up every slider that fits you. You can be more than one thing.</p>
              <div className="mt-4 flex justify-between gap-1 rounded-2xl bg-[#111827] border border-[#1e293b] px-2 py-3 lg:px-3.5 lg:py-[18px]">
                {PERSONAS.map((p) => (
                  <Fader key={p.id} persona={p} on={on.includes(p.id)} onToggle={() => toggle(p.id)} />
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: the tools of every choice that is on */}
          <div className="lg:col-start-2 flex flex-col gap-3 min-w-0" aria-live="polite">
            <p className="dark:hidden flex flex-wrap items-center gap-2 text-sm font-extrabold text-foreground">
              Your tools
              {chosen.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-bold">
                  {chosen.map((p) => p.short).join(" + ")}
                </span>
              )}
            </p>
            <p className="hidden dark:flex items-center gap-2 text-[12px] md:text-[13px] font-black tracking-[0.08em] uppercase text-[#60a5fa] lg:pt-12">
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-blue-600 shadow-[0_0_8px_#2563eb] shrink-0" />
              {chosen.length > 0 ? "Now playing: " + chosen.map((p) => p.short).join(" + ") : "Nothing playing yet"}
            </p>

            {keys.length > 0 ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {keys.map((k, i) => (
                    <ToolRow key={k} pick={TOOLS[k]} hiddenOnPhone={!showAll && i >= PHONE_LIMIT} />
                  ))}
                </div>
                {extra > 0 && !showAll && (
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="sm:hidden inline-flex items-center justify-center gap-1.5 h-11 rounded-xl border border-border bg-card text-sm font-bold text-foreground dark:bg-[#111827] dark:border-[#1e293b]"
                  >
                    Show {extra} more {extra === 1 ? "tool" : "tools"}
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground dark:bg-[#111827] dark:border-[#1e293b]">
                <span className="dark:hidden">Tap a colour on the dial to see your tools.</span>
                <span className="hidden dark:inline">Push a slider up to see your tools.</span>
              </p>
            )}

            <Link
              to="/tools"
              className="mt-1 self-center sm:self-start inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 dark:text-amber-400 hover:underline"
            >
              See all {allTools.length} free tools <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
