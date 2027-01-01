// Creepy Tech artwork mapping: npx tsx scripts/test-creepy-art.mts
import { existsSync, readFileSync } from "node:fs";
import map from "../src/data/creepyArt.json";
import inventory from "../src/data/creepyArtInventory.json";
import { artChoices, artUrl, categoryArt, isArtKey, needsArt, spriteOf } from "../src/lib/creepyArt";

let passed = 0, failed = 0;
const ok = (name: string, good: boolean) => { if (good) passed++; else { failed++; console.log("FAIL", name); } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const file = (name: string) => `public/creepy-art/${name}.webp`;
const webpWithAlpha = (name: string) => {
  const b = readFileSync(file(name));
  return b.toString("latin1", 8, 12) === "WEBP" && b.toString("latin1", 12, 16) === "VP8X" && (b[20] & 0x10) !== 0;
};

for (const key of map.files) ok(`${key} picture is a transparent WebP`, existsSync(file(key)) && webpWithAlpha(key));
for (const s of ["dark", "light", "power", "glass", "desk", "clip"]) ok(`${s} picture`, existsSync(file(s)) && webpWithAlpha(s));
for (const a of inventory) ok(`${a.key} listed and usable`, isArtKey(a.key) && !!a.title && !!a.brief);
ok("inventory covers every key once", new Set(inventory.map((a) => a.key)).size === map.files.length + Object.keys(map.sprites).length);
ok("one picture per article", new Set(Object.values(map.posts)).size === Object.keys(map.posts).length);
for (const [id, key] of Object.entries(map.posts)) ok(`${id} → ${key}`, artChoices({ id, title: "", category: "" })[0] === key);
ok("sheet tiles are 0 to 9", same(Object.values(map.sprites).sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));

const [id, key] = Object.entries(map.posts)[20];
const post = { id, title: "T", category: "Kids & Tech" };
const fresh = { id: "new", title: "The Clipboard Spy", category: "Kids & Tech" };
ok("order: own, topic, universal", same(artChoices(post), [key, "F08", "F14"]));
ok("editor's choice first", same(artChoices(post, { post: { [id]: "A050" }, category: {} }), ["A050", key, "F08", "F14"]));
ok("invalid choice skipped", same(artChoices(post, { post: { [id]: "../x" }, category: { "Kids & Tech": "A999" } }), [key, "F08", "F14"]));
ok("topic choice", same(categoryArt("Kids & Tech", { post: {}, category: { "Kids & Tech": "A001" } }), ["A001", "F08", "F14"]));
ok("same title is not a match by itself", same(artChoices(fresh), ["F08", "F14"]) && needsArt(fresh));
ok("new topic gets the universal picture", same(artChoices({ id: "n", title: "x", category: "Drones" }), ["F14"]));
ok("odd names are safe", same(artChoices({ id: "constructor", title: "__proto__", category: "toString" }), ["F14"]) && !isArtKey("toString"));
ok("mapped article is not flagged", !needsArt(post));
ok("flag clears after a choice", !needsArt(fresh, { post: { new: "A001" }, category: {} }));
ok("sprites and files do not overlap", map.files.every((k) => spriteOf(k) === undefined));
ok("address", artUrl("F14").startsWith("/creepy-art/F14.webp?v="));
const css = readFileSync("src/components/creepy/creepy.css", "utf8");
const version = artUrl("x").split("?")[1];
ok("style sheet uses the same picture version", [...css.matchAll(/\.webp(\?v=\d+)?/g)].every((m) => m[1] === `?${version}`));
ok("picture folder is not a page address", !existsSync("public/creepy-tech"));
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
