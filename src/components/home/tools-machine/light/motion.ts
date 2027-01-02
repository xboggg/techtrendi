// How the toolbox moves: the clasps let go, the lid swings up, the tools lift out and settle.
// Timings are the approved ones from the owner's design package.
import type { Motion } from "../motion";

const EASE = "cubic-bezier(.22,.7,.24,1)";
// The four moves that open the box. Closing plays the same ones backwards.
const HINGE = "cubic-bezier(.4,0,.28,1)", WALL_EASE = "cubic-bezier(.5,0,.2,1)";
const LID: Keyframe[] = [
  { transform: "translateY(75.5%) scale(1.02,1.19)", offset: 0 }, { transform: "translateY(64%) scale(1.02,1.13)", offset: 0.19 },
  { transform: "translateY(36%) scale(1.01,.96)", offset: 0.48 }, { transform: "translateY(-1.7%) scale(1,1.01)", offset: 0.83 }, { transform: "none" },
];
const TRIM: Keyframe[] = [
  { clipPath: "inset(0 0 35% 0)", offset: 0 }, { clipPath: "inset(0 0 30% 0)", offset: 0.19 },
  { clipPath: "inset(0 0 16% 0)", offset: 0.48 }, { clipPath: "inset(0)", offset: 0.83 }, { clipPath: "inset(0)" },
];
const WALL: Keyframe[] = [{ transform: "scaleY(1)" }, { transform: "scaleY(1)", offset: 0.24 }, { transform: "scaleY(0)" }];
const FLOOR: Keyframe[] = [{ transform: "scale(1.02,1.25)" }, { transform: "none" }];

/** Tools that rest on the first frame of their own turn (public/home-tools/light-toolbox/rest), so nothing changes when they start or stop. */
export const RESTS = ["inv", "varb", "price", "contract", "reg", "track", "cv", "cover", "caption", "hash", "yt", "monet", "trivia", "sit", "fx", "life"];

/** Tools with a drawn full turn (96 frames), and how large their still picture sits in a 192px frame. */
export const TURN_SIZE: Record<string, number> = { tax: 215, pay: 211, salcmp: 194, rate: 193, ...Object.fromEntries(RESTS.map((key) => [key, 192])) };

type Sheet = { frames: ImageBitmap | null; request: AbortController; done?: Promise<void> };
const sheets = new Map<string, Sheet>();
// Sheets are unpacked in the background and kept unpacked: doing it while a tool turns makes the turn skip.
// Each open sheet takes about 14 MB of memory, so only this page and the next are kept; the browser's own cache has the rest.
const KEEP = 8;

type Connection = { saveData?: boolean; effectiveType?: string };
const connection = () => (navigator as Navigator & { connection?: Connection }).connection;

/** Fetches a tool's turn frames. Without them the tool simply lifts and settles. */
export function loadTurn(key: string) {
  if (!TURN_SIZE[key] || connection()?.saveData) return;
  const have = sheets.get(key);
  if (have) { sheets.delete(key); sheets.set(key, have); return; } // used again: now the newest
  const sheet: Sheet = { frames: null, request: new AbortController() };
  sheets.set(key, sheet);
  sheet.done = fetch(`/home-tools/light-toolbox/turns/${key}.webp`, { signal: sheet.request.signal })
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
    .then((file) => createImageBitmap(file))
    .then((frames) => { if (sheets.get(key) === sheet) sheet.frames = frames; else frames.close(); })
    .catch(() => { if (sheets.get(key) === sheet) sheets.delete(key); });
  for (const [old, { frames, request }] of sheets) {
    if (sheets.size <= KEEP) break;
    sheets.delete(old);
    request.abort(); // stops a download nobody is waiting for any more
    frames?.close();
  }
}

/** Gets the coming page's pictures ready as soon as this page has its own, so those tools can turn too. Not on slow or data-saving connections. */
export async function loadAhead(now: string[], coming: string[], wanted: () => boolean) {
  const net = connection();
  if (net?.saveData || (net?.effectiveType && net.effectiveType !== "4g")) return;
  await Promise.all(now.map((key) => sheets.get(key)?.done));
  if (!wanted()) return;
  coming.forEach((key) => {
    loadTurn(key);
    if (RESTS.includes(key)) new Image().src = `/home-tools/light-toolbox/rest/${key}.webp`;
  });
}

