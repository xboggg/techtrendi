// Which guides the homepage "Guides" section shows (owner, 25 Dec 2026). Plain JS so the build
// (scripts/fetch-featured-guides.mjs) and the browser (src/pages/Index.tsx) pick exactly the same ones.
//   3 pictures:  from the guides starred in admin. A new set every Friday (Ghana time) until every
//                star has had a turn, then round again.
//   6 headlines: the 2 newest guides, then 4 well-read ones on other topics (also new every Friday).
// December visitor guides leave this section on 6 January and return in November. They stay on /blog.

const DAY = 86400000;
const MONEY_OR_HOWTO = new Set(["Smart Income", "How-To"]);
const SEASONAL_TAG = "December in GH";
const SHUFFLE = "guides-4457"; // only sets the order of the sets; any text works

/** Weeks since 1970, turning over on Fridays at 00:00 GMT (Ghana time). 1 Jan 1970 was a Thursday. */
export const guideWeek = (now) => Math.floor((now / DAY - 1) / 7);

export function inSeason(now) {
  const d = new Date(now);
  const m = d.getUTCMonth();
  return m >= 10 || (m === 0 && d.getUTCDate() <= 5);
}

// A fixed shuffle: the same guides always come out in the same order.
function shuffled(list) {
  const hash = (s) => {
    let h = 2166136261;
    for (const c of SHUFFLE + s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    return h;
  };
  return [...list].sort((a, b) => hash(a.slug) - hash(b.slug) || (a.slug < b.slug ? -1 : 1));
}

/** This week's (up to) 3 stars. Sets mix topics where they can and hold at most one money/how-to guide. */
export function weeklyStars(stars, now) {
  const left = shuffled(stars);
  if (left.length <= 3) return left;
  const sets = [];
  while (left.length) {
    const set = [];
    while (set.length < 3 && left.length) {
      const fits = (g) => !set.some((x) => x.category === g.category || (MONEY_OR_HOWTO.has(x.category) && MONEY_OR_HOWTO.has(g.category)));
      const i = left.findIndex(fits);
      set.push(...left.splice(i < 0 ? 0 : i, 1));
    }
    sets.push(set);
  }
  // A short last set is topped up from the first ones, so there are always 3 pictures.
  const last = sets[sets.length - 1];
  for (const g of sets.flat()) if (last.length < 3 && !last.includes(g)) last.push(g);
  return sets[guideWeek(now) % sets.length];
}

/** 4 well-read guides on topics not in `used`; a different part of the list each week. */
function weeklyPopular(pool, used, now) {
  const list = shuffled(pool);
  const from = list.length ? (guideWeek(now) * 4) % list.length : 0;
  const topics = new Set(used.map((g) => g.category));
  const out = [];
  for (const g of [...list.slice(from), ...list.slice(0, from)]) {
    if (out.length === 4) break;
    if (topics.has(g.category)) continue;
    topics.add(g.category);
    out.push(g);
  }
  return out;
}

/**
 * The newest guides (newest first, so [0] is still the newest) plus the chosen ones, with
 * `spot` 1-9 on the nine to show: 1-3 pictures, 4-9 headlines.
 */
export function arrangeHomeGuides({ newest, stars = [], popular = [], now }) {
  const ok = (g) => inSeason(now) || !(g.tags ?? []).includes(SEASONAL_TAG);
  const fresh = newest.filter(ok);
  const chosen = weeklyStars(stars.filter(ok), now).slice(0, 3);
  const has = (g) => chosen.some((x) => x.id === g.id);
  // Fewer than 3 stars: fill from the newest, never a second money/how-to picture.
  for (const g of fresh) {
    if (chosen.length >= 3) break;
    if (has(g) || (MONEY_OR_HOWTO.has(g.category) && chosen.some((x) => MONEY_OR_HOWTO.has(x.category)))) continue;
    chosen.push(g);
  }
  // Tech first: a money/how-to guide never takes the big picture when there is another one.
  chosen.sort((a, b) => Number(MONEY_OR_HOWTO.has(a.category)) - Number(MONEY_OR_HOWTO.has(b.category)));
  const add = (list, max) => {
    let n = 0;
    for (const g of list) if (n < max && chosen.length < 9 && !has(g)) { chosen.push(g); n++; }
  };
  add(fresh, 2);
  add(weeklyPopular(popular.filter((g) => ok(g) && !has(g)), chosen.slice(0, 3), now), 4);
  add(fresh, 9);
  const spot = new Map(chosen.map((g, i) => [g.id, i + 1]));
  const all = [...newest, ...chosen.filter((g) => !newest.some((x) => x.id === g.id))];
  return all.map((g) => (spot.has(g.id) ? { ...g, spot: spot.get(g.id) } : g));
}
