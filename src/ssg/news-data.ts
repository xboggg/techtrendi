/**
 * Build-time data for dynamic article routes (vite-react-ssg).
 *
 * Strategy (per the content audit):
 *  - NEWS: pre-render "Africa Tech" articles (the differentiated, indexable
 *    content) plus "Big Tech" (The Rundown's daily world-tech digest --
 *    genuinely international content, but original editorial synthesis
 *    written for TechTrendi's audience, so it earns the same SEO treatment).
 *    Everything else (other international/commodity news) is client-rendered.
 *  - BLOG: pre-render all published guides.
 *
 * Performance: each table is fetched ONCE (cached) and shared by getStaticPaths
 * + every loader, so we do ~2 queries total instead of one per article — which
 * keeps the build inside the CI time budget.
 *
 * Everything here is guarded by import.meta.env.SSR so it runs only during the
 * build. On the client, articles still load via the page's own fetch, so client
 * navigation (including non-prerendered international news) is unaffected.
 * A browser User-Agent is sent because the Supabase host sits behind an nginx
 * bot-blocker that 403s non-browser requests.
 */
import { MAX_INDEXED_NEWS, isNoindexNewsSlug } from "../config/seoPruning";
import { READING_ROOM_ON } from "../config/readingRoom";
import { accraDay, choosePages, fillPages, headlinesFrom, toRoomGuide, type GuideRow, type Room, type RoomEdition } from "../lib/readingRoom";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://db2.techtrendi.com";
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const BUILD_UA =
  "Mozilla/5.0 (compatible; TechTrendiSSG/1.0; +https://techtrendi.com) AppleWebKit/537.36";

const MAX_ROWS = 2000; // safety ceiling (Africa Tech + Big Tech ~435, blog ~265)

// A build that cannot reach the database must FAIL, never succeed with no
// articles. This used to return [] on any error, so a database blip during a
// build produced a site with no blog or news pages and still exited 0. The
// server install step mirrors dist with `rsync --delete`, so that empty build
// would have deleted every article page from the live site, and the smoke
// test only checks the homepage. Found 2026-10-17; it never actually fired
// (every deploy since 30 Sep built 1,053-1,103 URLs), but nothing stopped it.
//
// Floors catch the quieter failure: a 200 with an empty list (e.g. a changed
// RLS policy or a wrong key), which no error would reveal. They sit far below
// today's counts (news 594, blog 343 on 17 Oct 2026) so normal deletions never
// trip them.
const FETCH_ATTEMPTS = 3;
const MIN_NEWS = 200;
const MIN_BLOG = 100;

type Row = { slug?: string } & Record<string, unknown>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sbFetch(query: string): Promise<Row[]> {
  let lastError = "";
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "User-Agent": BUILD_UA,
        },
      });
      if (!res.ok) {
        lastError = `HTTP ${res.status}`;
      } else {
        const data = await res.json();
        if (Array.isArray(data)) return data as Row[];
        lastError = "response was not a list";
      }
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
    if (attempt < FETCH_ATTEMPTS) await sleep(attempt * 3000);
  }
  const table = query.split("?")[0];
  throw new Error(
    `[ssg] could not fetch "${table}" from ${SUPABASE_URL} after ${FETCH_ATTEMPTS} attempts ` +
      `(${lastError}). Failing the build so an incomplete site is never deployed.`
  );
}

function requireAtLeast(map: Map<string, Row>, min: number, what: string): Map<string, Row> {
  if (map.size < min) {
    throw new Error(
      `[ssg] only ${map.size} published ${what} came back (expected at least ${min}). ` +
        `Failing the build so an incomplete site is never deployed.`
    );
  }
  return map;
}

function toMap(rows: Row[]): Map<string, Row> {
  return new Map(rows.filter((r) => r.slug).map((r) => [r.slug as string, r]));
}

// One fetch per table, cached for the whole build.
let newsCache: Map<string, Row> | null = null;
let blogCache: Map<string, Row> | null = null;

async function getNewsMap(): Promise<Map<string, Row>> {
  if (!newsCache) {
    newsCache = requireAtLeast(
      toMap(
        await sbFetch(
          `news?select=*&is_published=eq.true&category=in.(Africa%20Tech,Big%20Tech)&order=created_at.desc&limit=${MAX_ROWS}`
        )
      ),
      MIN_NEWS,
      "news articles"
    );
  }
  return newsCache;
}

async function getBlogMap(): Promise<Map<string, Row>> {
  if (!blogCache) {
    blogCache = requireAtLeast(
      toMap(await sbFetch(`articles?select=*&is_published=eq.true&order=created_at.desc&limit=${MAX_ROWS}`)),
      MIN_BLOG,
      "blog articles"
    );
  }
  return blogCache;
}

