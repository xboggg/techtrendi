// Checks what the new checker answers: the package's rules joined to the site's own detector.
// Run: npx tsx scripts/test-safety-checker.mjs   (the site's detector: scripts/test-scam-patterns.mjs)
import { readFileSync } from "node:fs";
import { detect, inspectLink } from "../src/components/safety-checker/detect.ts";
import { checkMessage } from "../src/lib/scamPatterns.ts";

let fail = 0, n = 0;
const ok = (good, what) => { n++; if (!good) { fail++; console.log("FAIL", what); } };
const list = (file, start, end) => { const s = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r/g, ""); const i = s.indexOf(start) + start.length; return new Function("return " + s.slice(i, s.indexOf(end, i) + end.length - 1))(); };

// 1. Every message the site's own test uses: never weaker than the live checker, no new false alarms.
const own = (name) => list("./test-scam-patterns.mjs", `const ${name} = `, "\n];").map((x) => (Array.isArray(x) ? x[1] : x));
const rank = { clear: 0, low: 1, medium: 2, high: 3 };
for (const m of [...own("scams"), ...own("scamsMore")]) { const v = detect(m).verdict; ok(rank[v] >= 2 && rank[v] >= rank[checkMessage(m).verdict], `scam ${v}: ${m}`); }
for (const m of [...own("legit"), ...own("legitMore")]) ok(rank[detect(m).verdict] < 2, `honest ${detect(m).verdict}: ${m}`);

// 2. The package's own messages.
const pack = list("../src/components/safety-checker/check.mjs", "Object.entries(", "\n})");
for (const m of pack.high) ok(detect(m).verdict === "high", `package scam ${detect(m).verdict}: ${m}`);
for (const m of pack.ordinary) ok(rank[detect(m).verdict] < 2, `package honest ${detect(m).verdict}: ${m}`);

// 3. Marks point at real text, and every scam gives a reason.
for (const m of [...own("scams"), ...own("scamsMore"), ...pack.high]) {
  const r = detect(m);
  ok(r.hits.length > 0 && r.hits.every((h) => h.start >= 0 && h.end >= h.start && h.end <= r.text.length), `marks: ${m}`);
}
const marked = [...own("scams"), ...own("scamsMore")].filter((m) => detect(m).hits.some((h) => h.end > h.start)).length;
console.log(`scam messages with a highlighted part: ${marked}/${own("scams").length + own("scamsMore").length}`);

// 4. Link Inspector.
for (const [u, level] of [["https://momo.reward.example/claim", "high"], ["mtn-gift.xyz", "high"], ["https://mtn.com.gh.claim-prize.top/win", "high"], ["goldbodgovgh.store", "high"],
  ["bit.ly/abc", "medium"], ["https://free-data.ru/gh", "medium"], ["https://forms.gle/x", "medium"], ["https://kofiandama.com", "low"], ["https://www.gcbbank.com.gh", "low"], ["hxxps://mtn-gift[.]xyz", "high"]]) {
  ok(inspectLink(u)?.level === level, `link ${u}: ${inspectLink(u)?.level}, wanted ${level}`);
}
for (const u of ["javascript:alert(1)", "two words", "", "localhost"]) ok(inspectLink(u) === null, `not a link: ${u}`);
ok(!/safe\b/i.test(JSON.stringify(inspectLink("https://www.gcbbank.com.gh"))), "never says safe");

// 5. Numbers, limits.
ok(detect("0244000000").hits.some((h) => /Ordinary Ghana mobile/.test(h.label)) && rank[detect("0244000000").verdict] < 2, "Ghana number");
ok(detect("+447911123456").verdict === "low", "UK number");
ok(detect("X".repeat(6001)).limited, "limit");
const t = Date.now(); detect(("Send your PIN to claim GHS 500 prize now at bit.ly/x urgent ").repeat(100)); const ms = Date.now() - t;
ok(ms < 1500, `longest message took ${ms} ms`);
console.log(`longest message: ${ms} ms\nchecks: ${n}, failures: ${fail}`);
process.exit(fail ? 1 : 0);
