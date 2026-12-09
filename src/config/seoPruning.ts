/**
 * SEO pruning rules to protect TechTrendi's domain-level quality score and
 * crawl budget in Google Search Console.
 *
 * Novelty / generic utility tools stay live for users (and keep internal links
 * followed via `noindex, follow`), but are excluded from Google's index and
 * sitemap.xml so Search Console focuses on high-value Finance, Cybersecurity,
 * Business, and Ghana/Africa utility pages.
 */
export const NOINDEX_TOOL_SLUGS = new Set<string>([
  "bill-splitter",
  "compatibility-calculator",
  "countdown-timer",
  "daily-journal",
  "daily-standup",
  "decision-wheel",
  "focus-score",
  "habit-tracker",
  "idea-parking-lot",
  "life-progress-bar",
  "lorem-ipsum",
  "math-tug-of-war",
  "meme-generator",
  "placeholder-image",
  "sitting-time-calculator",
  "tech-trivia-generator",
  "this-day-in-history",
  "water-tracker",
]);

/**
 * Maximum number of non-rundown Africa Tech news stories to keep indexable.
 * Stays safely above FLOORS.news (200) in scripts/generate-sitemap.mjs while
 * pruning hundreds of older/commodity news URLs out of Google's index.
 */
export const MAX_INDEXED_NEWS = 220;

/** Both daily Rundown briefings (world "the-rundown-*" and Ghana & Africa "africa-rundown-*") are noindex. */
export function isNoindexNewsSlug(slug: string | undefined | null): boolean {
  return typeof slug === "string" && (slug.startsWith("the-rundown-") || slug.startsWith("africa-rundown-"));
}