// Internal links (16 Nov 2026). Search Console showed Google had indexed 1 page of ~1,730:
// article pages linked to NO other article in the HTML Google reads, because the "Related"
// boxes were filled in by the browser after the page loaded. Each article now carries a few
// related cards from the build data (`_related`), so the links exist in the static HTML.
const CARD_FIELDS = ["id", "slug", "title", "excerpt", "category", "topic", "cover_image", "read_time_minutes", "created_at", "author", "tags"];
function card(row: Row): Row {
  const out: Row = {};
  for (const k of CARD_FIELDS) if (k in row) out[k] = row[k];
  return out;
}

/** Up to `n` stories near this one in time: same category first, then any category. */
function nearby(all: Row[], self: Row, n: number): Row[] {
  const i = all.findIndex((r) => r.slug === self.slug);
  const byDistance = all
    .map((r, j) => ({ r, d: Math.abs(j - i) }))
    .filter(({ r }) => r.slug !== self.slug)
    .sort((a, b) => a.d - b.d)
    .map(({ r }) => r);
  const same = byDistance.filter((r) => r.category === self.category);
  const rest = byDistance.filter((r) => r.category !== self.category);
  return [...same, ...rest].slice(0, n).map(card);
}

export async function newsStaticPaths(): Promise<string[]> {
  if (!import.meta.env.SSR) return [];
  return [...(await getNewsMap()).keys()].map((slug) => `news/${slug}`);
}

let indexableNewsCache: Set<string> | null = null;
function getIndexableNewsSlugs(map: Map<string, Row>): Set<string> {
  if (!indexableNewsCache) {
    const kept: string[] = [];
    for (const slug of map.keys()) {
      if (isNoindexNewsSlug(slug)) continue;
      kept.push(slug);
      if (kept.length >= MAX_INDEXED_NEWS) break;
    }
    indexableNewsCache = new Set(kept);
  }
  return indexableNewsCache;
}

export async function newsLoader({ params }: { params: { slug?: string } }) {
  if (!import.meta.env.SSR || !params.slug) return null;
  const map = await getNewsMap();
  const row = map.get(params.slug);
  if (!row) return null;
  const indexable = getIndexableNewsSlugs(map);
  return {
    ...row,
    _noindex: !indexable.has(params.slug),
    _related: nearby([...map.values()], row, 6),
  };
}

export async function blogStaticPaths(): Promise<string[]> {
  if (!import.meta.env.SSR) return [];
  return [...(await getBlogMap()).keys()].map((slug) => `blog/${slug}`);
}

export async function blogLoader({ params }: { params: { slug?: string } }) {
  if (!import.meta.env.SSR || !params.slug) return null;
  const map = await getBlogMap();
  const row = map.get(params.slug);
  if (!row) return null;
  return { ...row, _related: nearby([...map.values()], row, 6) };
}

// Archive pages (16 Nov 2026): /news/archive/N and /blog/archive/N list EVERY story as a
// plain link, newest first. /news and /blog page through their lists with buttons, which
// Google never presses, so it could reach only the first 12 news stories and 9 guides.
export const ARCHIVE_PAGE_SIZE = 50;

export type ArchiveData = {
  kind: "news" | "blog";
  page: number;
  totalPages: number;
  total: number;
  items: { slug: string; title: string; created_at: string; category: string }[];
};

async function archiveRows(kind: "news" | "blog"): Promise<Row[]> {
  return [...(kind === "news" ? await getNewsMap() : await getBlogMap()).values()];
}

async function archivePaths(kind: "news" | "blog"): Promise<string[]> {
  if (!import.meta.env.SSR) return [];
  const pages = Math.max(1, Math.ceil((await archiveRows(kind)).length / ARCHIVE_PAGE_SIZE));
  return Array.from({ length: pages }, (_, i) => `${kind}/archive/${i + 1}`);
}

async function archiveLoader(kind: "news" | "blog", pageParam?: string): Promise<ArchiveData | null> {
  if (!import.meta.env.SSR) return null;
  const rows = await archiveRows(kind);
  const totalPages = Math.max(1, Math.ceil(rows.length / ARCHIVE_PAGE_SIZE));
  const page = Math.min(Math.max(1, parseInt(pageParam || "1", 10) || 1), totalPages);
  const items = rows.slice((page - 1) * ARCHIVE_PAGE_SIZE, page * ARCHIVE_PAGE_SIZE).map((r) => ({
    slug: String(r.slug), title: String(r.title || ""), created_at: String(r.created_at || ""),
    // News shows its topic ("Money & Fintech"), not the old "Africa Tech" (27 Nov 2026).
    category: String((kind === "news" && r.topic) || r.category || ""),
  }));
  return { kind, page, totalPages, total: rows.length, items };
}

