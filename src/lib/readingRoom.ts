// What the Reading Room shows: pure rules, used by the build (src/ssg/news-data.ts), the browser
// (useReadingRoom.ts) and scripts/test-reading-room.mts, so all three always agree.
import { inSeason, weeklyStars } from "./homeGuides.js";

/** One published guide, as little as the choice needs. */
export interface GuideRow {
  slug: string;
  category: string;
  created_at: string;
  views?: number | null;
  is_featured?: boolean | null;
  tags?: string[] | null;
}
export interface RoomGuide {
  slug: string;
  title: string;
  category: string;
  cover_image: string | null;
  read_time_minutes: number | null;
}
export type Station = "world" | "africa";
export interface RoomEdition {
  id: string;
  title: string;
  slug: string;
  created_at: string;
  headlines?: string[];
}
export interface Room {
  /** The Ghana date the set was chosen for, e.g. "2027-01-02". */
  day: string;
  pages: RoomGuide[][];
  world: RoomEdition[];
  africa: RoomEdition[];
}

export const PER_PAGE = 3;
const DAY = 86400000;
const SEASONAL_TAG = "December in GH";

/** Ghana keeps GMT all year, so the Accra date is the UTC date. */
export const accraDay = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Newest first; one of each; nothing dated in the future. Callers pass published rows only. */
function usable<T extends { slug: string; created_at: string }>(rows: T[], now: number): T[] {
  const seen = new Set<string>();
  return rows
    .filter((r) => r && r.slug && Date.parse(r.created_at) <= now)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || (a.slug < b.slug ? -1 : 1))
    .filter((r) => !seen.has(r.slug) && !!seen.add(r.slug));
}

/**
 * Up to six pages of three different guides for one Ghana day:
 * 1 newest, 2 this week's stars from admin (then the most read), 3 how-to and remote work, 4 security,
 * 5 AI, productivity and careers, 6 the archive, which moves on daily so every guide gets a turn.
 * A new category needs no change here: its guides come in through pages 1, 2 and 6 and the top-ups.
 */
export function choosePages<T extends GuideRow>(rows: T[], now: number): T[][] {
  // December visitor guides rest from 6 January to November, as in homeGuides.js.
  const all = usable(rows, now).filter((g) => inSeason(now) || !(g.tags ?? []).includes(SEASONAL_TAG));
  const day = Math.floor(now / DAY);
  const used = new Set<string>();
  const pages: T[][] = [];
  const take = (list: T[]) => {
    const page: T[] = [];
    for (const g of [...list, ...all]) {
      if (page.length === PER_PAGE) break;
      if (used.has(g.slug)) continue;
      used.add(g.slug);
      page.push(g);
    }
    if (page.length) pages.push(page);
  };
  take(all);
  const older = all.slice(PER_PAGE);
  const rotate = (list: T[], step: number) => {
    const n = (day * step) % Math.max(list.length, 1);
    return [...list.slice(n), ...list.slice(0, n)];
  };
  const archive = rotate(older, 1).slice(0, PER_PAGE);
  const pool = rotate(older.filter((g) => !archive.includes(g)), 5);
  const group = (re: RegExp) => pool.filter((g) => re.test(g.category || ""));
  const starred = weeklyStars(pool.filter((g) => g.is_featured).map((g) => ({ ...g, id: g.slug })), now).map((s) => s.slug);
  const stars = starred.map((slug) => pool.find((g) => g.slug === slug)!);
  const mostRead = [...pool].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));
  for (const list of [[...stars, ...mostRead], group(/how.to|remote|practical/i), group(/security|safety/i), group(/ai tech|productivity|career/i)]) {
    take([...list, ...pool]);
  }
  take(archive);
  return pages;
}

/** The chosen pages with their titles and pictures; a guide that has just been taken down drops out. */
export function fillPages(pages: { slug: string }[][], details: RoomGuide[]): RoomGuide[][] {
  const by = new Map(details.map((d) => [d.slug, d]));
  return pages.map((p) => p.flatMap((g) => by.get(g.slug) ?? [])).filter((p) => p.length);
}

export function toRoomGuide(r: Record<string, unknown>): RoomGuide | null {
  if (typeof r.slug !== "string" || !/^[a-z0-9-]+$/i.test(r.slug) || typeof r.title !== "string" || !r.title.trim()) return null;
  const min = Number(r.read_time_minutes);
  const cover = r.cover_image;
  return {
    slug: r.slug,
    title: r.title.trim(),
    category: typeof r.category === "string" ? r.category : "",
    cover_image: typeof cover === "string" && /^(\/(?!\/)|https:\/\/)/.test(cover) ? cover : null,
    read_time_minutes: min > 0 ? min : null,
  };
}

/** The newest edition of either station. The radio's first choice and the Pocket Printer both use it. */
export function latestEdition(room: Pick<Room, "world" | "africa">): { station: Station; edition: RoomEdition } | null {
  const w = room.world[0], a = room.africa[0];
  if (!w && !a) return null;
  return a && (!w || Date.parse(a.created_at) > Date.parse(w.created_at)) ? { station: "africa", edition: a } : { station: "world", edition: w };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", cent: "¢" };
/** A Rundown's own <h3> headlines as plain text. The same code runs in the build and the browser. */
export function headlinesFrom(html: string | null | undefined): string[] {
  return [...(html ?? "").matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e: string) => {
      if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
      const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
    }).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** The title's own opening words, up to its colon, for the small screens. Never new words. */
export function concise(title: string): string {
  const t = title.replace(/\s*\([^)]*\)\s*$/, "");
  const head = t.split(/:\s/)[0];
  return head.length >= 12 && head.length < t.length ? head : t;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2 Jan 2027", Ghana date. */
export function dateLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** "The Rundown - January 2: Privacy Breaches" -> "Privacy Breaches". */
export function editionTheme(title: string): string {
  return title.replace(/^The Rundown\s*:?\s*(?:Ghana\s*(?:&|and)\s*Africa)?\s*[-–—:·]?\s*/i, "").replace(/^[A-Z][a-z]+\s+\d{1,2}\s*:\s*/, "").trim() || title;
}
/** Four rows of the radio from row `i`, going round. */
export function radioRows(n: number, i: number, limit = 4): number[] {
  return Array.from({ length: Math.min(n, limit) }, (_, j) => (((i + j) % n) + n) % n);
}
