// The homepage tools section: which tools show, their order, pages and saved choices.
// Run: npx tsx scripts/test-tools-machine.mts
import { existsSync, readFileSync } from "node:fs";
import { PERSONAS, START_ON, STORAGE_KEY, TOOLS } from "../src/components/home/TryToolSection";
import { matchTools, pageOf, PER_PAGE, savedChoices } from "../src/components/home/tools-machine/model";
import { allTools, getToolById } from "../src/data/tools";
import { BOX_IN_DARK, sectionCss } from "../src/components/home/tools-machine/look";

let failed = 0, done = 0;
const ok = (name: string, pass: boolean) => { done++; if (!pass) { failed++; console.log("FAIL", name); } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const match = (on: string[]) => matchTools(on, PERSONAS, TOOLS, getToolById);

ok("saved-choice key unchanged", STORAGE_KEY === "tt_home_who_v2");
ok("starting choices unchanged", same(START_ON, ["job", "creator", "life"]));

// All 64 combinations, against the list the original section draws.
for (let mask = 0; mask < 64; mask++) {
  const on = PERSONAS.filter((_, i) => mask & (1 << i)).map((p) => p.id);
  const got = match(on);
  const original = [...new Set(PERSONAS.filter((p) => on.includes(p.id)).flatMap((p) => p.tools))].map((k) => getToolById(TOOLS[k].id)).filter(Boolean);
  ok(`same tools and links as before: ${on}`, same(got.map((m) => [m.tool.id, m.tool.href]), original.map((t) => [t!.id, t!.href])));
  ok(`order of tapping does not matter: ${on}`, same(match([...on].reverse()).map((m) => m.key), got.map((m) => m.key)));
  ok(`no tool twice: ${on}`, new Set(got.map((m) => m.tool.id)).size === got.length);
  const walked: string[] = [];
  for (let p = 0; ; p++) {
    const v = pageOf(got.length, p);
    ok(`page size: ${on} p${p}`, v.end - v.start <= PER_PAGE && v.first === (p === 0));
    walked.push(...got.slice(v.start, v.end).map((m) => m.key));
    if (v.last) break;
  }
  ok(`pages cover every tool once: ${on}`, same(walked, got.map((m) => m.key)));
}

// Every shown tool is real and has its artwork in both themes.
const art = readFileSync("src/components/home/tools-machine/ToolsMachine.tsx", "utf8");
const lightBox = readFileSync("src/components/home/tools-machine/light/LightToolbox.tsx", "utf8");
const RESTING = ["inv", "varb", "price", "contract", "reg", "track", "cv", "cover", "caption", "hash", "yt", "monet", "trivia", "sit", "fx", "life"];
for (const key of RESTING) for (const dir of ["rest", "turns", "tools"]) ok(`${dir} picture: ${key}`, existsSync(`public/home-tools/light-toolbox/${dir}/${key}.webp`));
for (const part of ["desk", "desk-night", "lid", "tray", "lock", "turns/tax", "turns/pay", "turns/salcmp", "turns/rate"]) ok(`light toolbox part: ${part}`, existsSync(`public/home-tools/light-toolbox/${part}.webp`));
for (const rule of readFileSync("src/components/home/tools-machine/light/light-toolbox.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}@;]+)\{(?!\s*html)/g)) {
  ok(`light rule stays out of dark: ${rule[1].trim().slice(0, 60)}`, rule[1].trim().startsWith("(") || /^\s*html:not\(\.dark\) \.ttm/.test(rule[1]) || rule[1].trim().startsWith(".dark .ttm :is(.tl-box"));
}
// One switch picks the dark look; the vending machine's own rules must all be asleep while the toolbox is on.
const sheet = (f: string) => readFileSync(`src/components/home/tools-machine/${f}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const styles = sectionCss(sheet("tools-machine.css"), sheet("light/light-toolbox.css"), sheet("light/dark-toolbox.css"));
ok("toolbox in dark: machine rules asleep", !BOX_IN_DARK || !/(^|[^l])\.dark \.ttm(?!\.ttm)|:not\(\.dark\)/.test(styles));
for (const rule of sheet("light/dark-toolbox.css").matchAll(/([^{}]+)\{/g)) ok(`dark colours stay out of light: ${rule[1].trim().slice(0, 50)}`, rule[1].trim().startsWith("html.dark .ttm.ttm"));
for (const key of new Set(PERSONAS.flatMap((p) => p.tools))) {
  ok(`real tool: ${key}`, allTools.some((t) => t.id === TOOLS[key].id));
  for (const theme of ["light", "dark"]) ok(`artwork: ${theme}/${key}`, ["svg", "webp"].some((x) => existsSync(`public/home-tools/${theme}/${key}.${x}`)));
  ok(`light toolbox artwork: ${key}`, existsSync(`public/home-tools/light-toolbox/tools/${key}.webp`) && new RegExp(`"${key}"`).test(lightBox));
  ok(`short label: ${key}`, new RegExp(`\\b${key}: "`).test(art));
}

// Made-up lists: repeats, missing tools, bad links, a last page of one.
const picks = { a: { id: "1" }, b: { id: "2" }, c: { id: "1" }, d: { id: "gone" }, e: { id: "bad" } };
const find = (id: string) => ({ "1": { id: "1", title: "One", href: "/tools/one" }, "2": { id: "2", title: "Two", href: "/tools/two" }, bad: { id: "bad", title: "Bad", href: "https://x.example" } } as Record<string, { id: string; title: string; href: string }>)[id];
ok("repeats, missing tools and outside links are left out", same(matchTools(["g"], [{ id: "g", tools: ["a", "b", "c", "d", "e", "nokey"] }], picks, find).map((m) => m.key), ["a", "b"]));
ok("last page of one", same(pageOf(5, 1), { page: 1, start: 4, end: 5, first: false, last: true }));
ok("past the end comes back", pageOf(5, 9).page === 1);
ok("nothing chosen", same(pageOf(0, 3), { page: 0, start: 0, end: 0, first: true, last: true }));

const saved: [string | null, string[] | null][] = [
  [null, null], ["", null], ["{bad", null], ["{}", null], ["[]", null], ['["nobody",7]', null],
  ['["biz","nobody","biz"]', ["biz"]], ['["life","salary"]', ["life", "salary"]],
];
for (const [raw, want] of saved) ok(`saved ${raw}`, same(savedChoices(raw, PERSONAS), want));

console.log(`${done} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