export const newsArchivePaths = () => archivePaths("news");
export const blogArchivePaths = () => archivePaths("blog");
export const newsArchiveLoader = ({ params }: { params: { page?: string } }) => archiveLoader("news", params.page);
export const blogArchiveLoader = ({ params }: { params: { page?: string } }) => archiveLoader("blog", params.page);

// List-page loaders: seed /blog and /news with the same build-time data so
// their article cards exist in the static HTML (2026-07-26 — the pages were
// previously 100% client-fetched via useEffect, so crawlers saw an empty
// shell). Client-side fetch still runs after hydration for freshness; this
// only fixes what ships in the prerendered HTML.
//
// List pages only show cards, so they get every field EXCEPT the full article
// text. Shipping `content` made /blog 5 MB and /news 4 MB of hidden page data
// (1 Nov 2026) and no list page reads it. The article pages' own loaders above
// still get the full rows.
function withoutContent({ content: _content, ...card }: Row): Row {
  return card;
}

// 13 Dec 2026: the /blog and /news cards now get ONLY the fields those pages
// read, the same list each page asks the database for after it loads (Blog.tsx
// and News.tsx fetch(...select=...)). SEO fields, image credits and timestamps
// the cards never show were a third of the hidden page data. Keep these lists
// in step with the two page fetches.
const BLOG_CARD_FIELDS = ["id", "title", "slug", "excerpt", "category", "cover_image", "read_time_minutes", "created_at", "author", "tags", "views", "is_premium"];
const NEWS_CARD_FIELDS = ["id", "title", "slug", "excerpt", "category", "topic", "country", "cover_image", "read_time_minutes", "created_at", "author"];

function pick(fields: string[]) {
  return (row: Row): Row => {
    const out: Row = {};
    for (const f of fields) if (f in row) out[f] = row[f];
    return out;
  };
}

export async function blogListLoader() {
  if (!import.meta.env.SSR) return null;
  return [...(await getBlogMap()).values()].map(pick(BLOG_CARD_FIELDS));
}

export async function newsListLoader() {
  if (!import.meta.env.SSR) return null;
  return [...(await getNewsMap()).values()].map(pick(NEWS_CARD_FIELDS));
}

// Same fix for /store — DigiStore.tsx fetched products entirely client-side
// via useQuery, so the store page's raw HTML had zero product cards, even the
// one published book (2026-07-26). No per-product SSG pages exist, so this is
// a flat fetch (not cached/keyed by slug like blog/news).
let productsCache: Row[] | null = null;

export async function productsListLoader() {
  if (!import.meta.env.SSR) return null;
  if (!productsCache) {
    productsCache = await sbFetch(
      `products?select=*&is_published=eq.true&order=is_featured.desc&order=created_at.desc`
    );
  }
  return productsCache;
}

// One page per scam alert (21 Nov 2026): /scam-alerts/<slug>, so each alert can be shared
// on its own with its own title and picture. Published alerts only (the same rows the public
// list shows). An alert added after a build still opens: nginx falls back to the app, which
// fetches it by slug in the browser; the next deploy prerenders it.
const SCAM_ALERT_COLUMNS =
  "id,slug,title,description,scam_type,severity,emoji,what_to_do,affected_platforms,image_url,image_urls,created_at";
let scamAlertCache: Row[] | null = null;

async function getScamAlerts(): Promise<Row[]> {
  if (!scamAlertCache) {
    scamAlertCache = (
      await sbFetch(`security_scam_alerts?select=${SCAM_ALERT_COLUMNS}&is_published=eq.true&order=created_at.desc&limit=500`)
    ).filter((r) => typeof r.slug === "string" && /^[a-z0-9-]{1,80}$/.test(r.slug));
  }
  return scamAlertCache;
}

export async function scamAlertStaticPaths(): Promise<string[]> {
  if (!import.meta.env.SSR) return [];
  return (await getScamAlerts()).map((r) => `scam-alerts/${r.slug}`);
}

export async function scamAlertLoader({ params }: { params: { slug?: string } }) {
  if (!import.meta.env.SSR || !params.slug) return null;
  const all = await getScamAlerts();
  const row = all.find((r) => r.slug === params.slug);
  if (!row) return null;
  const others = all
    .filter((r) => r.slug !== row.slug)
    .slice(0, 5)
    .map((r) => ({ slug: r.slug, title: r.title, emoji: r.emoji, created_at: r.created_at }));
  return { alert: row, others };
}

// /scam-alerts (27 Dec 2026): the page fetches its cards in the browser, so its saved HTML linked to no
// alert at all and older alerts had no plain link anywhere on the site. This bakes a short list of every
// published alert (slug + title) into the page.
export interface ScamAlertListItem {
  slug: string;
  title: string;
}

export async function scamAlertsListLoader(): Promise<ScamAlertListItem[] | null> {
  if (!import.meta.env.SSR) return null;
  return (await getScamAlerts())
    .filter((r) => typeof r.title === "string")
    .map((r) => ({ slug: r.slug as string, title: r.title as string }));
}

