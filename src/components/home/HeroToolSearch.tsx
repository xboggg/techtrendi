import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, FileText, Wrench, ArrowRight, Loader2 } from "lucide-react";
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

const typeIcon = { tool: Wrench, guide: FileText } as const;
const typeLabel = { tool: "Tool", guide: "Guide" } as const;

// allTools already holds the data prices page ("ghana-data-bundles", first in the list) once launched.
const SEARCHABLE_TOOLS = allTools;
const DATA_PRICES = allTools.find((t) => t.id === "ghana-data-bundles");

const QUICK_LINKS: { label: string; url: string }[] = [
  ...(DATA_PRICES ? [{ label: "Data prices", url: DATA_PRICES.href }] : []),
  { label: "Scam check", url: "/tools/ghana-scam-checker" },
  { label: "Tax calculator", url: "/tools/ghana-tax-calculator" },
  { label: "ECG bill", url: "/tools/ecg-bill-estimator" },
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

export function HeroToolSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  // Guide matches carry the search they answer: after the text changes, the old guides are never
  // shown or opened by Enter while the new search is still on its way (Codex, PR #95).
  const [guideResult, setGuideResult] = useState<{ q: string; hits: Hit[] }>({ q: "", hits: [] });
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const q = query.trim();
  const toolHits = useMemo(() => (q.length >= 2 ? findTools(q).slice(0, 4) : []), [q]);
  const guideHits = guideResult.q === q ? guideResult.hits : NO_HITS;
  const hits = useMemo(() => [...toolHits, ...guideHits].slice(0, 8), [toolHits, guideHits]);

  // Close the dropdown when clicking outside.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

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
      <div className="relative">
      <div
        className={cn(
          "flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl border backdrop-blur-md transition-all",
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
          className="flex-1 min-w-0 bg-transparent text-white placeholder-white/55 focus:outline-none text-sm sm:text-base md:text-lg [&::-webkit-search-cancel-button]:hidden"
        />
        {loading && <Loader2 className="w-4 h-4 text-white/60 animate-spin shrink-0" />}
      </div>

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
      {/* Phones: each chip's tap area reaches 44px (invisible ::before, 8px above and below) while the
          chip looks the same; the 16px row gap keeps neighbouring tap areas from overlapping (audit, 10 Dec 2026). */}
      <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-4 sm:gap-2">
        <span className="text-[11px] sm:text-xs text-white/55 mr-0.5 sm:mr-1">Quick links:</span>
        {QUICK_LINKS.map((t) => (
          <Link
            key={t.url}
            to={t.url}
            className="relative max-sm:before:absolute max-sm:before:inset-x-0 max-sm:before:-inset-y-2 max-sm:before:content-[''] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/90 transition-colors backdrop-blur-sm"
          >
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default HeroToolSearch;
