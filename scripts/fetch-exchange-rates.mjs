// Prebuild: bake today's exchange rates (1 US dollar = X) into src/data/exchangeRates.json.
// src/lib/currencies.ts reads it, so every tool that turns dollars into cedis (AdSense,
// creator earnings, freelance rate, loan, meeting cost, subscriptions...) uses a rate at
// most a day old (the site builds daily and on every deploy).
//
// Two free sources, no keys:
//   A  open.er-api.com (the Currency Converter uses it in the browser too)
//   B  fawazahmed0 currency-api (jsDelivr, with its Cloudflare mirror as a backup)
// A rate is used only when both sources agree within 5%. If only one source answers, its
// rate is used only if it is within half to double the committed rate (a wide sanity
// check; it does not depend on earlier builds, which are never saved back to git).
// Anything else keeps the committed rate and is logged. If nothing answers, the committed
// file is KEPT. Never exits non-zero.
//
// Run on its own: node scripts/fetch-exchange-rates.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const FILE = "src/data/exchangeRates.json";
const CODES = ["EUR", "GBP", "GHS", "NGN", "KES", "ZAR", "INR", "JPY", "CNY", "CAD", "AUD", "CHF", "AED", "BRL", "XOF"];
const AGREE = 0.05;
const TIMEOUT_MS = 10000;
const log = (m) => console.log(`[fetch-exchange-rates] ${m}`);

async function getJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function sourceA() {
  const d = await getJson("https://open.er-api.com/v6/latest/USD");
  if (!d || d.result !== "success" || typeof d.rates !== "object") throw new Error("unexpected answer");
  const day = new Date((d.time_last_update_unix || Date.now() / 1000) * 1000).toISOString().slice(0, 10);
  return { day, get: (code) => Number(d.rates[code]) };
}

async function sourceB() {
  let d;
  try {
    d = await getJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json");
  } catch {
    d = await getJson("https://latest.currency-api.pages.dev/v1/currencies/usd.json");
  }
  if (!d || typeof d.usd !== "object") throw new Error("unexpected answer");
  return { day: String(d.date || ""), get: (code) => Number(d.usd[code.toLowerCase()]) };
}

const good = (n) => Number.isFinite(n) && n > 0;

async function run() {
  const committed = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { rates: {} };
  const [a, b] = await Promise.all([
    sourceA().catch((e) => { log(`source A failed: ${e.message || e}`); return null; }),
    sourceB().catch((e) => { log(`source B failed: ${e.message || e}`); return null; }),
  ]);
  if (!a && !b) { log("no source answered. KEPT the committed file."); return; }

  const rates = {};
  const kept = [];
  for (const code of CODES) {
    const before = Number(committed.rates?.[code]);
    const ra = a ? a.get(code) : NaN;
    const rb = b ? b.get(code) : NaN;
    let pick = NaN;
    if (good(ra) && good(rb)) {
      if (Math.abs(ra - rb) / rb <= AGREE) pick = ra;
      else kept.push(`${code} (sources disagree: ${ra} vs ${rb})`);
    } else {
      const one = good(ra) ? ra : rb;
      if (good(one) && (!good(before) || (one >= before / 2 && one <= before * 2))) pick = one;
      else kept.push(`${code} (one source only: ${one})`);
    }
    if (good(pick)) rates[code] = Math.round(pick * 10000) / 10000;
    else if (good(before)) rates[code] = before;
  }

  const updated = (a && a.day) || (b && b.day) || new Date().toISOString().slice(0, 10);
  const out = { updated, source: [a && "open.er-api.com", b && "currency-api"].filter(Boolean).join(" + "), base: "USD", rates };
  const text = JSON.stringify(out, null, 1) + "\n";
  if (kept.length) log(`KEPT the committed rate for: ${kept.join("; ")}`);
  if (existsSync(FILE) && readFileSync(FILE, "utf8").replace(/\r\n/g, "\n") === text) { log(`unchanged (${updated}).`); return; }
  writeFileSync(FILE, text);
  log(`UPDATED ${FILE} (${updated}, 1 USD = ${rates.GHS} GHS).`);
}

run().catch((e) => log(`unexpected error (${e && e.message}). KEPT the committed file.`)).finally(() => process.exit(0));
