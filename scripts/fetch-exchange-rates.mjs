// Prebuild: bake today's exchange rates (1 US dollar = X) into src/data/exchangeRates.json.
// src/lib/currencies.ts reads it, so every tool that turns dollars into cedis (AdSense,
// creator earnings, freelance rate, loan, meeting cost, subscriptions...) uses a rate at
// most a day old (the site builds daily and on every deploy).
//
// Source: open.er-api.com (free, no key; the Currency Converter uses it in the browser too).
// Safety: if the source can't be reached or answers badly, the committed file is KEPT.
// A single rate that moved more than 40% since the last file is ignored (kept as before),
// so one bad number can never put a silly price on the site. Never exits non-zero.
//
// Run on its own: node scripts/fetch-exchange-rates.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const FILE = "src/data/exchangeRates.json";
const CODES = ["EUR", "GBP", "GHS", "NGN", "KES", "ZAR", "INR", "JPY", "CNY", "CAD", "AUD", "CHF", "AED", "BRL", "XOF"];
const MAX_MOVE = 0.4;
const TIMEOUT_MS = 10000;
const log = (m) => console.log(`[fetch-exchange-rates] ${m}`);

async function run() {
  const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : { rates: {} };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: ctrl.signal });
    if (!res.ok) { log(`HTTP ${res.status}. KEPT the committed file.`); return; }
    const data = await res.json();
    if (!data || data.result !== "success" || typeof data.rates !== "object") { log("unexpected answer. KEPT the committed file."); return; }
    const rates = {};
    const ignored = [];
    for (const code of CODES) {
      const now = Number(data.rates[code]);
      const before = Number(old.rates?.[code]);
      if (!Number.isFinite(now) || now <= 0) {
        if (before > 0) rates[code] = before;
        ignored.push(`${code} (missing)`);
      } else if (before > 0 && Math.abs(now - before) / before > MAX_MOVE) {
        rates[code] = before;
        ignored.push(`${code} (${before} -> ${now})`);
      } else {
        rates[code] = Math.round(now * 10000) / 10000;
      }
    }
    const updated = new Date((data.time_last_update_unix || Date.now() / 1000) * 1000).toISOString().slice(0, 10);
    const out = { updated, source: "open.er-api.com", base: "USD", rates };
    const text = JSON.stringify(out, null, 1) + "\n";
    if (ignored.length) log(`ignored: ${ignored.join(", ")}`);
    if (existsSync(FILE) && readFileSync(FILE, "utf8").replace(/\r\n/g, "\n") === text) { log(`unchanged (${updated}).`); return; }
    writeFileSync(FILE, text);
    log(`UPDATED ${FILE} (${updated}, 1 USD = ${rates.GHS} GHS).`);
  } catch (e) {
    log(`${e && e.name === "AbortError" ? "timed out" : e && e.message ? e.message : e}. KEPT the committed file.`);
  } finally {
    clearTimeout(timer);
  }
}

run().catch((e) => log(`unexpected error (${e && e.message}). KEPT the committed file.`)).finally(() => process.exit(0));