/** Draws the turn over the still picture. `progress` gives 0 to 1, below 0 to wait, or null to stop. */
function spin(art: HTMLElement, progress: () => number | null): () => void {
  const key = art.dataset.art || "";
  let canvas: HTMLCanvasElement | null = null, raf = 0, drawn = -1, late = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    canvas?.remove();
    canvas = null;
    delete art.dataset.turning;
  };
  const tick = () => {
    const now = progress();
    if (now === null || now >= 1 || !art.isConnected) { stop(); return; }
    // Frames that arrive a little late still turn, a bit faster; too late and the tool just lifts and settles.
    const ready = canvas || sheets.get(key)?.frames;
    if (now > 0.45 && !ready) { stop(); return; }
    if (now >= 0 && ready) {
      if (!canvas) late = now;
      const p = (now - late) / (1 - late);
      const frames = sheets.get(key)?.frames, still = art.querySelector("img");
      if (!canvas) {
        if (!still?.naturalWidth) { stop(); return; }
        canvas = document.createElement("canvas");
        canvas.width = canvas.height = 192;
      }
      const pen = canvas.getContext("2d");
      if (!pen || !frames || !still) { stop(); return; }
      const frame = Math.round(96 * (p * p * (3 - 2 * p))) % 96;
      if (frame !== drawn) {
        // The first and last four frames melt into the detailed still picture.
        const blend = Math.min(1, Math.min(frame, 96 - frame) / 4), size = TURN_SIZE[key];
        pen.clearRect(0, 0, 192, 192);
        if (blend) { pen.globalAlpha = blend; pen.drawImage(frames, 192 * (frame % 12), 192 * Math.floor(frame / 12), 192, 192, 0, 0, 192, 192); }
        if (blend < 1) { pen.globalAlpha = 1 - blend; pen.drawImage(still, (192 - size) / 2, (192 - size) / 2, size, size); }
        pen.globalAlpha = 1;
        drawn = frame;
      }
      if (!canvas.isConnected) { art.append(canvas); art.dataset.turning = ""; }
    }
    raf = requestAnimationFrame(tick);
  };
  tick();
  return stop;
}

/** Nothing is chosen any more: the tools leave, the lid comes down and the clasps snap to. */
export function playShut(root: HTMLElement, old: HTMLElement | null): Motion | null {
  const one = (s: string) => root.querySelector<HTMLElement>(s);
  const lid = one(".tl-lid");
  if (!lid?.animate) return null;
  const animations: Animation[] = [];
  // 1720 ms is when the lid is fully up in the opening; everything is mirrored from there, a little quicker.
  const back = (el: Element | null, frames: Keyframe[], duration: number, delay: number, easing = EASE) => {
    if (el) animations.push(el.animate(frames, { duration: duration * 0.8, delay: 140 + (1720 - delay - duration) * 0.8, easing, direction: "reverse", fill: "backwards" }));
  };
  back(lid, LID, 990, 730, HINGE);
  back(lid.querySelector("img"), TRIM, 990, 730, HINGE);
  back(one(".tl-wall"), WALL, 680, 780, WALL_EASE);
  back(one(".tl-floor"), FLOOR, 920, 680);
  lid.querySelectorAll(".tl-lock i").forEach((lever, i) => {
    animations.push(lever.animate(
      [{ transform: "rotateX(-18deg)" }, { transform: "rotateX(-58deg)", offset: 0.5 }, { transform: "rotateX(0deg)" }],
      { duration: 520, delay: 620 + i * 55, easing: "ease-in-out", fill: "backwards" },
    ));
  });
  const gone = old?.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-9%)" }], { duration: 165, easing: EASE, fill: "both" });
  if (gone) animations.push(gone);
  return {
    animations, light: true, gone: gone?.finished,
    cancel: () => animations.forEach((a) => a.cancel()),
    done: Promise.allSettled(animations.map((a) => a.finished)),
  };
}

/** The box stays hidden until its own pictures are here (4 seconds at most). Null when they already are. */
export function boxLoading(root: HTMLElement): Promise<void> | null {
  const parts = [...root.querySelectorAll<HTMLImageElement>(".tl-tray img, .tl-lid img")];
  if (parts.every((img) => img.complete)) return null;
  root.dataset.tlWait = "";
  return Promise.race([
    Promise.allSettled(parts.map((img) => img.decode())),
    new Promise((done) => { setTimeout(done, 4000); }),
  ]).then(() => { delete root.dataset.tlWait; });
}

/** The pictures of the four tools on show are here (3 seconds at most). */
export function toolsReady(root: HTMLElement): Promise<unknown> {
  const parts = [...root.querySelectorAll<HTMLImageElement>(".tl-box img, .tm-batch:not(.tm-old) .tl-art img")];
  parts.forEach((img) => { img.loading = "eager"; });
  return Promise.race([
    Promise.allSettled(parts.map((img) => img.decode())),
    new Promise((done) => { setTimeout(done, 3000); }),
  ]);
}

/** A mouse resting on a tool turns it once. */
export function hoverTurn(tile: HTMLElement): (() => void) | null {
  const art = tile.querySelector<HTMLElement>(".tl-turns");
  if (!art || "turning" in art.dataset) return null;
  loadTurn(art.dataset.art || "");
  const from = performance.now();
  return spin(art, () => Math.max(0, performance.now() - from) / 1470);
}

