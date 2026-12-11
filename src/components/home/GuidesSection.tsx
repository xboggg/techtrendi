// Homepage "Guides" section, right after the hero (owner, 6 Dec 2026): EXACTLY the live
// "Fresh from Ghana & Africa" layout from src/pages/Index.tsx (1 big picture, 2 medium, 6 headlines in
// two columns), filled with guides instead of news, and The Rundown box beside it, unchanged (RundownLive).
// Replaces the two old guide blocks and "What Matters This Week".
//
// One deliberate difference from the news version: guides show their reading time, not "x hours ago".
// Guides are not published every hour, so "3 weeks ago" would make the homepage look stale.
//
// Tech first: the big picture is the newest guide that is NOT a money/how-to post, and the two medium
// ones hold at most one money/how-to post, so the top of the page reads as "tech", not "finance".
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RundownEdition } from "@/components/home/RundownLive";
import { RundownTabs } from "@/components/home/RundownTabs";

export interface GuideCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  cover_image: string | null;
  read_time_minutes: number | string | null;
}

// Badge colours per real guide category. Small white words need a deep enough colour to read (WCAG AA):
// green, amber, teal, cyan and emerald use the 700 shade (10 Dec 2026).
const CATEGORY_COLOURS: Record<string, string> = {
  Security: "bg-red-600",
  Phones: "bg-blue-600",
  "Smart Income": "bg-green-700",
  "How-To": "bg-amber-700",
  Productivity: "bg-violet-600",
  "Health Tech": "bg-teal-700",
  "AI Tech": "bg-purple-600",
  "Remote Work": "bg-cyan-700",
  "Career in Tech": "bg-indigo-600",
  Accessories: "bg-slate-600",
  Gaming: "bg-pink-600",
  "Green Tech": "bg-emerald-700",
};

// Categories that make the homepage look like a money site when they lead.
const MONEY_OR_HOWTO = new Set(["Smart Income", "How-To"]);

function orderGuides<T extends GuideCard>(list: T[]): T[] {
  if (list.length === 0) return [];
  const leadIdx = list.findIndex((g) => !MONEY_OR_HOWTO.has(g.category));
  const lead = list[leadIdx < 0 ? 0 : leadIdx];
  const rest = list.filter((g) => g !== lead);
  // The two medium pictures: at most one money/how-to guide.
  const medium: T[] = [];
  let moneyTaken = false;
  for (const g of rest) {
    if (medium.length === 2) break;
    if (MONEY_OR_HOWTO.has(g.category)) {
      if (moneyTaken) continue;
      moneyTaken = true;
    }
    medium.push(g);
  }
  const others = rest.filter((g) => !medium.includes(g));
  return [lead, ...medium, ...others];
}

function readTime(g: GuideCard) {
  const n = Number(g.read_time_minutes);
  return Number.isFinite(n) && n > 0 ? `${n} min read` : null;
}

export function GuidesSection({
  guides,
  editions,
  africaEditions = [],
  loadingRundown,
  cover,
  fallbackImage,
}: {
  guides: GuideCard[];
  editions: RundownEdition[];
  /** "The Rundown: Ghana & Africa" editions (6pm); adds the second tab when there is one (9 Dec 2026). */
  africaEditions?: RundownEdition[];
  loadingRundown: boolean;
  cover: (url: string | null | undefined) => string;
  fallbackImage: string;
}) {
  const ordered = orderGuides(guides).slice(0, 9);
  if (ordered.length === 0) return null;
  const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.src = fallbackImage;
  };

  return (
    <section
      id="guides"
      aria-labelledby="guides-title"
      className="relative pt-10 md:pt-14 pb-16 md:pb-20 bg-gradient-to-b from-slate-50 to-white dark:from-background dark:to-background"
    >
      <div className="container">
        {/* Header: same eyebrow line + gradient headline as the live news section */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <span className="h-px w-8 bg-gradient-to-r from-blue-500 to-cyan-400" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase text-blue-600 dark:text-blue-400">
                Guides · Plain words
              </span>
            </div>
            <h2 id="guides-title" className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
              Tech, explained for{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500">real life</span>
            </h2>
          </div>
          <Link
            to="/blog"
            className="self-start sm:self-auto inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-accent hover:text-blue-700 dark:text-blue-400"
          >
            All Guides
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Guides on the left (1 big, 2 medium, 6 headlines in two even columns), The Rundown on the right.
            Phones stack: guides first, then The Rundown. */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="lg:col-span-2 min-w-0">
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr] gap-4 md:gap-5">
                {ordered.slice(0, 3).map((g, index) => {
                  const isLarge = index === 0;
                  const rt = readTime(g);
                  return (
                    <Link
                      key={g.id}
                      to={`/blog/${g.slug}`}
                      className={cn(
                        "group relative rounded-2xl overflow-hidden bg-muted",
                        isLarge ? "sm:row-span-2 aspect-[16/10] sm:aspect-auto sm:min-h-[360px]" : "aspect-[16/9]"
                      )}
                    >
                      {g.cover_image ? (
                        <img
                          src={cover(g.cover_image)}
                          alt=""
                          loading={isLarge ? "eager" : "lazy"}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                          onError={onImgError}
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-slate-700 to-slate-900" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                      <div className="absolute top-3 left-3 md:top-4 md:left-4">
                        <span className={cn("px-3 py-1 rounded-lg text-xs font-semibold text-white", CATEGORY_COLOURS[g.category] || "bg-blue-600")}>
                          {g.category}
                        </span>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
                        <h3
                          className={cn(
                            // 4 lines: long guide titles were cut at 3 on phones and small laptops (audit, 10 Dec 2026).
                            "font-bold text-white line-clamp-4 group-hover:text-blue-300 transition-colors duration-300",
                            isLarge ? "text-xl md:text-2xl mb-2" : "text-base mb-1"
                          )}
                        >
                          {g.title}
                        </h3>
                        {rt && (
                          <div className="flex items-center gap-3 text-white/70 text-xs">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {rt}
                            </span>
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
              {ordered.length > 3 && (
                <div className="grid sm:grid-cols-2 gap-x-7 border-t-[3px] border-blue-600">
                  {ordered.slice(3, 9).map((g) => {
                    const n = Number(g.read_time_minutes);
                    return (
                      <Link key={g.id} to={`/blog/${g.slug}`} className="group flex items-baseline gap-3 py-3.5 border-b border-border">
                        <span aria-hidden="true" className="w-2 h-2 rounded-[2px] bg-blue-600 shrink-0 -translate-y-0.5" />
                        <span className="flex-1 text-[15px] font-semibold leading-snug text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-3">
                          {g.title}
                        </span>
                        {Number.isFinite(n) && n > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                            <BookOpen className="w-3 h-3" aria-hidden="true" />
                            {n} min
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* The Rundown: on computers at least as tall as the guides column, and as tall as its own
              list needs, so it never scrolls inside the page (audit, 10 Dec 2026). Stacked on phones. */}
          <div className="min-w-0 flex flex-col lg:min-h-[540px]">
            <div className="flex-1 flex flex-col [&>*]:flex-1">
              {editions.length > 0 || africaEditions.length > 0 ? (
                <RundownTabs world={editions} africa={africaEditions} />
              ) : loadingRundown ? (
                <div className="h-full min-h-[480px] rounded-3xl animate-pulse bg-muted" />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
