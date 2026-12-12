// Prebuild: bake the homepage guide cards (the 8 newest published articles, plus up to 3 that
// are starred "Feature on Homepage" in admin, the same lists src/pages/Index.tsx loads) into
// src/data/featured-guides.json, so the prerendered homepage shows the current guides and their
// pictures on first paint. Starred guides carry "is_featured": true; stars that are not among the
// 8 newest are added at the END, so the list stays newest-first (owner, 12 Dec 2026).
// Until 3 Nov 2026 this file was a hand-made copy from March whose pictures pointed to a
// storage bucket that no longer exists (broken images for Google and first-time visitors).
//
// Dates are left out ON PURPOSE: the cards show "x days ago", which would differ between
// the build day and the visitor's day and break hydration. The page re-reads the list in
// the browser and adds the dates then.
//
// Reads with the site's public (anon) key, which only sees published articles. If the
// server can't be reached, answers badly or returns nothing, the committed file is KEPT
// and the build carries on. Never exits non-zero.
//
// Run on its own: node scripts/fetch-featured-guides.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const FILE = "src/data/featured-guides.json";
const TIMEOUT_MS = 10000;
const log = (m) => console.log(`[fetch-featured-guides] ${m}`);

function env(name) {
  if (process.env[name]) return process.env[name];
  for (const f of [".env.production", ".env"]) {
    if (!existsSync(f)) continue;
    const line = readFileSync(f, "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
    if (line) return line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "");
  }
  return "";
}

const okSlug = (s) => typeof s === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);
const okUrl = (u) => typeof u === "string" && /^(\/|https:\/\/)[^\s"'()\\]+$/.test(u);
const str = (v) => (typeof v === "string" ? v : null);

async function run() {
  const url = env("VITE_SUPABASE_URL");
  const key = env("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key) { log("no Supabase URL/key in env. KEPT the committed file."); return; }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const cols = "select=id,title,slug,excerpt,category,cover_image,read_time_minutes&is_published=eq.true&order=created_at.desc";
    const get = (q) => fetch(`${url.replace(/\/$/, "")}/rest/v1/articles?${cols}&${q}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Accept-Profile": "techtrendi", Accept: "application/json" },
      signal: ctrl.signal,
    });
    const [res, starRes] = await Promise.all([get("limit=8"), get("is_featured=eq.true&limit=3")]);
    if (!res.ok) { log(`HTTP ${res.status}. KEPT the committed file.`); return; }
    const newest = await res.json();
    // Star lookup failed -> bake the newest guides without stars (the page re-reads the stars anyway).
    let starred = [];
    if (starRes.ok) starred = await starRes.json();
    else log(`stars: HTTP ${starRes.status}, baking without stars.`);
    const list = Array.isArray(newest) ? newest : [];
    const stars = Array.isArray(starred) ? starred.filter((r) => r && r.id !== undefined) : [];
    const starIds = new Set(stars.map((r) => String(r.id)));
    const shown = new Set(list.map((r) => r && String(r.id)));
    const rows = [...list, ...stars.filter((r) => !shown.has(String(r.id)))];
    const guides = rows.filter((r) => r && okSlug(r.slug) && typeof r.title === "string" && r.title).map((r) => ({
      id: String(r.id),
      title: r.title,
      slug: r.slug,
      excerpt: str(r.excerpt),
      category: str(r.category) ?? "",
      cover_image: okUrl(r.cover_image) ? r.cover_image : null,
      read_time_minutes: Number.isFinite(Number(r.read_time_minutes)) && r.read_time_minutes !== null ? Number(r.read_time_minutes) : null,
      ...(starIds.has(String(r.id)) ? { is_featured: true } : {}),
    }));
    if (!guides.length) { log("no published articles. KEPT the committed file."); return; }
    const text = JSON.stringify(guides, null, 1) + "\n";
    if (existsSync(FILE) && readFileSync(FILE, "utf8").replace(/\r\n/g, "\n") === text) { log(`${guides.length} guides, unchanged.`); return; }
    writeFileSync(FILE, text);
    log(`UPDATED ${FILE} (${guides.length} guides).`);
  } catch (e) {
    log(`${e && e.name === "AbortError" ? "timed out" : e && e.message ? e.message : e}. KEPT the committed file.`);
  } finally {
    clearTimeout(timer);
  }
}

run().catch((e) => log(`unexpected error (${e && e.message}). KEPT the committed file.`)).finally(() => process.exit(0));
