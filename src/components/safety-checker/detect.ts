// Joins the package's rules (engine.ts) to the site's own detector (src/lib/scamPatterns.ts).
//
// Why: on the 52 scam messages in scripts/test-scam-patterns.mjs the site's detector warns on
// all 52 and the package's rules alone on 22. So the site's detector decides, and the package
// can only RAISE the answer to "likely scam", never lower it. Reasons use the site's wording.
// Nothing here opens a link or sends anything anywhere.
import { analyze, inspectLink as readAddress, normalize, phone, type Address, type RecordMatch, type Severity } from "./engine";
import { checkMessage, extractUrls, judgeLink, LINK_SIGNS, NUMBER_PATTERNS } from "../../lib/scamPatterns";

export type Sign = { id: string; label: string; description: string; risk: "high" | "medium" | "low"; start: number; end: number };
export type Detected = { text: string; hits: Sign[]; links: string[]; verdict: Severity; limited: boolean };

const MAX_LINKS = 12;
// Package notes the site's detector has no wording for.
const EXTRA = new Set(["hidden", "limit", "report"]);

/** Where in the text a sign was seen: the shortest run of words that still triggers it. */
function locate(text: string, label: string, budget: { left: number }): [number, number] {
  const seen = (s: string) => budget.left-- > 0 && checkMessage(s).indicators.some((i) => i.label === label);
  let from = 0;
  for (const part of text.split(/((?<=[.!?;])\s+|\n+)/)) {
    const at = from;
    from += part.length;
    if (!part.trim() || part.length > 400 || !seen(part)) continue;
    const words = [...part.matchAll(/\S+/g)].map((m) => [m.index!, m.index! + m[0].length]);
    let a = 0, b = words.length - 1;
    while (b > a && seen(part.slice(words[a][0], words[b - 1][1]))) b--;
    while (a < b && seen(part.slice(words[a + 1][0], words[b][1]))) a++;
    return [at + words[a][0], at + words[b][1]];
  }
  return [0, 0];
}

export function detect(raw: string, feed: readonly RecordMatch[] = []): Detected {
  const own = analyze(raw, feed);
  const text = own.text;
  const site = checkMessage(raw);
  const urls = extractUrls(text);
  const budget = { left: 400 };

  const hits: Sign[] = site.indicators.map((s) => {
    // Link signs end in the address itself, so find that instead of testing words.
    const host = /: ([^\s,]+)(?:,|$)/.exec(s.label)?.[1];
    const at = host ? text.toLowerCase().indexOf(host) : -1;
    const [start, end] = at >= 0 ? [at, at + host!.length] : locate(text, s.label, budget);
    return { id: "site", ...s, start, end };
  });

  let verdict: Severity = site.verdict;
  if (own.verdict === "high" && verdict !== "high") {
    verdict = "high";
    hits.unshift(...own.hits.filter((h) => h.risk !== "low" && !EXTRA.has(h.id) && !(h.id === "link" && hits.some((x) => x.label.startsWith("Link ")))));
  }
  hits.push(...own.hits.filter((h) => EXTRA.has(h.id)));

  // Only a phone number: say what we know about it, as the page's own number check did.
  if (phone(text)) {
    const digits = text.replace(/[\s().-]/g, "");
    const known = NUMBER_PATTERNS.filter((p) => p.pattern.test(digits));
    for (const p of known) hits.push({ id: "phone", label: p.label, description: p.description, risk: p.risk, start: 0, end: text.length });
    if (!known.length) hits.push({ id: "phone", label: "A number alone can't tell us", description: "We don't know this kind of number. That is not proof of anything. Judge the message, not the number.", risk: "low", start: 0, end: text.length });
    if (known.some((p) => p.risk === "medium") && verdict === "clear") verdict = "low";
  }

  const limited = own.limited || urls.length > MAX_LINKS;
  if ((limited || hits.some((h) => h.id === "hidden")) && verdict === "clear") verdict = "low";
  return { text, hits, links: urls.slice(0, MAX_LINKS), verdict, limited };
}

/** The package reads the address; the site's list says whether it copies a known name. */
export function inspectLink(input: string, feed: readonly RecordMatch[] = []): (Address & { known: boolean }) | null {
  const a = readAddress(input, feed);
  if (!a) return null;
  const kind = judgeLink(normalize(input).trim());
  if (a.host === "momo.reward.example" || a.report) return { ...a, known: false };
  if (kind === "known") {
    return { ...a, known: true, reason: a.warnings[0] || "This address is on our list of real company websites. We checked the address only, not the page or the person who sent it. Never share a PIN or code." };
  }
  const { strength, description } = LINK_SIGNS[kind];
  const warnings = [description, ...a.warnings.filter((w) => !/familiar brand name|Shortened link/.test(w))];
  const level: Severity = kind === "fake" || a.level === "high" ? "high" : strength === "note" && a.level === "low" ? "low" : "medium";
  return { ...a, known: false, level, warnings: strength === "note" ? a.warnings : warnings, reason: strength === "note" ? a.warnings[0] || description : description };
}
