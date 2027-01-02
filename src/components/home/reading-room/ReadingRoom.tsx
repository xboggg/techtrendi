// Homepage "Guides" + "Daily Rundown" as the Reading Room: a magazine whose pages curl, and a radio
// (owner's package "Phase 1 Page Curl", 2 Jan 2027). Rules for what it shows: src/lib/readingRoom.ts.
// From 900px wide it is the owner's wide desk (3200 x 1000 artwork, 2 Jan 2027) with the buttons on the desk.
// Real links and text first (they are in the page's HTML); pageCurl.ts draws over them in the browser.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, List, Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTheme } from "@/contexts/ThemeContext";
import { concise, dateLabel, editionTheme, latestEdition, radioRows, type Room, type RoomGuide, type Station } from "@/lib/readingRoom";
import type { PageCurl } from "./pageCurl";
import { readHeadlines } from "./useReadingRoom";
import { useNarration } from "./useNarration";
import "./reading-room.css";

const NAMES: Record<Station, string> = { world: "World · 5am", africa: "Ghana & Africa · 6pm" };
const GUIDE_MS = 12000, ROW_MS = 6000, SLIDE_MS = 600;
const paperOf = (dark: boolean) => `/reading-room/wide-${dark ? "dark" : "light"}-paper.webp`;
const meta = (g: RoomGuide) => [g.category, g.read_time_minutes && `${g.read_time_minutes} min`].filter(Boolean).join(" · ");
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

interface Props {
  room: Room;
  /** True while the reader is looking at or using the section. */
  onHold: (held: boolean) => void;
  cover: (url: string | null | undefined) => string;
  fallbackImage: string;
}

