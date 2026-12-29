// Which tools show, and in what order. No screen code here, so scripts/test-tools-machine.mts can test it.
type Group = { id: string; tools: string[] };
type Found = { id: string; title: string; href: string };
export type Match<P, T extends Found> = { key: string; pick: P; tool: T };

export const PER_PAGE = 4;

/** The visitor's saved choices, or null to keep the starting ones (nothing saved, a bad value, or all off). */
export function savedChoices(raw: string | null, groups: Group[]): string[] | null {
  try {
    const saved: unknown = JSON.parse(raw || "null");
    if (!Array.isArray(saved)) return null;
    const valid = [...new Set(saved.filter((id): id is string => typeof id === "string" && groups.some((g) => g.id === id)))];
    return valid.length ? valid : null;
  } catch {
    return null;
  }
}

/** Every real tool of the chosen groups, in the groups' own order, each one once. */
export function matchTools<P extends { id: string }, T extends Found>(
  on: string[], groups: Group[], picks: Record<string, P>, find: (id: string) => T | undefined,
): Match<P, T>[] {
  const seen = new Set<string>();
  const out: Match<P, T>[] = [];
  for (const key of groups.filter((g) => on.includes(g.id)).flatMap((g) => g.tools)) {
    const pick = picks[key];
    const tool = pick && find(pick.id);
    if (!tool || !tool.href.startsWith("/") || seen.has(tool.id)) continue;
    seen.add(tool.id);
    out.push({ key, pick, tool });
  }
  return out;
}

/** One page of four. A page number past either end is brought back inside. */
export function pageOf(total: number, wanted: number) {
  const page = Math.max(0, Math.min(wanted, Math.ceil(total / PER_PAGE) - 1));
  const start = page * PER_PAGE;
  const end = Math.min(start + PER_PAGE, total);
  return { page, start, end, first: page === 0, last: end >= total };
}
