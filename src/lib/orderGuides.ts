// Order of the homepage guide cards (GuidesSection): 3 picture spots, then 6 headlines.
// Kept apart from the component so scripts/test-data-bundles.mts can test it directly.

export interface OrderableGuide {
  category: string;
  /** Ticked "Feature on Homepage" in admin. */
  is_featured?: boolean;
}

// Categories that make the homepage look like a money site when they lead.
const MONEY_OR_HOWTO = new Set(["Smart Income", "How-To"]);

// Stars first (owner, 12 Dec 2026): guides ticked "Feature on Homepage" in admin take the 3 picture
// spots, newest star first, whatever their category (the owner's choice beats the "tech first" rule).
// Empty picture spots are filled by the newest guides with the same rules as before; the 6 headlines
// stay the newest guides. No stars -> exactly the old order.
export function orderGuides<T extends OrderableGuide>(list: T[]): T[] {
  if (list.length === 0) return [];
  const stars = list.filter((g) => g.is_featured).slice(0, 3);
  if (stars.length === 0) return orderNewest(list);
  const rest = list.filter((g) => !stars.includes(g));
  const top = [...stars];
  let moneyTaken = top.some((g) => MONEY_OR_HOWTO.has(g.category));
  for (const g of rest) {
    if (top.length === 3) break;
    if (MONEY_OR_HOWTO.has(g.category)) {
      if (moneyTaken) continue;
      moneyTaken = true;
    }
    top.push(g);
  }
  return [...top, ...rest.filter((g) => !top.includes(g))];
}

function orderNewest<T extends OrderableGuide>(list: T[]): T[] {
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