/** `opening` plays the whole box; otherwise `old` is the page going out and only the tools change. */
export function playLight(root: HTMLElement, old: HTMLElement | null, opening: boolean): Motion | null {
  const one = (s: string) => root.querySelector<HTMLElement>(s);
  const fresh = one(".tm-batch:not(.tm-old)"), lid = one(".tl-lid");
  if (!fresh || !lid?.animate) return null;
  const animations: Animation[] = [], turns: (() => () => void)[] = [];
  let stops: (() => void)[] = [];
  const move = (el: Element | null | undefined, frames: Keyframe[], duration: number, delay = 0, easing = EASE, fill: FillMode = "backwards") => {
    const a = el ? el.animate(frames, { duration, delay, easing, fill }) : null;
    if (a) animations.push(a);
    return a;
  };

  if (opening) {
    move(one(".tl-wall"), WALL, 680, 780, WALL_EASE);
    move(one(".tl-floor"), FLOOR, 920, 680);
    move(lid, LID, 990, 730, HINGE);
    // Only the lid's picture is trimmed, never the clasps.
    move(lid.querySelector("img"), TRIM, 990, 730, HINGE);
    lid.querySelectorAll(".tl-lock i").forEach((lever, i) => {
      const s = i ? 1 : -1;
      move(lever, [
        { transform: "rotateX(0deg)" }, { transform: "rotateX(-65deg)", offset: 0.17 }, { transform: `rotateX(-28deg) rotate(${s * 6}deg)`, offset: 0.37 },
        { transform: `rotateX(-43deg) rotate(${-s * 4}deg)`, offset: 0.6 }, { transform: `rotateX(-10deg) rotate(${s * 3}deg)`, offset: 0.78 },
        { transform: "rotateX(-24deg)", offset: 0.9 }, { transform: "rotateX(-18deg)" },
      ], 1450, 385 + i * 55, "ease-in-out");
    });
    move(one(".tl-gleam i"), [{ transform: "translateX(-110%)" }, { transform: "translateX(110%)" }], 1000, 1100, "ease");
  }

  const gone = old && !opening
    ? move(old, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-9%)" }], 165, 0, EASE, "both")
    : null;

  fresh.querySelectorAll<HTMLElement>(".tm-shelf > *").forEach((tile, i) => {
    const art = tile.querySelector<HTMLElement>(".tl-art"), shadow = tile.querySelector(".tl-shadow");
    if (!art) return;
    const delay = opening ? 1390 + i * 110 : 175 + i * 50;
    if (art.classList.contains("tl-turns")) {
      loadTurn(art.dataset.art || "");
      const length = opening ? 2820 : 2190;
      const lift = move(art, [
        { opacity: 0, transform: "translateY(-1%) scale(.86)" }, { opacity: 1, transform: "translateY(-53%) scale(1.06)", offset: 0.115 },
        { opacity: 1, transform: "translateY(-54%) scale(1.06)", offset: 0.79 }, { transform: "translateY(1%) scale(.99)", offset: 0.94 },
        { transform: "translateY(-2%)", offset: 0.97 }, { transform: "none" },
      ], length, delay, "ease-in-out");
      move(shadow, [{ opacity: 0 }, { opacity: 0.34, transform: "scale(.62)", offset: 0.2 }, { opacity: 0.36, transform: "scale(.66)", offset: 0.79 }, { opacity: 1, transform: "none" }], length, delay);
      if (lift) turns.push(() => spin(art, () => (lift.playState === "running" ? (Number(lift.currentTime || 0) - delay - 570) / (length - 1230) : null)));
    } else {
      move(art, [
        { opacity: 0, transform: "translateY(-14%) scale(.72) rotate(-6deg)" }, { opacity: 1, transform: "translateY(-48%) scale(1.04) rotate(3deg)", offset: 0.35 },
        { opacity: 1, transform: "translateY(-46%) scale(1.04) rotate(2deg)", offset: 0.48 }, { transform: "translateY(1%) scale(.99)", offset: 0.81 },
        { transform: "translateY(-2%)", offset: 0.9 }, { transform: "none" },
      ], opening ? 950 : 490, delay, "ease-in-out");
      move(shadow, [{ opacity: 0, transform: "scale(.45)" }, { opacity: 1, transform: "none" }], opening ? 700 : 360, delay);
    }
    move(tile.querySelector(".tl-plate"), [{ opacity: 0 }, { opacity: 1 }], 235, opening ? 1350 : delay);
    const dot = tile.querySelector(".tm-dot");
    if (dot) move(dot, [{ opacity: 0 }, { opacity: 1 }], 235, opening ? 1350 : delay);
  });

  return {
    animations,
    light: true,
    start: () => { stops.forEach((s) => s()); stops = turns.map((t) => t()); },
    cancel: () => { stops.forEach((s) => s()); stops = []; animations.forEach((a) => a.cancel()); },
    gone: gone?.finished,
    done: Promise.allSettled(animations.map((a) => a.finished)),
  };
}
