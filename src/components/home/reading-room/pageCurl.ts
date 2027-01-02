// The magazine page: draws the three stories and the paper curl on a canvas. Ported from the approved
// Reading Room package (src/reader.js: card, surface, outline, corner, paint, settle); the numbers that
// shape the paper, shadows and timing are the package's own. The links under the canvas are real HTML.
import { concise, type RoomGuide } from "@/lib/readingRoom";

export interface CurlMode { phone: boolean; dark: boolean }
type Rect = readonly [number, number, number, number];
type Ctx = CanvasRenderingContext2D;

/** Where the pages lie in the artwork: the phone picture, or the wide 3200 x 1000 desk (owner's ZIP, 2 Jan 2027). */
export const areaOf = (m: CurlMode): Rect => (m.phone ? [27, 149, 484, 592] : m.dark ? [497, 155, 1278, 672] : [499, 147, 1394, 690]);
/** The curved top edge of the drawn magazine, measured from the artwork: x, y inside the page area. */
const TOP_EDGE = {
  light: [[0, 5], [337, 4], [457, 2], [577, 1], [637, 3], [697, 13], [757, 3], [817, 1], [877, 0], [937, 1], [1057, 4], [1117, 5], [1394, 5]],
  dark: [[0, 7], [339, 6], [459, 2], [519, 1], [579, 3], [639, 13], [699, 3], [759, 1], [819, 1], [879, 2], [939, 3], [1059, 5], [1278, 5]],
};
/** The three stories on the wide pages: the left page whole, two on the right page. Keep in step with .rr-slot in the CSS. */
const WIDE: Record<"light" | "dark", Rect[]> = {
  light: [[13, 21, 662, 648], [723, 21, 654, 314], [723, 355, 654, 314]],
  dark: [[13, 23, 604, 626], [665, 23, 596, 303], [665, 346, 596, 303]],
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const SANS = "Arial, Helvetica, sans-serif", SERIF = 'Georgia, "Times New Roman", serif';

interface Options {
  canvas: HTMLCanvasElement;
  pages: RoomGuide[][];
  page: number;
  mode: CurlMode;
  cover: (url: string | null) => string;
  fallback: string;
  reduced: boolean;
  /** The blank magazine pages of the wide artwork, drawn under the stories. */
  paper: (dark: boolean) => string;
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
  private moving = 1;
  private papers = new Map<string, HTMLImageElement | null>();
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
    this.grain(v ? this.moving : this.sharp);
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
    const { canvas, mode } = this.o;
    const [, , w, h] = areaOf(mode);
    const shown = canvas.clientWidth || w;
    this.css = shown / w;
    // Sharp on good screens without drawing more dots than the movement can afford.
    const dpr = Math.min(window.devicePixelRatio || 1, mode.phone ? 2.5 : 2);
    // The wide pages are drawn dot for dot; the phone picture is shown smaller than it is drawn.
    this.sharp = Math.min(this.slow ? 1.25 : 2, Math.max(mode.phone ? 1 : 0.4, this.css * dpr));
    this.moving = Math.min(1, this.sharp);
    this.grain(this.sharp);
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
  private async paper() {
    const { phone, dark } = this.o.mode, src = this.o.paper(dark);
    if (phone || this.papers.has(src)) return;
    const im = new Image();
    im.src = src;
    await im.decode().then(() => this.papers.set(src, im), () => this.papers.set(src, null));
  }
  private load(n: number) { return Promise.all([this.paper(), ...(this.o.pages[n] ?? []).map((g) => this.picture(g))]); }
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
      for (const n of [this.page, ...around]) later(() => { if (ok() && this.loaded(n)) this.surface(n, this.moving); });
      later(() => { if (ok()) this.surface(around[0], this.sharp); });
      const spare = document.createElement("canvas");
      [spare.width, spare.height] = [areaOf(this.o.mode)[2] * this.moving, areaOf(this.o.mode)[3] * this.moving].map(Math.round);
      const sctx = spare.getContext("2d");
      for (const f of [0.08, 0.5, 0.94]) later(() => {
        if (!ok() || !sctx) return;
        const real = this.ctx, dir = this.dir;
        this.ctx = sctx;
        this.dir = 1;
        this.scale = this.moving;
        this.paint(f);
        this.ctx = real;
        this.dir = dir;
        this.scale = this.sharp;
      });
    });
  }

  // ---- drawing ----
  private card(c: Ctx, [x, y, w, h]: Rect, n: number, i: number) {
    const g = this.o.pages[n]?.[i];
    if (!g) return;
    const { phone, dark } = this.o.mode, major = i === 0;
    // On the wide right-hand page the picture stands beside its words, straight on the paper.
    const beside = !phone && !major;
    const pw = beside ? Math.round(w * 0.485) : w, ph = h;
    c.save();
    c.translate(x, y);
    c.save();
    c.beginPath();
    c.roundRect(0, 0, pw, h, 12);
    c.clip();
    c.fillStyle = "#091628";
    c.fillRect(0, 0, pw, h);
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
    if (!beside) {
      const t = c.createLinearGradient(0, 0, 0, h);
      ([[0, "#0000"], [0.28, "#03091315"], [0.58, "#030814bb"], [1, "#030815fa"]] as const).forEach(([at, v]) => t.addColorStop(at, v));
      c.fillStyle = t;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
    const left = beside ? pw + 24 : phone && !major ? 10 : phone ? 17 : 26;
    const max = w - left - (beside ? 4 : phone ? 12 : 26);
    // Phones: the lines beside the folded corner (the lowest ones of the third story) end before it.
    const curl = phone && i === 2 && this.o.pages.length > 1;
    const room = (fromEnd: number, line: number) => (curl && fromEnd * line + 13 < 64 ? max - 48 : max);
    // The lower story stops above the folded corner.
    const maxH = beside ? h - (i === 2 ? 125 : 45) : h * (major ? 0.53 : 0.54);
    // Never smaller than about 12.5px on the visitor's screen; then "…" (the link has the whole title).
    const least = Math.max(15, Math.ceil(12.5 / this.css));
    let sz = Math.max(least, phone ? (major ? 34 : 24) : major ? 46 : 34);
    let lines: string[] = [];
    const words = (phone ? concise(g.title) : g.title).split(/\s+/);
    /** Breaks the title into lines. Beside the corner it is filled from the last line up, as the room depends on that;
        a title too long for its `most` lines is filled from the top and cut. */
    const wrap = (most = 0) => {
      const up = curl && !most, out = [""];
      for (const word of up ? [...words].reverse() : words) {
        const k = up ? 0 : out.length - 1, str = (up ? `${word} ${out[k]}` : `${out[k]} ${word}`).trim();
        if (!out[k] || c.measureText(str).width <= room(up ? out.length - 1 : Math.max(0, most - out.length), sz * 1.09)) out[k] = str;
        else if (up) out.unshift(word);
        else out.push(word);
      }
      return out;
    };
    for (; ; sz--) {
      c.font = `bold ${sz}px ${dark ? SANS : SERIF}`;
      lines = wrap();
      if (lines.length * sz * 1.09 <= maxH || sz <= least) break;
    }
    const fit = Math.max(1, Math.floor(maxH / (sz * 1.09)));
    if (lines.length > fit) {
      lines = wrap(fit).slice(0, fit);
      let s = lines[fit - 1];
      while (s && c.measureText(`${s}…`).width > room(0, sz * 1.09)) s = s.replace(/\s*\S+$/, "");
      lines[fit - 1] = `${s}…`;
    }
    const fs = Math.max(phone ? (major ? 19 : 16) : major ? 23 : 21, Math.ceil(10.5 / this.css));
    const ty = beside ? fs + 18 : h - (phone ? 13 : 26) - lines.length * sz * 1.09;
    c.textBaseline = "top";
    c.fillStyle = beside && !dark ? "#261610" : "white";
    lines.forEach((s, k) => c.fillText(s, left, ty + k * sz * 1.09, max));
    c.font = `bold ${fs}px ${SANS}`;
    c.fillStyle = beside && !dark ? "#844119" : dark ? "#70f6ff" : "#ffe0a2";
    c.fillText([g.category, g.read_time_minutes && `${g.read_time_minutes} min`].filter(Boolean).join("  ·  "), left, beside ? 6 : ty - fs - (phone ? 8 : 12), w - left - (beside ? 0 : 12));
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
  private surface(n: number, scale = this.scale) {
    const { phone, dark } = this.o.mode, [, , w, h] = areaOf(this.o.mode);
    return this.blank(`p/${n}`, w, h, scale, (p) => {
      p.fillStyle = dark ? (phone ? "#091628" : "#1b212c") : phone ? "#f9ead4" : "#efe7da";
      p.fillRect(0, 0, w, h);
      if (phone) ([[16, 15, 452, 316], [16, 338, 222, 239], [246, 338, 222, 239]] as Rect[]).forEach((r, i) => this.card(p, r, n, i));
      else {
        const paper = this.papers.get(this.o.paper(dark));
        if (paper) p.drawImage(paper, 0, 0, w, h);
        WIDE[dark ? "dark" : "light"].forEach((r, i) => this.card(p, r, n, i));
      }
    });
  }
  private outline(c: Ctx, w: number, h: number) {
    const { phone, dark } = this.o.mode;
    c.beginPath();
    if (phone) { c.moveTo(11, 21); c.lineTo(w - 17, 6); c.lineTo(w - 3, h - 10); c.lineTo(3, h - 3); }
    else {
      TOP_EDGE[dark ? "dark" : "light"].forEach(([x, y]) => c.lineTo(x, y));
      c.lineTo(w, h);
      c.lineTo(0, h);
    }
    c.closePath();
    c.clip();
  }
  /** The raised corner. One line (CREASE) shapes all three parts: the page is cut away along it, so the sheet
      below shows; the contact shadow lies on that sheet along it; the rolled paper ends on it. */
  private corner(c: Ctx, w: number, h: number, t: number) {
    if (t <= 0) return;
    const { phone, dark } = this.o.mode, s = this.scale;
    c.save();
    const size = (phone ? 83 : 132) * t;
    c.translate(w - (phone ? 3 : 0), h - (phone ? 10 : 0));
    c.scale(size / 100, size / 100);
    const grad = (x: number, y: number, X: number, Y: number, colors: string[]) => {
      const g = c.createLinearGradient(x, y, X, Y);
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    };
    const crease = () => { c.moveTo(-105, 0); c.bezierCurveTo(-77, -3, -24, -25, -7, -61); c.quadraticCurveTo(-1, -74, 0, -94); };
    c.save();
    c.beginPath(); crease(); c.lineTo(40, -94); c.lineTo(40, 40); c.lineTo(-105, 40); c.closePath();
    c.clip();
    c.clearRect(-110, -100, 160, 150);
    if (phone) {
      // The phone artwork's own page ends in a square corner; the next sheet ends in a round one.
      c.fillStyle = dark ? "#c9c3bf" : "#dcc9b2";
      c.fillRect(-110, -100, 160, 150);
      c.beginPath(); c.moveTo(-112, 3.6); c.lineTo(-19, 0.8); c.quadraticCurveTo(-0.5, 0, -0.9, -19); c.lineTo(-3, -100); c.lineTo(-112, -100); c.closePath();
      c.fillStyle = dark ? grad(-70, -50, 0, 0, ["#0a1830", "#142846"]) : grad(-70, -50, 0, 0, ["#f1dfc6", "#fbeedb"]);
      c.fill();
      c.strokeStyle = dark ? "#33496b" : "#c9ae8c";
      c.lineWidth = 0.8;
      c.stroke();
    }
    // Darkest where the paper leaves the sheet below, gone a little further out.
    c.strokeStyle = dark ? "#0000000a" : "#3d221007";
    for (let i = 1; i <= 24; i++) { c.lineWidth = 4 + 48 * (i / 24) ** 1.5; c.beginPath(); crease(); c.stroke(); }
    c.restore();
    c.shadowColor = dark ? "#000c" : "#34190466";
    c.shadowBlur = 9 * t * s;
    c.shadowOffsetX = -3 * t * s;
    c.shadowOffsetY = 2 * t * s;
    c.save();
    // The shadow falls on the page only, never on the sheet below.
    c.beginPath(); crease(); c.lineTo(0, -140); c.lineTo(-170, -140); c.lineTo(-170, 0); c.closePath(); c.clip();
    c.beginPath(); crease();
    c.bezierCurveTo(-4, -65, -43, -78, -71, -73); c.bezierCurveTo(-57, -38, -75, -7, -105, 0); c.closePath();
    c.fillStyle = grad(-78, -78, -27, -24, dark ? ["#6f829b", "#c3d3e2", "#8ea4be", "#506989", "#233956", "#162239"] : phone ? ["#ead0a9", "#fffdf8", "#fff3dc", "#e9cda9", "#c6a27a", "#8f6f50"] : ["#ddcfb8", "#fffdf8", "#f8f0e1", "#e2d2ba", "#bda588", "#8a745b"]);
    c.fill();
    c.restore();
    c.shadowColor = "transparent";
    // The lit edge of the sheet: only along its free side, as thin as paper.
    c.beginPath(); c.moveTo(0, -94); c.bezierCurveTo(-4, -65, -43, -78, -71, -73); c.bezierCurveTo(-57, -38, -75, -7, -105, 0);
    c.strokeStyle = dark ? "#dceaff66" : "#fffaf0cc";
    c.lineWidth = 0.8;
    c.stroke();
    c.restore();
  }
  private paint(f: number) {
    const c = this.ctx, { mode, pages } = this.o, { phone, dark } = mode, spread = !phone;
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
    // The folded corner flattens into the turn and comes back at its end, on every page.
    const flat = 1 - smooth(clamp(f * 9)), back = smooth(clamp((f - 0.89) / 0.11));
    if (pages.length > 1) this.corner(c, w, h, !f ? 1 : Math.max(flat, back));
    c.restore();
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
    const duration = this.o.reduced ? 0 : this.slow ? 350 : Math.max(235, 1100 * Math.abs(goal - from));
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