// Homepage (new design, 10 Dec 2026): the newest scam alerts (the hero radar) and The Rundown
// editions (the box beside the guides) are baked into the page, so they are in the first HTML and the
// radar never starts on old placeholder alerts. A failed fetch here NEVER fails the build: the list is
// then empty and the browser loads it after the page opens, as before.
export interface HomeData {
  alerts: { slug: string; title: string }[];
  world: { id: string; title: string; slug: string; created_at: string }[];
  africa: { id: string; title: string; slug: string; created_at: string }[];
  /** The Reading Room's first copy (magazine pages, both Rundowns); only when it is switched on. */
  room?: Room | null;
}

// A failed read never fails the build: the page then starts with the earlier Guides section.
async function bakeRoom(): Promise<Room | null> {
  try {
    const now = Date.now();
    const rows = [...(await getBlogMap()).values()];
    const editions = async (prefix: string): Promise<RoomEdition[]> => {
      const got = await sbFetch(`news?select=id,title,slug,created_at,content&is_published=eq.true&slug=like.${prefix}*&order=created_at.desc&limit=10`);
      return got.map(({ content, ...e }, i) => ({ ...e, ...(i === 0 ? { headlines: headlinesFrom(content as string) } : {}) }) as unknown as RoomEdition);
    };
    const [world, africa] = await Promise.all([editions("the-rundown-"), editions("africa-rundown-")]);
    const pages = fillPages(choosePages(rows as unknown as GuideRow[], now), rows.flatMap((r) => toRoomGuide(r) ?? []));
    return { day: accraDay(now), pages, world, africa };
  } catch (e) {
    console.warn(`[ssg] Reading Room starts without baked stories: ${e instanceof Error ? e.message : e}`);
    return null;
  }
}

export async function homeLoader(): Promise<HomeData | null> {
  if (!import.meta.env.SSR) return null;
  const tryFetch = (q: string) => sbFetch(q).catch(() => [] as Row[]);
  const editions = (prefix: string) =>
    tryFetch(`news?select=id,title,slug,created_at&is_published=eq.true&slug=like.${prefix}*&order=created_at.desc&limit=5`);
  const [alerts, world, africa] = await Promise.all([
    tryFetch("security_scam_alerts?select=slug,title&is_published=eq.true&is_active=eq.true&order=created_at.desc&limit=4"),
    editions("the-rundown-"),
    editions("africa-rundown-"),
  ]);
  const ok = (r: Row) => typeof r.slug === "string" && typeof r.title === "string";
  return {
    alerts: alerts.filter(ok).map((r) => ({ slug: r.slug as string, title: r.title as string })),
    world: world.filter(ok) as unknown as HomeData["world"],
    africa: africa.filter(ok) as unknown as HomeData["africa"],
    ...(READING_ROOM_ON ? { room: await bakeRoom() } : {}),
  };
}

// Same fix for /security — the "Scams going round in Ghana" hub fetched its
// scam-alert cards, threat-level banner, and related articles entirely
// client-side via three separate useEffect calls, so none of it existed in
// the prerendered HTML (2026-07-27 — found because a NEW scam wasn't showing
// up here even though it had just been added to the /blog roundup article).
export async function securityPageLoader() {
  if (!import.meta.env.SSR) return null;
  const [alerts, threatRows, articleRows, tips] = await Promise.all([
    sbFetch(
      "security_scam_alerts?select=id,slug,title,description,scam_type,severity,emoji,what_to_do,affected_platforms,image_url,image_urls,created_at&is_published=eq.true&is_active=eq.true&order=created_at.desc&limit=6"
    ),
    sbFetch(
      "security_threat_level?select=level,title,description,active_threats,updated_at&order=updated_at.desc&limit=1"
    ),
    getBlogMap(), // reuse the already-cached full article list rather than a 4th fetch
    // "Did You Know?" card (27 Dec 2026). A failed fetch NEVER fails the build: the browser then loads the tips.
    sbFetch("security_daily_tips?select=id,tip_text,category,emoji,source&is_published=eq.true&limit=30").catch(() => [] as Row[]),
  ]);

  const secTags = ["scam", "security", "phishing", "password", "privacy", "fraud", "cyber", "online safety"];
  const articles = [...articleRows.values()].filter((a: any) =>
    (a.tags || []).some((t: string) => secTags.some((s) => t.toLowerCase().includes(s))) ||
    secTags.some((s) => (a.category || "").toLowerCase().includes(s))
  );

  return {
    alerts,
    threat: threatRows[0] ?? null,
    articles: articles.slice(0, 6).map(withoutContent),
    articleCount: articles.length,
    tips,
    tipsDay: Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000),
  };
}
