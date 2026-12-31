import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, FileText, Wrench, ArrowRight, Loader2, BarChart3, Calculator, Zap, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { allTools } from "@/data/tools";
import { cn } from "@/lib/utils";

// Hero search for the NEW homepage (owner's go, 5 Dec 2026). Used only by /home-preview for now;
// the live homepage still uses HeroSearch.tsx, untouched.
// What changed from HeroSearch:
//   - searches ALL tools from src/data/tools.ts (was 8 hard-coded) plus the data prices page;
//   - guides come from the `articles` table; NEWS IS NOT SEARCHED (news is being shelved);
//   - Enter opens the highlighted result; with no result it only shows the "no matches" hint
//     (it used to open /blog?q=..., but the Blog page ignores ?q, so the search was lost);
//   - chips are "Quick links" (not "Popular" — we have no usage numbers to back that up),
//     with Data prices first.

interface Hit {
  title: string;
  url: string;
  type: "tool" | "guide";
}

export const typeIcon = { tool: Wrench, guide: FileText } as const;
export const typeLabel = { tool: "Tool", guide: "Guide" } as const;

// allTools already holds the data prices page ("ghana-data-bundles", first in the list) once launched.
const SEARCHABLE_TOOLS = allTools;
const DATA_PRICES = allTools.find((t) => t.id === "ghana-data-bundles");

// "Is it a scam?" (was Scam check; owner, 12 Dec 2026): it's the scam CHECKER tool, and the old name
// and red shield looked like the "Latest scam alerts" next to it. The icons show on phones only.
const QUICK_LINKS: { label: string; url: string; icon: LucideIcon; color: string }[] = [
  ...(DATA_PRICES ? [{ label: "Data prices", url: DATA_PRICES.href, icon: BarChart3, color: "text-yellow-400" }] : []),
  { label: "Is it a scam?", url: "/tools/ghana-scam-checker", icon: Search, color: "text-rose-400" },
  { label: "Tax calculator", url: "/tools/ghana-tax-calculator", icon: Calculator, color: "text-emerald-400" },
  { label: "ECG estimator", url: "/tools/ecg-bill-estimator", icon: Zap, color: "text-blue-400" },
];

/** Tools whose words contain every typed word; title matches first. */
function findTools(q: string): Hit[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const scored: { hit: Hit; score: number }[] = [];
  for (const t of SEARCHABLE_TOOLS) {
    const title = t.title.toLowerCase();
    const text = `${title} ${t.description} ${t.category} ${t.keywords.join(" ")}`.toLowerCase();
    if (!terms.every((term) => text.includes(term))) continue;
    const score = terms.every((term) => title.includes(term)) ? 0 : 1;
    scored.push({ hit: { title: t.title, url: t.href, type: "tool" }, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.hit);
}

const NO_HITS: Hit[] = [];

/** Matches for what is typed: tools at once, guides from the database a moment later. */
export function useHeroSearch(query: string) {
  // Guide matches carry the search they answer: after the text changes, the old guides are never
  // shown or opened by Enter while the new search is still on its way (Codex, PR #95).
  const [guideResult, setGuideResult] = useState<{ q: string; hits: Hit[] }>({ q: "", hits: [] });
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);

  const q = query.trim();
  const toolHits = useMemo(() => (q.length >= 2 ? findTools(q).slice(0, 4) : []), [q]);
  const guideHits = guideResult.q === q ? guideResult.hits : NO_HITS;
  const hits = useMemo(() => [...toolHits, ...guideHits].slice(0, 8), [toolHits, guideHits]);

  // Guides from the database (debounced). Tools above are instant.
  useEffect(() => {
    setActive(0);
    if (q.length < 2) {
      setGuideResult({ q: "", hits: [] });
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase
          .from("articles")
          .select("title, slug")
          .eq("is_published", true)
          .ilike("title", `%${q}%`)
          .limit(4);
        if (!cancelled) {
          setGuideResult({ q, hits: (data || []).map((r) => ({ title: r.title, url: `/blog/${r.slug}`, type: "guide" as const })) });
        }
      } catch {
        if (!cancelled) setGuideResult({ q, hits: [] }); // tools still show
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  return { q, hits, loading, active, setActive };
}

export function HeroToolSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const { q, hits, loading, active, setActive } = useHeroSearch(query);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Close the dropdown when clicking outside.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const go = useCallback((url: string) => {
    setOpen(false);
    setQuery("");
    navigate(url);
  }, [navigate]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, hits.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") {
      if (hits[active]) go(hits[active].url);
      else setOpen(true); // shows the "no matches" hint
    }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={boxRef} className="w-full max-w-xl">
      {/* Search box + its results (results open right under the box, over the quick links) */}
      <div id="hero-search" className="relative">
      {/* A label, so a tap anywhere in the box starts typing (before, only the 20px line in the middle did).
          Phones: 44px tall and 16px text, the size below which iPhones zoom the page in (25 Dec 2026). */}
      <label
        className={cn(
          "flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 min-h-11 sm:py-3.5 cursor-text rounded-xl sm:rounded-2xl border backdrop-blur-md transition-all",
          "bg-white/10 border-white/25 shadow-lg",
          open && hits.length > 0 ? "rounded-b-none border-b-transparent" : ""
        )}
      >
        <Search className="w-4 h-4 sm:w-5 sm:h-5 text-white/70 shrink-0" />
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={`Search ${allTools.length} free tools and guides…`}
          aria-label="Search TechTrendi tools and guides"
          className="flex-1 min-w-0 bg-transparent text-white placeholder-white/55 focus:outline-none text-base md:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
        {loading && <Loader2 className="w-4 h-4 text-white/60 animate-spin shrink-0" />}
      </label>

      {/* Results */}
      {open && hits.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-30 bg-background border border-white/25 border-t-0 rounded-b-2xl shadow-2xl overflow-hidden">
          {hits.map((h, i) => {
            const Icon = typeIcon[h.type];
            return (
              <button
                key={h.url}
                onClick={() => go(h.url)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
                  i === active ? "bg-primary/10" : "hover:bg-muted"
                )}
              >
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-muted-foreground" />
                </div>
                <span className="flex-1 min-w-0 truncate font-medium text-foreground">{h.title}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                  {typeLabel[h.type]}
                </span>
                <ArrowRight className="w-4 h-4 text-muted-foreground/50 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* No matches */}
      {open && q.length >= 2 && !loading && hits.length === 0 && (
        <div className="absolute left-0 right-0 top-full z-30 bg-background border border-white/25 border-t-0 rounded-b-2xl shadow-2xl px-4 py-4 text-sm text-muted-foreground">
          No matches for “{q}”. Try a word like data, scam, tax or ECG.
        </div>
      )}
      </div>

      {/* Quick links */}
      {/* Phones (owner's pick "R01", 12 Dec 2026): a neat 2 x 2 grid of 44px-tall buttons, each with its icon.
          768px and up: the same small round chips as before, after "Quick links:". */}
      <div className="mt-2.5 md:mt-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
        <span className="hidden md:inline text-xs text-white/55 mr-1">Quick links:</span>
        {QUICK_LINKS.map((t) => (
          <Link
            key={t.url}
            to={t.url}
            className="flex items-center gap-2 h-11 px-3 rounded-xl text-sm font-bold text-white md:h-auto md:font-normal md:px-3 md:py-1.5 md:rounded-full md:text-white/90 bg-white/10 hover:bg-white/20 border border-white/20 transition-colors backdrop-blur-sm"
          >
            <t.icon className={cn("w-4 h-4 shrink-0 md:hidden", t.color)} aria-hidden="true" />
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default HeroToolSearch;
