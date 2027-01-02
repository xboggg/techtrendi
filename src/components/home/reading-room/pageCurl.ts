// The magazine page: draws the three stories and the paper curl on a canvas. Ported from the approved
// Reading Room package (src/reader.js: card, surface, outline, corner, paint, settle); the numbers that
// shape the paper, shadows and timing are the package's own. The links under the canvas are real HTML.
import { concise, type RoomGuide } from "@/lib/readingRoom";

export interface CurlMode { phone: boolean; dark: boolean }
type Rect = readonly [number, number, number, number];
type Ctx = CanvasRenderingContext2D;

export const areaOf = (m: CurlMode): Rect => (m.phone ? [27, 149, 484, 592] : m.dark ? [0, 188, 680, 465] : [49, 167, 820, 615]);
const SIDES: Rect[] = [[32, 703, 577, 149], [650, 703, 611, 149]];
const stageWidth = (m: CurlMode) => (m.phone ? 590 : m.dark ? 1288 : 1320);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const SANS = "Arial, Helvetica, sans-serif", SERIF = 'Georgia, "Times New Roman", serif';

interface Options {
  canvas: HTMLCanvasElement;
  sides: HTMLCanvasElement[];
  pages: RoomGuide[][];
  page: number;
  mode: CurlMode;
  cover: (url: string | null) => string;
  fallback: string;
  reduced: boolean;
  onPage: (page: number) => void;
  onBusy: (busy: boolean) => void;
}

export class PageCurl {
  private o: Options;
  private ctx: Ctx;
  /** Dots drawn per unit of the artwork. At rest as sharp as the screen; on the move 1, the package's own
      resolution, because four times the dots made weak phones stutter (measured 2 Jan 2027). */
  private scale = 1;
  private sharp = 1;
  private css = 1;
  private cache = new Map<string, HTMLCanvasElement>();
  private pics = new Map<string, Promise<HTMLImageElement | null>>();
  private ready = new Map<string, HTMLImageElement | null>();
  private frame = 0;
  private token = 0;
  private progress = 0;
  private dir = 1;
  private gone = false;
  private slow: boolean;
  page: number;
  busy = false;

  constructor(o: Options) {
    this.o = o;
    this.page = Math.min(o.page, o.pages.length - 1);
    const ctx = o.canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    this.ctx = ctx;
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    this.slow = (nav.deviceMemory ?? 8) <= 1 || !!nav.connection?.saveData;
  }