export function ReadingRoom({ room, onHold, cover, fallbackImage }: Props) {
  const { pages } = room;
  const navigate = useNavigate();
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  const wrap = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const rows = useRef<HTMLUListElement>(null);
  const engine = useRef<PageCurl | null>(null);
  const [near, setNear] = useState(false);
  const [live, setLive] = useState(false);
  const [visible, setVisible] = useState(false);
  const [away, setAway] = useState(false);
  const [phone, setPhone] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [paused, setPaused] = useState<boolean | null>(null);
  const [focused, setFocused] = useState(false);
  const [overStories, setOverStories] = useState(false);
  const [overRows, setOverRows] = useState(false);
  const [turning, setTurning] = useState(false);
  const [pageAt, setPage] = useState(0);
  const [said, setSaid] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const page = Math.min(pageAt, pages.length - 1);
  const stopped = paused ?? reduced;

  // ---- which edition the radio is on. Nothing chosen = the newest one. ----
  const newest = latestEdition(room);
  const [pick, setPick] = useState<{ station: Station; id: string | null } | null>(null);
  const station: Station = pick && room[pick.station].length ? pick.station : newest?.station ?? "world";
  const list = room[station];
  const edition = list.find((e) => e.id === pick?.id) ?? list[0];
  const [older, setOlder] = useState<Record<string, string[] | "failed">>({});
  const got = edition ? edition.headlines ?? older[edition.id] : undefined;
  const headlines = Array.isArray(got) ? got : [];
  const [rowAt, setRow] = useState(0);
  const count = headlines.length;
  const row = count ? rowAt % count : 0;
  const { speaking, missing, say, stop, volume } = useNarration(near);
  const [loud, setLoud] = useState(0.85);

  const editionId = edition?.id;
  const needsText = !!edition && !edition.headlines && older[edition.id] === undefined;
  useEffect(() => {
    if (!editionId || !needsText) return;
    let gone = false;
    readHeadlines(editionId).then((h) => h.length ? h : ("failed" as const), () => "failed" as const)
      .then((h) => { if (!gone) setOlder((o) => ({ ...o, [editionId]: h })); });
    return () => { gone = true; };
  }, [editionId, needsText]);
  // A different edition starts at its first headline, in silence.
  useEffect(() => { setRow(0); stop(); }, [editionId, stop]);

  // ---- what the visitor's screen and settings are ----
  useEffect(() => {
    const wide = matchMedia("(min-width: 900px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => { setPhone(!wide.matches); setReduced(calm.matches); };
    const tab = () => setAway(document.hidden);
    read();
    wide.addEventListener("change", read);
    calm.addEventListener("change", read);
    document.addEventListener("visibilitychange", tab);
    const el = wrap.current!;
    if (!("IntersectionObserver" in window)) { setNear(true); setVisible(true); return; }
    const a = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); a.disconnect(); } }, { rootMargin: "700px 0px" });
    const b = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    a.observe(el);
    b.observe(el);
    return () => {
      a.disconnect(); b.disconnect();
      wide.removeEventListener("change", read);
      calm.removeEventListener("change", read);
      document.removeEventListener("visibilitychange", tab);
    };
  }, []);
  useEffect(() => { onHold((visible && !away) || listOpen || speaking); }, [visible, away, listOpen, speaking, onHold]);
  useEffect(() => () => onHold(false), [onHold]);

  // ---- the page curl ----
  const first = useRef({ pages, page, mode: { phone, dark }, reduced });
  first.current = { pages, page, mode: { phone, dark }, reduced };
  useEffect(() => {
    if (!near) return;
    let gone = false;
    let made: PageCurl | null = null;
    import("./pageCurl").then(async ({ PageCurl }) => {
      if (gone || !canvas.current) return;
      const used = first.current;
      made = new PageCurl({
        canvas: canvas.current, paper: paperOf,
        pages: used.pages, page: used.page, mode: used.mode, reduced: used.reduced, cover, fallback: fallbackImage,
        onPage: setPage, onBusy: setTurning,
      });
      await made.start();
      if (gone) return;
      // Anything that changed while the first pictures were loading.
      const latest = first.current;
      if (latest.pages !== used.pages) await made.setPages(latest.pages);
      if (latest.mode.phone !== used.mode.phone || latest.mode.dark !== used.mode.dark) await made.setMode(latest.mode);
      if (gone) return;
      engine.current = made;
      setLive(true);
    }).catch(() => { made?.destroy(); made = null; /* the plain stories stay, with the same buttons */ });
    return () => { gone = true; made?.destroy(); engine.current = null; setLive(false); };
  }, [near, cover, fallbackImage]);
  useEffect(() => { void engine.current?.setMode({ phone, dark }); }, [phone, dark]);
  useEffect(() => { engine.current?.setReduced(reduced); }, [reduced]);
  useEffect(() => { void engine.current?.setPages(pages).then((p) => setPage(p)); }, [pages]);
  useEffect(() => {
    if (!live || !canvas.current || !("ResizeObserver" in window)) return;
    let t = 0;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = window.setTimeout(() => engine.current?.resize(), 120); });
    ro.observe(canvas.current);
    return () => { clearTimeout(t); ro.disconnect(); };
  }, [live]);

  const turn = useCallback((dir: number, byHand = true) => {
    const n = pages.length;
    if (n < 2) return;
    if (byHand && !engine.current?.busy) setSaid(`Guides page ${((page + dir + n) % n) + 1} of ${n}`);
    if (engine.current) engine.current.turn(dir);
    else setPage((page + dir + n) % n);
  }, [page, pages.length]);

  // ---- swiping the magazine ----
  const grab = useRef<{ x: number; id: number; t: number; on: boolean; dir: number; p: number } | null>(null);
  const noClick = useRef(0);
  const down = (e: PointerEvent) => {
    if (e.button || pages.length < 2 || !engine.current || engine.current.busy) return;
    if (!(e.target as Element).closest(".rr-slot, .rr-corner")) return;
    grab.current = { x: e.clientX, id: e.pointerId, t: performance.now(), on: false, dir: 1, p: 0 };
  };
  const move = (e: PointerEvent) => {
    const g = grab.current;
    if (!g || e.pointerId !== g.id || !stage.current) return;
    const dx = e.clientX - g.x;
    if (!g.on) {
      if (Math.abs(dx) < 7) return;
      g.on = true;
      g.dir = dx < 0 ? 1 : -1;
      try { stage.current.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ }
    }
    g.p = Math.max(0, (-g.dir * dx) / ((canvas.current?.clientWidth || stage.current.clientWidth) * 0.8));
    engine.current?.drag(g.dir, g.p);
  };
  const up = (e: PointerEvent) => {
    const g = grab.current;
    if (!g || e.pointerId !== g.id) return;
    grab.current = null;
    if (!g.on) return;
    noClick.current = performance.now() + 300;
    engine.current?.release(e.type === "pointerup" && (g.p > 0.34 || (g.p > 0.1 && performance.now() - g.t < 360)));
  };
  const swallow = (e: MouseEvent) => {
    if (e.detail && performance.now() < noClick.current) { e.preventDefault(); e.stopPropagation(); }
  };
  /** A tap while the page is moving opens the story that is on show, not the one leaving. */
  const openStory = (i: number) => (e: MouseEvent) => {
    const en = engine.current;
    if (!en?.busy || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const g = pages[en.shown]?.[i];
    if (g) navigate(`/blog/${g.slug}`);
  };

  // ---- the radio's rows ----
  const sliding = useRef(0), busyRows = useRef(false);
  const setF = (f: number) => rows.current?.style.setProperty("--f", String(f));
  const slide = useCallback((dir: number, from = 0, ms = SLIDE_MS, done?: () => void) => {
    cancelAnimationFrame(sliding.current);
    busyRows.current = true;
    const t0 = performance.now(), time = reduced ? 0 : ms;
    const tick = (t: number) => {
      const q = time ? Math.min(1, Math.max(0, (t - t0) / time)) : 1;
      setF(from + (dir - from) * q * q * (3 - 2 * q));
      if (q < 1) { sliding.current = requestAnimationFrame(tick); return; }
      busyRows.current = false;
      if (dir) setRow((r) => r + dir); else setF(0);
      done?.();
    };
    sliding.current = requestAnimationFrame(tick);
  }, [reduced]);
  useEffect(() => () => cancelAnimationFrame(sliding.current), []);
  // The new top row and "no longer moved" reach the screen together.
  useIsoLayoutEffect(() => { setF(0); }, [rowAt, editionId]);
  useEffect(() => { if (count && (rowAt < 0 || rowAt >= count)) setRow(((rowAt % count) + count) % count); }, [rowAt, count]);
  // Phones show three taller rows, so a headline has room for two lines.
  const shown = phone ? 3 : 4;
  const canSlide = count > shown;
  const step = (dir: number) => {
    if (!count) return;
    const to = (row + dir + count) % count;
    if (speaking) { readFrom(to); return; }
    if (canSlide && !busyRows.current) slide(dir); else if (!canSlide) setRow(to);
  };

  const feed = useRef<{ y: number; id: number; f: number; on: boolean; page: number } | null>(null);
  const [feeding, setFeeding] = useState(false);
  const rowsDown = (e: PointerEvent) => {
    if (e.button || !canSlide) return;
    cancelAnimationFrame(sliding.current);
    busyRows.current = false;
    setF(0);
    feed.current = { y: e.clientY, id: e.pointerId, f: 0, on: false, page: 0 };
  };
  const rowsMove = (e: PointerEvent) => {
    const g = feed.current;
    if (!g || g.id !== e.pointerId || !rows.current) return;
    const dy = g.y - e.clientY, rowH = rows.current.clientHeight / shown;
    if (!g.on) {
      if (Math.abs(dy) < 6) return;
      g.on = true;
      setFeeding(true);
      stop();
      try { rows.current.setPointerCapture(e.pointerId); } catch { /* finger already lifted */ }
    }
    g.f = Math.max(-1, Math.min(1, dy / rowH));
    setF(g.f);
    // One swipe moves one headline; the rest of a longer swipe scrolls the page as usual.
    const rest = e.pointerType === "mouse" ? 0 : Math.sign(dy) * Math.max(0, Math.abs(dy) - rowH * 1.6);
    if (rest !== g.page) { window.scrollBy({ top: rest - g.page, behavior: "instant" as ScrollBehavior }); g.page = rest; }
  };
  const rowsUp = (e: PointerEvent) => {
    const g = feed.current;
    if (!g || g.id !== e.pointerId) return;
    feed.current = null;
    if (!g.on) return;
    setFeeding(false);
    noClick.current = performance.now() + 280;
    slide(Math.abs(g.f) > 0.27 ? Math.sign(g.f) : 0, g.f, 230);
  };

  // ---- listening ----
  const readFrom = (i: number) => {
    cancelAnimationFrame(sliding.current);
    busyRows.current = false;
    setF(0);
    setRow(i);
    const line = headlines[i];
    if (!line) return;
    say(line, () => {
      if (i + 1 < headlines.length) readFrom(i + 1);
      else { stop(); setRow(0); }
    });
  };
  const listen = () => { if (speaking) stop(); else readFrom(row); };
  const setVolume = (v: number) => {
    setLoud(v);
    volume.current = v;
  };

  const tune = (s: Station, id: string | null = null) => {
    if (!room[s].length) return;
    setPick({ station: s, id });
  };

  // ---- moving by itself ----
  const free = near && visible && !away && !stopped && !focused && !listOpen;
  useEffect(() => {
    if (!free || reduced && paused === null || overStories || turning || pages.length < 2) return;
    let t = window.setTimeout(function go() {
      if (busyRows.current) { t = window.setTimeout(go, 850); return; }
      turn(1, false);
    }, GUIDE_MS);
    return () => clearTimeout(t);
  }, [free, reduced, paused, overStories, turning, pages.length, page, turn]);
  useEffect(() => {
    if (!free || speaking || overRows || feeding || !canSlide) return;
    let t = window.setTimeout(function go() {
      if (engine.current?.busy) { t = window.setTimeout(go, 300); return; }
      slide(1);
    }, ROW_MS);
    return () => clearTimeout(t);
  }, [free, speaking, overRows, feeding, canSlide, row, slide]);

  if (!edition) return null;
  const href = `/news/${edition.slug}`, date = dateLabel(edition.created_at), number = (i: number) => String(i + 1).padStart(2, "0");
  const showRows = canSlide ? [-1, ...radioRows(shown + 1, 0, shown + 1)] : radioRows(count, 0, shown);
  const place = (j: number) => ({ "--j": j }) as CSSProperties;
  const many = pages.length > 1;
  const turned = { "--p": (page + 1) / pages.length } as CSSProperties;
  const hover = (set: (v: boolean) => void) => ({
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === "mouse") set(true); },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") set(false); },
  });
  const picker = (
    <select aria-label="Choose an earlier Rundown" value={edition.id} onChange={(e) => tune(station, e.target.value)}>
      {list.map((e) => <option key={e.id} value={e.id}>{dateLabel(e.created_at)}</option>)}
    </select>
  );

  return (
    <section id="guides" aria-labelledby="guides-title" className="rr bg-gradient-to-b from-slate-50 to-white dark:from-background dark:to-background">
      <div
        ref={wrap}
        className={`rr-wrap${near ? " rr-near" : ""}${live ? " rr-live" : ""}${speaking ? " rr-speaking" : ""}`}
        onFocus={(e) => setFocused((e.target as Element).matches(":focus-visible"))}
        onBlur={() => setFocused(false)}
      >
        <h2 id="guides-title" className="sr-only">Guides: Tech, explained for real life</h2>
        <div
          ref={stage} className="rr-stage"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onClickCapture={swallow} onDragStart={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey || !(e.target as Element).closest("[data-magazine]")) return;
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); turn(e.key === "ArrowRight" ? 1 : -1); }
          }}
        >
          <div className="rr-art rr-art-header" aria-hidden="true" />
          <div className="rr-art rr-art-guides" aria-hidden="true" />
          <div className="rr-art rr-art-radio" aria-hidden="true" />
          {/* The wide artwork has no words of its own. */}
          <div className="rr-title" aria-hidden="true"><b>Guides</b><i>Tech, explained for real life</i></div>
          <Link to="/blog" className="rr-all" aria-label="All guides"><span>All guides <ArrowRight aria-hidden="true" /></span></Link>

          {/* The magazine */}
          {[0, 1, 2].map((i) => {
            const g = pages[page]?.[i];
            return g && (
              <Link key={i} to={`/blog/${g.slug}`} data-magazine className={`rr-slot rr-slot-${i}`} title={live ? g.title : undefined} draggable={false} onClick={openStory(i)} {...hover(setOverStories)}>
                <span className="rr-face">
                  {!live && <img src={cover(g.cover_image)} alt="" loading="lazy" decoding="async" onError={(e) => { if (e.currentTarget.src !== fallbackImage) e.currentTarget.src = fallbackImage; }} />}
                  <span className="rr-words"><small>{meta(g)}</small>{g.title}</span>
                </span>
              </Link>
            );
          })}
          <canvas ref={canvas} className="rr-page" aria-hidden="true" />
          {many && live && (
            <button type="button" data-magazine className="rr-corner" aria-label="Next guides, folded corner" onClick={() => turn(1)} {...hover(setOverStories)} />
          )}
          {many && (
            <>
              <div className="rr-nav" data-magazine {...hover(setOverStories)}>
                <button type="button" aria-label="Previous guides" onClick={() => turn(-1)}>‹</button>
                <span aria-hidden="true" style={turned}>{page + 1} / {pages.length}<i className="rr-line" /></span>
                <button type="button" aria-label="Next guides" onClick={() => turn(1)}>›</button>
              </div>
              <button type="button" data-magazine className="rr-edge rr-edge-prev" aria-label="Previous guides" onClick={() => turn(-1)}><ArrowLeft aria-hidden="true" /></button>
              <button type="button" data-magazine className="rr-edge rr-edge-next" aria-label="Next guides" onClick={() => turn(1)}><ArrowRight aria-hidden="true" /></button>
              <span className="rr-count" aria-hidden="true" style={turned}>{page + 1} / {pages.length}<i className="rr-line" /></span>
            </>
          )}

          {/* The radio */}
          <div className="rr-screen" role="group" aria-label="Daily Rundown">
            <h3>Daily Rundown</h3>
            {(["world", "africa"] as const).map((s) => (
              <button key={s} type="button" className="rr-station" aria-pressed={station === s} disabled={!room[s].length} onClick={() => tune(s)}>{NAMES[s]}</button>
            ))}
            {got === "failed" ? <p className="rr-note">The headlines could not load. The full edition is below.</p> : (
              <ul ref={rows} className="rr-rows" {...hover(setOverRows)} onPointerDown={rowsDown} onPointerMove={rowsMove} onPointerUp={rowsUp} onPointerCancel={rowsUp}>
                {!count && radioRows(shown, 0, shown).map((j) => <li key={j} style={place(j)}><span className="is-wait" /></li>)}
                {count > 0 && showRows.map((j) => {
                  const i = (row + j + count) % count, spare = canSlide && (j < 0 || j >= shown);
                  return (
                    <li key={j} style={place(j)} aria-hidden={spare || undefined}>
                      <button type="button" tabIndex={spare ? -1 : undefined} className={speaking && (canSlide ? j === 0 : i === row) ? "is-lit" : undefined} title={headlines[i]} aria-label={headlines[i]} onClick={() => setListOpen(true)}>
                        <b>{number(i)}</b><span className={concise(headlines[i]).length > 27 ? (concise(headlines[i]).length > 44 ? "is-long is-longer" : "is-long") : undefined}>{concise(headlines[i])}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {count > 0 && <i className="rr-line rr-heard" aria-hidden="true" style={{ "--p": (row + 1) / count } as CSSProperties} />}
            <Link to={href} className="rr-read" aria-label={`Read the full Rundown of ${date}: ${editionTheme(edition.title)}`}>Read {date} →</Link>
          </div>
          <div className="rr-mesh" aria-hidden="true" />
          <div className="rr-needle" data-station={station} aria-hidden="true" />
          <button
            type="button" className="rr-dial" aria-label={`Change station. Now on ${NAMES[station]}`}
            style={{ transform: `rotate(${(station === "world" ? -68 : 73) + row * 6}deg)` }}
            onClick={() => tune(station === "world" ? "africa" : "world")}
          />
        </div>

        <div className="rr-bar">
          <button type="button" className="rr-back" aria-label="Previous headline" onClick={() => step(-1)} disabled={count < 2}><SkipBack className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" className="rr-listen" onClick={listen} disabled={missing || !count}>
            {speaking ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}{speaking ? "Stop" : "Listen"}
          </button>
          <button type="button" className="rr-on" aria-label="Next headline" onClick={() => step(1)} disabled={count < 2}><SkipForward className="h-4 w-4" aria-hidden="true" /></button>
          <button type="button" className="rr-list" onClick={() => setListOpen(true)}><List className="h-4 w-4" aria-hidden="true" />Headlines</button>
          {speaking && (
            <label className="rr-volume"><Volume2 className="h-4 w-4" aria-hidden="true" /><span className="sr-only">Volume</span>
              <input type="range" min="0" max="1" step="0.05" value={loud} onChange={(e) => setVolume(Number(e.target.value))} onPointerUp={() => readFrom(row)} onKeyUp={() => readFrom(row)} />
            </label>
          )}
          {picker}
          <button type="button" className="rr-move" aria-pressed={stopped} onClick={() => setPaused(!stopped)}>
            {stopped ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}{stopped ? "Resume motion" : "Pause motion"}
          </button>
        </div>
        <p className="sr-only" aria-live="polite">{said}</p>
      </div>

      {/* Its button lies on the desk with the others; the list opens under the picture (brought into view on the wide desk). */}
      <details className="rr-every" onToggle={(e) => { const d = e.currentTarget; if (d.open && !phone) d.querySelector("ul")?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); }}>
        <summary>See all {pages.flat().length} guides<span>{"\u00a0in this issue"}</span></summary>
        <ul>
          {pages.flat().map((g) => <li key={g.slug}><Link to={`/blog/${g.slug}`}>{g.title}<small>{meta(g)}</small></Link></li>)}
        </ul>
      </details>
      {missing && <p role="status" className="px-4 py-2 text-center text-sm text-muted-foreground">This device has no built-in reading voice. The headlines are all here to read.</p>}

      <Dialog open={listOpen} onOpenChange={setListOpen}>
        <DialogContent className="max-h-[86svh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl p-5">
          <DialogTitle className="pr-8 text-xl font-bold leading-tight">{editionTheme(edition.title)}</DialogTitle>
          <DialogDescription>{NAMES[station]} · {date}</DialogDescription>
          <div className="flex flex-wrap gap-2">
            {(["world", "africa"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={station === s} disabled={!room[s].length} onClick={() => tune(s)}
                className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${station === s ? "border-foreground bg-foreground text-background" : "border-border"}`}>{NAMES[s]}</button>
            ))}
            <span className="[&>select]:min-h-[44px] [&>select]:rounded-full [&>select]:border [&>select]:border-border [&>select]:bg-background [&>select]:px-4 [&>select]:text-sm [&>select]:font-semibold">{picker}</span>
          </div>
          {got === "failed" ? <p className="text-sm">The headlines could not load. Open the full edition below.</p> : !count ? <p className="text-sm text-muted-foreground">Loading…</p> : (
            <ol className="divide-y divide-border">
              {headlines.map((h, i) => (
                <li key={i}>
                  <button type="button" aria-label={`Listen: ${h}`} disabled={missing} onClick={() => readFrom(i)}
                    className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-[15px] font-semibold leading-snug ${speaking && row === i ? "bg-amber-100 dark:bg-amber-400/20" : ""}`}>
                    <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{i + 1}</span><span className="flex-1">{h}</span>
                    {!missing && <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ol>
          )}
          {speaking && <button type="button" onClick={stop} className="min-h-[44px] rounded-full border border-border px-5 text-sm font-semibold">Stop reading</button>}
          <Link to={href} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-foreground px-5 font-bold text-background">Read the full edition <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </DialogContent>
      </Dialog>
    </section>
  );
}
