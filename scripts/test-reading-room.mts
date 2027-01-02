// Rules of the homepage Reading Room (src/lib/readingRoom.ts). Run: npx tsx scripts/test-reading-room.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { accraDay, choosePages, concise, dateLabel, editionTheme, fillPages, headlinesFrom, latestEdition, radioRows, toRoomGuide, type GuideRow, type RoomEdition } from "../src/lib/readingRoom";

let passed = 0;
const ok = (name: string, fn: () => void) => { fn(); passed++; console.log("ok  ", name); };
const CATS = ["Security", "How-To", "AI Tech", "Phones", "Gaming", "Career in Tech", "Remote Work", "Productivity", "Green Tech"];
const T0 = Date.parse("2027-01-10T12:00:00Z"), DAY = 86400000;
const make = (n: number): GuideRow[] => Array.from({ length: n }, (_, i) => ({
  slug: `guide-${i}`, category: CATS[i % CATS.length], created_at: new Date(T0 - (i + 1) * DAY).toISOString(), views: (i * 37) % 101, is_featured: i % 20 === 7, tags: [],
}));
const slugs = (p: GuideRow[][]) => p.flat().map((g) => g.slug);

ok("0 to 30 guides: never a repeat, never more than 18, at most 3 a page, full pages first", () => {
  for (let n = 0; n <= 30; n++) {
    const p = choosePages(make(n), T0), s = slugs(p);
    assert.equal(s.length, Math.min(n, 18), `n=${n}`);
    assert.equal(new Set(s).size, s.length);
    p.slice(0, -1).forEach((x) => assert.equal(x.length, 3));
  }
});
ok("page 1 is the three newest", () => assert.deepEqual(choosePages(make(200), T0)[0].map((g) => g.slug), ["guide-0", "guide-1", "guide-2"]));
ok("page 2 is starred guides", () => assert.ok(choosePages(make(200), T0)[1].every((g) => g.is_featured)));
ok("no stars: page 2 is the most read", () => {
  const rows = make(200).map((g) => ({ ...g, is_featured: false }));
  const p = choosePages(rows, T0), top = Math.min(...p[1].map((g) => g.views!));
  assert.ok(top >= 99, String(top));
});
ok("pages 3 to 5 are how-to/remote, security, AI/productivity/careers", () => {
  const p = choosePages(make(200), T0);
  assert.ok(p[2].every((g) => ["How-To", "Remote Work"].includes(g.category)));
  assert.ok(p[3].every((g) => g.category === "Security"));
  assert.ok(p[4].every((g) => ["AI Tech", "Productivity", "Career in Tech"].includes(g.category)));
});
ok("every guide gets a turn", () => {
  const rows = make(219), seen = new Set<string>();
  for (let d = 0; d < 219; d++) slugs(choosePages(rows, T0 + d * DAY)).forEach((s) => seen.add(s));
  assert.equal(seen.size, 219);
});
ok("same day, same choice; next Ghana day, a different one", () => {
  const rows = make(200);
  assert.deepEqual(slugs(choosePages(rows, Date.parse("2027-01-10T00:00:00Z"))), slugs(choosePages(rows, Date.parse("2027-01-10T23:59:59Z"))));
  assert.notDeepEqual(slugs(choosePages(rows, Date.parse("2027-01-10T23:59:59Z"))), slugs(choosePages(rows, Date.parse("2027-01-11T00:00:00Z"))));
  assert.equal(accraDay(Date.parse("2027-01-10T23:59:59Z")), "2027-01-10");
});
ok("a brand-new topic leads at once; a future date and a repeat are left out", () => {
  const rows = [...make(50), { ...make(1)[0], slug: "new", category: "Space", created_at: new Date(T0 - 1).toISOString() }, { ...make(1)[0], slug: "later", created_at: new Date(T0 + 1000).toISOString() }, make(1)[0]];
  const s = slugs(choosePages(rows, T0));
  assert.equal(s[0], "new");
  assert.ok(!s.includes("later"));
  assert.equal(new Set(s).size, 18);
});
ok("December visitor guides rest after 5 January", () => {
  const rows = make(60); rows[0].tags = ["December in GH"];
  assert.ok(!slugs(choosePages(rows, T0)).includes("guide-0"));
  const d = rows.map((g) => ({ ...g, created_at: "2026-12-01T00:00:00Z" }));
  assert.ok(choosePages(d, Date.parse("2026-12-20T00:00:00Z")).flat().length === 18);
});
ok("a guide taken down between the two reads drops out", () => {
  const p = choosePages(make(6), T0);
  const g = (slug: string) => toRoomGuide({ slug, title: slug, category: "x" })!;
  const f = fillPages(p, slugs(p).filter((s) => s !== "guide-1").map(g));
  assert.deepEqual(f.map((x) => x.length), [2, 3]);
  assert.deepEqual(fillPages(p, []), []);
});
ok("unsafe rows are refused or cleaned", () => {
  assert.equal(toRoomGuide({ slug: "../x", title: "a" }), null);
  assert.equal(toRoomGuide({ slug: "a", title: " " }), null);
  assert.equal(toRoomGuide({ slug: "a", title: "a", cover_image: "javascript:alert(1)" })!.cover_image, null);
  assert.equal(toRoomGuide({ slug: "a", title: "a", cover_image: "//evil.example/x" })!.cover_image, null);
  assert.equal(toRoomGuide({ slug: "a", title: "a", cover_image: "/images/a.webp", read_time_minutes: "7" })!.read_time_minutes, 7);
});