  /** Loads the open page's pictures and draws it. */
  async start() {
    this.size();
    await this.load(this.page);
    if (this.gone) return;
    this.paint(0);
    this.idle();
  }
  destroy() {
    this.gone = true;
    this.token++;
    cancelAnimationFrame(this.frame);
    this.cache.clear();
    this.ready.clear();
    this.pics.clear();
  }
  setReduced(v: boolean) { this.o.reduced = v; }
  /** A new theme or screen width: a page on the move lands first, so the reader's place is kept. */
  async setMode(mode: CurlMode) {
    this.finish();
    this.o.mode = mode;
    this.size();
    this.cache.clear();
    await this.load(this.page);
    if (!this.gone) { this.paint(0); this.idle(); }
  }
  /** New guides chosen: same page number, new stories. */
  async setPages(pages: RoomGuide[][]) {
    this.finish();
    this.o.pages = pages;
    this.page = Math.min(this.page, pages.length - 1);
    this.o.sides.forEach((c) => delete c.dataset.page);
    this.cache.clear();
    await this.load(this.page);
    if (!this.gone && !this.busy) { this.paint(0); this.idle(); }
    return this.page;
  }
  /** The page most of the reader's view shows, also while it turns. */
  get shown() { return this.busy && this.progress > 0.5 ? this.next() : this.page; }
  resize() {
    if (this.busy) return;
    const before = this.sharp, was = this.css;
    this.size();
    if (this.sharp !== before || this.css !== was) this.cache.clear();
    this.paint(0);
  }
  private finish() {
    if (!this.busy) return;
    this.token++;
    cancelAnimationFrame(this.frame);
    if (this.progress > 0.5) this.page = this.next();
    this.progress = 0;
    this.setBusy(false);
    this.o.onPage(this.page);
  }
  private setBusy(v: boolean) {
    if (this.busy === v) return;
    this.busy = v;
    this.grain(v ? 1 : this.sharp);
    if (v) this.paint(0);
    this.o.onBusy(v);
  }
  /** Changes the canvas's resolution; the caller paints straight after, so nothing blank is ever seen. */
  private grain(scale: number) {
    const { canvas } = this.o, [, , w, h] = areaOf(this.o.mode);
    this.scale = scale;
    if (canvas.width === Math.round(w * scale) && canvas.height === Math.round(h * scale)) return;
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  private next() { const n = this.o.pages.length; return (this.page + this.dir + n) % n; }

  private size() {
    const { canvas, sides, mode } = this.o;
    const [, , w, h] = areaOf(mode);
    const shown = canvas.clientWidth || w;
    this.css = shown / w;
    // Sharp on good screens without drawing more dots than the movement can afford.
    const dpr = Math.min(window.devicePixelRatio || 1, mode.phone ? 2.5 : 2);
    this.sharp = Math.min(this.slow ? 1.25 : 2, Math.max(1, this.css * dpr));
    this.grain(this.sharp);
    sides.forEach((c, i) => {
      c.width = Math.round(SIDES[i][2] * this.sharp);
      c.height = Math.round(SIDES[i][3] * this.sharp);
      delete c.dataset.page;
    });
  }

  // ---- pictures ----
  private picture(g: RoomGuide): Promise<HTMLImageElement | null> {
    const src = this.o.cover(g.cover_image);
    let p = this.pics.get(src);
    if (!p) {
      const get = async (url: string) => {
        const im = new Image();
        im.decoding = "async";
        im.src = url;
        await im.decode();
        return im;
      };
      p = get(src).catch(() => get(this.o.fallback)).catch(() => null).then((im) => {
        this.ready.set(src, im);
        // Pages drawn before this picture arrived are drawn again with it.
        for (const k of this.cache.keys()) if (this.o.pages[Number(k.split("/")[2])]?.some((x) => this.o.cover(x.cover_image) === src)) this.cache.delete(k);
        return im;
      });
      this.pics.set(src, p);
    }
    return p;
  }
  private load(n: number) { return Promise.all((this.o.pages[n] ?? []).map((g) => this.picture(g))); }
  private loaded(n: number) { return (this.o.pages[n] ?? []).every((g) => this.ready.has(this.o.cover(g.cover_image))); }

  /** When the browser has nothing else to do: the pages either side, and one dry run of the curl. */
  private idle() {
    const id = this.token, n = this.o.pages.length;
    if (n < 2) return;
    const later = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 300));
    const ok = () => !this.gone && id === this.token && !this.busy;
    later(async () => {
      if (!ok()) return;
      const around = [(this.page + 1) % n, (this.page - 1 + n) % n];
      await this.load(around[0]);
      if (!this.slow) await this.load(around[1]);
      if (!ok()) return;
      const keep = new Set([this.page, ...around]);
      for (const k of this.cache.keys()) if (!keep.has(Number(k.split("/")[2]))) this.cache.delete(k);
      if (this.o.reduced || this.slow) return;
      for (const n of [this.page, ...around]) later(() => { if (ok() && this.loaded(n)) this.surface(n, 1); });
      later(() => { if (ok()) { this.surface(around[0], this.sharp); if (this.o.mode.dark && !this.o.mode.phone) [0, 1].forEach((i) => this.sidePic(around[0], i)); } });
      const spare = document.createElement("canvas");
      [spare.width, spare.height] = [areaOf(this.o.mode)[2], areaOf(this.o.mode)[3]];
      const sctx = spare.getContext("2d");
      for (const f of [0.08, 0.5, 0.94]) later(() => {
        if (!ok() || !sctx) return;
        const real = this.ctx, dir = this.dir;
        this.ctx = sctx;
        this.dir = 1;
        this.scale = 1;
        this.paint(f, true);
        this.ctx = real;
        this.dir = dir;
        this.scale = this.sharp;
      });
    });
  }

  // ---- drawing ----
  private card(c: Ctx, [x, y, w, h]: Rect, n: number, i: number, kind: "main" | "small" | "side") {
    const g = this.o.pages[n]?.[i];
    if (!g) return;
    const { phone, dark } = this.o.mode, spread = !phone && !dark;
    const major = kind === "main", side = kind === "side", caption = spread && !major;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.roundRect(0, 0, w, h, phone ? 12 : 9);
    c.clip();
    const pw = side ? Math.round(w * 0.32) : w, ph = caption ? h - 111 : h;
    c.fillStyle = caption ? "#faebd4" : "#091628";
    c.fillRect(0, 0, w, h);
    const img = this.ready.get(this.o.cover(g.cover_image));
    if (img) {
      const a = img.naturalWidth, b = img.naturalHeight;
      const aw = Math.min(a, (b * pw) / ph), ah = (aw * ph) / pw;
      c.imageSmoothingQuality = "high";
      c.drawImage(img, (a - aw) * 0.5, (b - ah) * 0.42, aw, ah, 0, 0, pw, ph);
    } else {
      const t = c.createLinearGradient(0, 0, pw, ph);
      t.addColorStop(0, "#334155");
      t.addColorStop(1, "#0f172a");
      c.fillStyle = t;
      c.fillRect(0, 0, pw, ph);
    }
    if (!caption && !side) {
      const t = c.createLinearGradient(0, 0, 0, h);
      ([[0, "#0000"], [0.28, "#03091315"], [0.58, "#030814bb"], [1, "#030815fa"]] as const).forEach(([at, v]) => t.addColorStop(at, v));
      c.fillStyle = t;
      c.fillRect(0, 0, w, h);
    }
    // Room for the folded corner on the first page.
    const fold = n === 0 && this.o.pages.length > 1 ? (phone && i === 2 ? 35 : spread && i === 2 ? 57 : !phone && dark && i === 0 ? 94 : 0) : 0;
    const left = side ? pw + 17 : caption ? 1 : phone && !major ? 10 : 17;
    const max = w - left - (caption ? 2 : 12) - fold;
    const maxH = side ? 105 : caption ? 83 : h * (major ? 0.53 : 0.54);
    // Never smaller than about 12.5px on the visitor's screen; then "…" (the link has the whole title).
    const least = Math.max(15, Math.ceil(12.5 / this.css));
    let sz = Math.max(least, major ? (phone ? 34 : spread ? 29 : 37) : phone ? 24 : side ? 25 : 23);
    let lines: string[] = [];
    const words = (phone ? concise(g.title) : g.title).split(/\s+/);
    for (; ; sz--) {
      c.font = `bold ${sz}px ${dark ? SANS : SERIF}`;
      lines = [""];
      for (const word of words) {
        const last = lines[lines.length - 1], str = `${last} ${word}`.trim();
        if (last && c.measureText(str).width > max) lines.push(word);
        else lines[lines.length - 1] = str;
      }
      if (lines.length * sz * 1.09 <= maxH || sz <= least) break;
    }
    const fit = Math.max(1, Math.floor(maxH / (sz * 1.09)));
    if (lines.length > fit) {
      lines = lines.slice(0, fit);
      let s = lines[fit - 1];
      while (s && c.measureText(`${s}…`).width > max) s = s.replace(/\s*\S+$/, "");
      lines[fit - 1] = `${s}…`;
    }
    const ty = side ? 39 : caption ? ph + 27 : h - (phone ? 13 : 21) - lines.length * sz * 1.09;
    c.textBaseline = "top";
    c.fillStyle = caption ? "#261610" : "white";
    lines.forEach((s, k) => c.fillText(s, left, ty + k * sz * 1.09, max));
    const fs = Math.max(phone ? (major ? 19 : 16) : major ? 17 : 15, Math.ceil(10.5 / this.css));
    c.font = `bold ${fs}px ${SANS}`;
    c.fillStyle = caption ? "#844119" : dark ? "#70f6ff" : "#ffe0a2";
    c.fillText([g.category, g.read_time_minutes && `${g.read_time_minutes} min`].filter(Boolean).join("  ·  "), left, caption ? ph + 6 : side ? 12 : ty - fs - 8, w - left - 12);
    c.restore();
  }
  private blank(key: string, w: number, h: number, scale: number, draw: (c: Ctx) => void): HTMLCanvasElement {
    key = `${scale}/${key}`;
    const done = this.cache.get(key);
    if (done) return done;
    const el = document.createElement("canvas");
    el.width = Math.round(w * scale);
    el.height = Math.round(h * scale);
    const c = el.getContext("2d");
    if (c) { c.scale(el.width / w, el.height / h); draw(c); }
    this.cache.set(key, el);
    return el;
  }
  private sidePic(n: number, i: number) {
    const [, , w, h] = SIDES[i];
    return this.blank(`s${i}/${n}`, w, h, this.sharp, (c) => {
      c.fillStyle = "#091628";
      c.fillRect(0, 0, w, h);
      this.card(c, [0, 0, w, h], n, i + 1, "side");
    });
  }
  private surface(n: number, scale = this.scale) {
    const { phone, dark } = this.o.mode, [, , w, h] = areaOf(this.o.mode);
    return this.blank(`p/${n}`, w, h, scale, (p) => {
      p.fillStyle = dark ? "#091628" : "#f9ead4";
      p.fillRect(0, 0, w, h);
      if (phone) {
        this.card(p, [16, 15, 452, 316], n, 0, "main");
        this.card(p, [16, 338, 222, 239], n, 1, "small");
        this.card(p, [246, 338, 222, 239], n, 2, "small");
      } else if (!dark) {
        this.card(p, [23, 31, 384, 557], n, 0, "main");
        this.card(p, [439, 59, 342, 232], n, 1, "small");
        this.card(p, [439, 307, 342, 250], n, 2, "small");
        const g = p.createLinearGradient(370, 0, 470, 0);
        ["#381c0000", "#30140661", "#42230600"].forEach((v, i) => g.addColorStop(i / 2, v));
        p.fillStyle = g;
        p.fillRect(370, 0, 100, h);
      } else this.card(p, [0, 0, w, h], n, 0, "main");
    });
  }
  private outline(c: Ctx, w: number, h: number) {
    const { phone, dark } = this.o.mode;
    c.beginPath();
    if (phone) { c.moveTo(11, 21); c.lineTo(w - 17, 6); c.lineTo(w - 3, h - 10); c.lineTo(3, h - 3); }
    else if (!dark) {
      c.moveTo(16, 43); c.quadraticCurveTo(340, -10, 420, 26); c.quadraticCurveTo(560, 0, 784, 38); c.lineTo(w - 3, h - 14);
      c.quadraticCurveTo(457, h - 29, 420, h - 5); c.quadraticCurveTo(365, h - 26, 3, h - 11);
    } else c.roundRect(0, 0, w, h, 15);
    c.closePath();
    c.clip();
  }
  private corner(c: Ctx, w: number, h: number, t: number) {
    if (t <= 0) return;
    const { phone, dark } = this.o.mode, spread = !phone && !dark, s = this.scale;
    c.save();
    const size = (phone ? 83 : spread ? 115 : 104) * t;
    c.translate(w - (phone ? 3 : spread ? 4 : 0), h - (phone ? 10 : spread ? 14 : 0));
    c.scale(size / 100, size / 100);
    const grad = (x: number, y: number, X: number, Y: number, colors: string[]) => {
      const g = c.createLinearGradient(x, y, X, Y);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    };
    // The next leaf stays under the rolled edge.
    c.beginPath(); c.moveTo(-105, 0); c.bezierCurveTo(-74, -1, -3, -48, 0, -94); c.lineTo(13, -94); c.lineTo(13, 15); c.lineTo(-105, 15); c.closePath();
    c.fillStyle = grad(-53, -52, 0, 0, dark ? ["#02050d", "#13243e", "#364966"] : ["#775232", "#e8c89f", "#fff2dc"]);
    c.fill();
    c.beginPath(); c.moveTo(-105, 0); c.bezierCurveTo(-77, -3, -24, -25, -7, -61); c.quadraticCurveTo(-1, -74, 0, -94);
    c.bezierCurveTo(-4, -65, -43, -78, -71, -73); c.bezierCurveTo(-57, -38, -75, -7, -105, 0); c.closePath();
    c.shadowColor = dark ? "#000e" : "#34190499";
    c.shadowBlur = 10 * t * s;
    c.shadowOffsetX = -5 * t * s;
    c.shadowOffsetY = 3 * t * s;
    c.fillStyle = grad(-78, -78, -27, -24, dark ? ["#6f829b", "#d3e2ef", "#96acc6", "#506989", "#233956", "#162239"] : ["#ead0a9", "#fffdf8", "#fff3dc", "#e7c39a", "#b48a5c", "#745234"]);
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = dark ? "#dceaffbb" : "#fff9ece6";
    c.lineWidth = 1.1;
    c.stroke();
    c.restore();
  }
  private paint(f: number, warming = false) {
    const c = this.ctx, { mode, pages } = this.o, { phone, dark } = mode, spread = !phone && !dark;
    const [, , w, h] = areaOf(mode), pg = this.page, n = f ? this.next() : pg, dir = this.dir;
    const old = this.surface(pg);
    c.setTransform(c.canvas.width / w, 0, 0, c.canvas.height / h, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    this.outline(c, w, h);
    if (!f) c.drawImage(old, 0, 0, w, h);
    else if (this.slow) {
      c.drawImage(old, 0, 0, w, h);
      c.globalAlpha = f;
      c.drawImage(this.surface(n), 0, 0, w, h);
      c.globalAlpha = 1;
    } else {
      const next = this.surface(n), rev = dir < 0;
      if (rev) { c.translate(w, 0); c.scale(-1, 1); }
      const draw = (img: HTMLCanvasElement) => { c.save(); if (rev) { c.translate(w, 0); c.scale(-1, 1); } c.drawImage(img, 0, 0, w, h); c.restore(); };
      const spine = spread ? w / 2 : 0, k = Math.sin(Math.PI * f), slope = k * (spread ? 0.15 : 0.28) * (1.2 - 0.5 * f);
      const cx = w - (w - spine) * f + Math.sin(2 * Math.PI * f) * 0.012 * w, cy = h * 0.5, angle = Math.atan(slope);
      const fold = () => { c.translate(cx, cy); c.rotate(angle); };
      const unfold = () => { c.rotate(-angle); c.translate(-cx, -cy); };
      const shade = (a: number, b: number, stops: [number, string][]) => {
        const g = c.createLinearGradient(a, 0, b, 0);
        stops.forEach(([at, color]) => g.addColorStop(at, color));
        c.fillStyle = g;
        c.fillRect(a, -2 * h, b - a, 4 * h);
      };
      draw(next);
      c.save(); fold(); c.beginPath(); c.rect(-3 * w, -2 * h, 3 * w, 4 * h); c.clip(); unfold(); draw(old); c.restore();
      c.save(); fold();
      const width = 1 + k * w * 0.17;
      c.globalAlpha = Math.min(1, k * 5);
      shade(0, width, [[0, "#10080399"], [0.4, "#1c100939"], [1, "#11090000"]]);
      c.restore();
      c.save(); fold(); c.scale(-1, 1); unfold();
      c.beginPath(); c.rect(spine, -1, w - spine, h + 2); c.clip();
      fold(); c.beginPath(); c.rect(0, -2 * h, 3 * w, 4 * h); c.clip(); unfold();
      if (spread) { c.save(); c.translate(2 * spine, 0); c.scale(-1, 1); draw(next); c.restore(); }
      else {
        c.fillStyle = dark ? "#223148" : "#ebd9bf";
        c.fillRect(0, 0, w, h);
        const paper = c.createLinearGradient(0, 0, w, h);
        paper.addColorStop(0, "#ffffff08"); paper.addColorStop(0.52, "#ffffff35"); paper.addColorStop(1, "#34180325");
        c.fillStyle = paper;
        c.fillRect(0, 0, w, h);
      }
      fold();
      c.globalAlpha = Math.min(1, 5 * k);
      shade(0, width * 1.6, [[0, "#28120690"], [0.08, "#fff9e887"], [0.34, "#fff9e826"], [1, "#0000"]]);
      c.restore();
      c.save(); fold();
      c.globalAlpha = k * 0.54;
      shade(-width * 0.07, width * 0.025, [[0, "#0000"], [0.64, "#45230350"], [0.9, "#fffaeab0"], [1, "#fff0"]]);
      c.restore();
      if (rev) { c.translate(w, 0); c.scale(-1, 1); }
    }
    // The folded corner of the cover flattens into the turn and comes back with the cover.
    if (pages.length > 1 && (pg === 0 || n === 0)) this.corner(c, w, h, !f ? 1 : pg === 0 ? 1 - smooth(clamp(f * 9)) : smooth(clamp((f - 0.89) / 0.11)));
    c.restore();
    if (warming || phone || !dark) return;
    this.o.sides.forEach((el, i) => {
      const ix = f > 0.5 ? n : pg;
      if (el.dataset.page !== String(ix)) {
        const sc = el.getContext("2d");
        sc?.clearRect(0, 0, el.width, el.height);
        sc?.drawImage(this.sidePic(ix, i), 0, 0, el.width, el.height);
        el.style.visibility = pages[ix]?.[i + 1] ? "" : "hidden";
        if (this.loaded(ix)) el.dataset.page = String(ix);
      }
      el.style.opacity = f ? String(1 - 0.97 * Math.pow(Math.sin(Math.PI * f), 12)) : "1";
    });
  }

  // ---- turning ----
  turn(dir: number) {
    if (this.busy || this.gone || this.o.pages.length < 2) return;
    this.dir = dir < 0 ? -1 : 1;
    this.progress = 0;
    this.setBusy(true);
    const id = ++this.token;
    // Wait a moment for the next pictures; a slow connection still gets its page (they fill in later).
    const wait = this.loaded(this.next()) ? Promise.resolve() : Promise.race([this.load(this.next()), new Promise((r) => setTimeout(r, 900))]);
    wait.then(() => { if (id === this.token && !this.gone) this.settle(1); });
  }
  /** Finger or mouse: how far the page is pulled, 0 to 1. */
  drag(dir: number, progress: number) {
    if (this.gone || this.o.pages.length < 2) return;
    if (!this.busy) { this.token++; this.setBusy(true); this.dir = dir < 0 ? -1 : 1; void this.load(this.next()); }
    this.progress = clamp(progress);
    if (!this.o.reduced) this.paint(this.progress);
  }
  release(go: boolean) { if (this.busy && !this.gone) this.settle(go ? 1 : 0); }

  private settle(goal: 0 | 1) {
    const from = this.progress, id = ++this.token;
    const duration = this.o.reduced ? 0 : this.slow ? 350 : Math.max(235, 1300 * Math.abs(goal - from));
    let t0 = performance.now(), last = 0, late = 0, frames = 0;
    const tick = (t: number) => {
      if (id !== this.token || this.gone) return;
      // A late frame holds the page where it was instead of jumping ahead.
      if (!last) t0 = t;
      else { frames++; if (t - last > 34) { t0 += t - last - 34; late++; } }
      last = t;
      const q = duration ? clamp((t - t0) / duration) : 1;
      this.progress = from + (goal - from) * smooth(q);
      if (q < 1) { this.paint(this.progress); this.frame = requestAnimationFrame(tick); return; }
      if (goal) this.page = this.next();
      this.progress = 0;
      // A device that cannot keep up gets a short fade from now on.
      if (frames > 8 && late > frames * 0.6) this.slow = true;
      this.setBusy(false);
      this.paint(0);
      this.o.onPage(this.page);
      if (!this.loaded(this.page)) {
        const here = this.page;
        void this.load(here).then(() => { if (!this.gone && !this.busy && this.page === here) this.paint(0); });
      }
      this.idle();
    };
    this.frame = requestAnimationFrame(tick);
  }
}