const ed = (slug: string, at: string): RoomEdition => ({ id: slug, slug, title: slug, created_at: at });
ok("the newest edition of either station, across midnight, 5am and 6pm, with days missing", () => {
  const w = [ed("w2", "2027-01-02T05:01:28Z"), ed("w1", "2026-12-31T05:01:00Z")], a = [ed("a1", "2027-01-01T18:01:43Z"), ed("a0", "2026-12-31T18:01:00Z")];
  const at = (t: string) => latestEdition({ world: w.filter((e) => e.created_at <= t), africa: a.filter((e) => e.created_at <= t) });
  assert.equal(at("2027-01-01T05:30:00Z")!.edition.slug, "a0"); // no World edition on 1 January
  assert.equal(at("2027-01-02T00:30:00Z")!.edition.slug, "a1");
  assert.equal(at("2027-01-02T05:30:00Z")!.edition.slug, "w2");
  assert.equal(latestEdition({ world: [], africa: a })!.station, "africa");
  assert.equal(latestEdition({ world: [], africa: [] }), null);
});
ok("headlines are the edition's own, as plain text", () => {
  assert.deepEqual(headlinesFrom('<p>x</p><h3 class="a">A &amp; B&#39;s <em>big</em>\n day</h3><p>y</p><H3></H3><h3>GH&#8373;5 &lt;now&gt;</h3>'), ["A & B's big day", "GH₵5 <now>"]);
  assert.deepEqual(headlinesFrom(null), []);
});
ok("short titles only ever use the title's own words", () => {
  assert.equal(concise("Ghana's One Million Coders Programme: The Promise"), "Ghana's One Million Coders Programme");
  assert.equal(concise("How to Link Your Ghana Card (2026 Rules)"), "How to Link Your Ghana Card");
  assert.equal(concise("SIM: a guide to eSIM"), "SIM: a guide to eSIM");
  for (const g of JSON.parse(readFileSync("src/data/featured-guides.json", "utf8"))) assert.ok(g.title.startsWith(concise(g.title)));
});
ok("dates, names and rows", () => {
  assert.equal(dateLabel("2027-01-02T05:01:28.00657+00:00"), "2 Jan 2027");
  assert.equal(editionTheme("The Rundown - January 2: Privacy Breaches & Bold New Rules"), "Privacy Breaches & Bold New Rules");
  assert.equal(editionTheme("The Rundown: Ghana & Africa - January 1: 5G, Crypto"), "5G, Crypto");
  for (const n of [0, 1, 3, 4, 8, 27]) assert.equal(radioRows(n, 0).length, Math.min(n, 4));
  assert.deepEqual(radioRows(5, 3), [3, 4, 0, 1]);
  assert.deepEqual(radioRows(5, -1), [4, 0, 1, 2]);
});
console.log(`${passed} passed`);
