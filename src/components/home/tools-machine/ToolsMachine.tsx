// Homepage "Free tools" (owner's designs, 29 Dec 2026): the red hinged toolbox (./light) in both modes.
// 13 The Vending Machine, the earlier dark look, is kept and can be switched back on in ./look.ts.
// One set of controls serves both looks; the site's own light/dark class picks the look in CSS, so the
// prerendered page is right in either theme. The people, tools, tags, starting choices and saved choices
// are the ones TryToolSection.tsx already uses.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type TouchEvent } from "react";
import { Link } from "react-router-dom";
import { Globe2 } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { allTools, getToolById, type Tool } from "@/data/tools";
import { PERSONAS, START_ON, STORAGE_KEY, TOOLS, type Badge, type ToolPick } from "../TryToolSection";
import { matchTools, pageOf, savedChoices, type Match } from "./model";
import { BOX_IN_DARK, isMachine, sectionCss } from "./look";
import { Glyph } from "@/components/controls/Key";
import { holdMotion, onMotionChange } from "@/lib/motionPolicy";
import { lessMotion, turnPage, type Motion } from "./motion";
import { LightBox, LightTool } from "./light/LightToolbox";
import { boxLoading, hoverTurn, loadAhead, loadTurn, playLight, playShut, toolsReady } from "./light/motion";
import css from "./tools-machine.css?inline";
import lightCss from "./light/light-toolbox.css?inline";
import darkBoxCss from "./light/dark-toolbox.css?inline";

const STYLES = sectionCss(css, lightCss, darkBoxCss);

type Shown = Match<ToolPick, Tool>;
// Once a visitor has seen the toolbox open, it is open when they come back.
const OPENED_KEY = "techtrendi-toolbox-opened";
const openedBefore = () => { try { return localStorage.getItem(OPENED_KEY) === "1"; } catch { return false; } };
const rememberOpened = () => { try { localStorage.setItem(OPENED_KEY, "1"); } catch { /* it simply opens again next time */ } };

type Turn = { n: number; dir: 1 | -1; old: Shown[] | null };
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const WHERE: Record<Exclude<Badge, null>, string> = {
  gh: "Ghana only", six: "6 countries", africa: "African countries", any: "Works anywhere",
};

// Tools that have their own artwork in public/home-tools/dark.
const PHOTO = ["caption", "hash", "price", "fx"];
const DRAWN = ["tax", "pay", "salcmp", "rate", "inv", "varb", "contract", "reg", "track", "cv", "cover", "yt", "monet", "trivia", "sit", "life"];
const art = (key: string) => (PHOTO.includes(key) ? key + ".webp" : DRAWN.includes(key) ? key + ".svg" : null);

// Name plates in the light toolbox when it is narrow (phones). The full name is still read out and shown on hover.
const SHORT: Record<string, string> = {
  tax: "Ghana Tax", pay: "Paycheck", salcmp: "Salary Compare", rate: "Hourly Rate", inv: "Invoices", varb: "Income Budget",
  price: "Pricing", contract: "Contracts", reg: "Business Guide", track: "Job Tracker", cv: "Resume Builder", cover: "Cover Letter",
  caption: "Caption Generator", hash: "Hashtag Analyzer", yt: "YouTube Titles", monet: "Creator Income", trivia: "Tech Trivia",
  sit: "Sitting Time", fx: "Currency Converter", life: "Life Progress",
};

function Mark({ kind, className = "" }: { kind: Exclude<Badge, null>; className?: string }) {
  return <i aria-hidden="true" className={`${className} tm-${kind}`}>{kind === "gh" ? null : kind === "six" ? "6" : <Globe2 />}</i>;
}

function Where({ kind }: { kind: Badge }) {
  return kind ? <em className="tm-where"><Mark kind={kind} />{WHERE[kind]}</em> : null;
}

function Tile({ item: { key, pick, tool }, off, onHover }: { item: Shown; off: boolean; onHover: (e: PointerEvent<HTMLElement>) => void }) {
  const file = art(key);
  const [broken, setBroken] = useState(!file);
  // A picture can fail before React is listening.
  const check = (img: HTMLImageElement | null) => { if (img && img.complete && img.currentSrc && !img.naturalWidth) setBroken(true); };
  return (
    <Link to={tool.href} className="tm-tile" title={tool.title} draggable={false} tabIndex={off ? -1 : undefined} onPointerEnter={onHover}
      aria-label={(SHORT[key] && !tool.title.includes(SHORT[key]) ? `${SHORT[key]}: ` : "") + (pick.badge ? `${tool.title}. ${WHERE[pick.badge]}` : tool.title)}>
      {broken ? <pick.icon className="tm-ond" aria-hidden="true" /> : (
        <img ref={check} className="tm-ond" src={`/home-tools/dark/${file}`} alt="" width={120} height={120}
          loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
      )}
      <span className="tm-plate">{tool.title}<Where kind={pick.badge} /></span>
      <LightTool name={key} title={tool.title} short={SHORT[key] || tool.title} ghana={pick.badge === "gh"} icon={pick.icon} />
      {pick.badge && <Mark kind={pick.badge} className="tm-dot" />}
    </Link>
  );
}

function Batch({ items, off, onReset, onHover }: { items: Shown[]; off: boolean; onReset: () => void; onHover: (e: PointerEvent<HTMLElement>) => void }) {
  // React 18 has no `inert` prop, so it is passed as a plain attribute.
  const away = off ? { inert: "", "aria-hidden": true } : {};
  return (
    <div className={off ? "tm-batch tm-old" : "tm-batch"} {...away}>
      {[0, 1].map((row) => (
        <div key={row} className="tm-shelf">
          {[0, 1].map((col) => {
            const item = items[row * 2 + col];
            return item ? <Tile key={item.tool.id} item={item} off={off} onHover={onHover} /> : <div key={col} />;
          })}
        </div>
      ))}
      {!items.length && !off && <button type="button" className="tm-reset" onClick={onReset}>Restore suggested categories</button>}
    </div>
  );
}

export default function ToolsMachine() {
  const [on, setOn] = useState<string[]>(START_ON);
  const [wanted, setWanted] = useState(0);
  const [turn, setTurn] = useState<Turn>({ n: 0, dir: 1, old: null });
  const [seen, setSeen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Waiting, closed, for its one opening. The page itself is built with the box open, so its links always work.
  const [waiting, setWaiting] = useState(false);
  const { resolvedTheme } = useTheme();

  const root = useRef<HTMLElement>(null);
  const total = useRef<HTMLElement>(null);
  const prev = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewAll = useRef<HTMLButtonElement>(null);
  const motion = useRef<Motion | null>(null);
  const focusAfter = useRef<"step" | "reset" | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(-Infinity);
  // The machine has been scrolled to; it is on screen now; the light toolbox has had its one opening.
  const arrived = useRef(false);
  const visible = useRef(true);
  const lightOpened = useRef(false);
  const hover = useRef<(() => void) | null>(null);

  const matches = matchTools(on, PERSONAS, TOOLS, getToolById);
  const { page, start, end, first, last } = pageOf(matches.length, wanted);
  const items = matches.slice(start, end);
  const range = matches.length ? `${start + 1}–${end} of ${matches.length}` : "Choose a category";
  const shownCount = useRef(matches.length);
  // The page the visitor is heading for: the next one, or the one before when going back.
  const coming = useRef({ now: [] as string[], next: [] as string[] });
  const ahead = turn.dir === 1 ? matches.slice(end, end + 4) : matches.slice(Math.max(0, start - 4), start);
  coming.current = { now: items.map((m) => m.key), next: ahead.map((m) => m.key) };
  const getAhead = useCallback((mine: Motion) => {
    const { now, next: after } = coming.current;
    if (mine.light) loadAhead(now, after, () => coming.current.now.join() === now.join() && visible.current);
  }, []);
  // With no category chosen the light toolbox is shut, so it has no opening to play.
  const empty = useRef(false);
  empty.current = !matches.length;
  const closed = waiting || !matches.length;
  const waitingNow = useRef(false);
  waitingNow.current = waiting;

  // The visitor's own choices come back after the first paint, so the prerendered page and the browser agree.
  useEffect(() => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* private mode: keep the starting choices */ }
    const saved = savedChoices(raw, PERSONAS);
    if (saved) setOn(saved);
  }, []);

  const change = (dir: 1 | -1) => setTurn((t) => ({ n: t.n + 1, dir, old: lessMotion() ? null : items }));

  const choose = (nextOn: string[]) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(nextOn)); } catch { /* not saved; the buttons still work */ }
    setOn(nextOn);
    setWanted(0);
    change(1);
  };
  const step = (dir: 1 | -1) => {
    if (dir === 1 ? last : first) return false;
    setWanted(page + dir);
    change(dir);
    return true;
  };

  // Play the change. A new change, a switch to reduced motion or leaving the page stops the one before.
  const dropOld = useCallback(() => setTurn((t) => (t.old ? { ...t, old: null } : t)), []);
  const settle = useCallback(() => {
    hover.current?.();
    motion.current?.cancel();
    motion.current = null;
    dropOld();
  }, [dropOld]);
  const run = useCallback((mine: Motion, hold = false) => {
    motion.current = mine;
    mine.done.then(() => { if (motion.current === mine) settle(); });
    if (hold) mine.animations.forEach((a) => a.pause());
    else { mine.start?.(); getAhead(mine); }
  }, [settle, getAhead]);
  // The first opening, held at its first frame until the machine comes into view.
  const prepare = useCallback(() => {
    motion.current?.cancel();
    motion.current = null;
    if (!root.current || lessMotion() || (!isMachine() && empty.current)) return;
    const mine = isMachine() ? turnPage(root.current, null, 1) : playLight(root.current, null, true);
    if (mine) run(mine, !arrived.current);
  }, [run]);
  useIsoLayoutEffect(() => {
    if (!turn.n) return;
    const from = shownCount.current;
    shownCount.current = matches.length;
    if (focusAfter.current === "reset") filters.current?.querySelector("button")?.focus({ preventScroll: true });
    if (focusAfter.current === "step") {
      const [used, other] = turn.dir === 1 ? [next.current, prev.current] : [prev.current, next.current];
      if (used?.disabled) other?.focus({ preventScroll: true });
    }
    focusAfter.current = null;
    const light = !isMachine();
    if (!turn.old || !root.current || lessMotion() || (light && arrived.current && !visible.current)) {
      if (light && arrived.current) lightOpened.current = true;
      settle();
      return;
    }
    hover.current?.();
    if (light && waitingNow.current && matches.length) { settle(); return; } // still closed: nothing to see change
    const emptied = light && !matches.length, refilled = light && !turn.old.length;
    if (emptied && (!turn.old.length || !arrived.current)) { settle(); return; }
    if (light && !emptied && (refilled || !lightOpened.current)) {
      lightOpened.current = arrived.current;
      dropOld();
      prepare();
      return () => motion.current?.cancel();
    }
    motion.current?.cancel();
    const oldPage = root.current.querySelector<HTMLElement>(".tm-old");
    const mine = emptied ? playShut(root.current, oldPage) : light ? playLight(root.current, oldPage, false) : turnPage(root.current, oldPage, turn.dir);
    if (!mine) { settle(); return; }
    run(mine);
    mine.gone?.then(() => { if (motion.current === mine) dropOld(); }, () => {});
    const count = from !== matches.length
      ? total.current?.animate([{ opacity: 0.3, transform: "translateY(25%)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 350, easing: "cubic-bezier(.22,.65,.28,1)" })
      : null;
    return () => { mine.cancel(); count?.cancel(); };
    // Only a new turn plays; the values above belong to that same render.
  }, [turn.n]);

  // With the machine in dark mode, the toolbox stops at once when the site goes dark; an opening nobody has seen yet is made again for the new look.
  useIsoLayoutEffect(() => {
    if (BOX_IN_DARK) return; // the same box in both modes: only its colours change
    hover.current?.();
    if (!motion.current) return;
    if (!arrived.current) prepare();
    else if (isMachine() && motion.current.light) { motion.current.cancel(); motion.current = null; }
  }, [resolvedTheme, prepare]);

  // Light to dark (or back) while the machine is in use: the same four tools move into the other machine.
  const themeWas = useRef(resolvedTheme);
  useEffect(() => {
    if (themeWas.current === resolvedTheme) return;
    themeWas.current = resolvedTheme;
    if (seen && !BOX_IN_DARK) change(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedTheme]);

  // Someone who has not seen it open yet finds the box closed (only when motion is on).
  useIsoLayoutEffect(() => {
    if (!isMachine() && window.IntersectionObserver && !lessMotion() && !openedBefore()) setWaiting(true);
    else if (!isMachine()) arrived.current = lightOpened.current = true;
  }, []);
  /** The one opening: by itself when the box is first seen, or at once when it is tapped. Never both. */
  const opening = useRef(false), fromPlate = useRef(false);
  const openBox = useCallback((byHand: boolean) => {
    fromPlate.current ||= byHand;
    if (opening.current || !root.current) return;
    opening.current = true;
    // Never an empty tray: the lid stays down until the tools' pictures are here.
    toolsReady(root.current).then(() => { rememberOpened(); setWaiting(false); });
  }, []);
  useIsoLayoutEffect(() => {
    if (waiting || !opening.current) return;
    opening.current = false;
    arrived.current = lightOpened.current = true;
    setSeen(true);
    if (fromPlate.current) root.current?.querySelector<HTMLElement>(".tm-batch:not(.tm-old) a")?.focus({ preventScroll: true });
    fromPlate.current = false;
    prepare();
  }, [waiting, prepare]);
  const tapPlate = () => {
    if (waiting && matches.length) { openBox(true); return; }
    opening.current = false;
    setWaiting(false);
    arrived.current = lightOpened.current = true;
    reset();
  };

  // The toolbox opens (or the shelves turn in) the first time the machine comes into view.
  useEffect(() => {
    const el = root.current, opening = el?.querySelector(".tm-opening");
    if (!el || !opening || !window.IntersectionObserver) { arrived.current = lightOpened.current = true; setSeen(true); return; }
    // The two signals can come in either order when someone jumps straight here.
    const near = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      near.disconnect();
      if (!motion.current && isMachine()) prepare();
    }, { rootMargin: "160px 0px" });
    const inView = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      // The toolbox waits until about half of it shows, so the opening is not missed.
      if (!isMachine() && !e.some((x) => x.intersectionRatio >= 0.45)) return;
      inView.disconnect();
      const open = () => {
        if (!root.current) return; // left the page meanwhile
        if (waitingNow.current) { openBox(false); return; }
        arrived.current = true;
        setSeen(true);
        if (!isMachine()) {
          // Already open: its tools get their turns ready for a visitor's mouse or the next page.
          lightOpened.current = true;
          if (!lessMotion()) { coming.current.now.forEach(loadTurn); loadAhead(coming.current.now, coming.current.next, () => visible.current); }
          return;
        }
        motion.current?.animations.forEach((a) => { if (a.playState === "paused") a.play(); });
        motion.current?.start?.();
        if (motion.current) getAhead(motion.current);
      };
      const loading = isMachine() ? null : boxLoading(el);
      if (loading) loading.then(open);
      else open();
    }, { threshold: [0.2, 0.45] });
    // Nothing in the toolbox keeps moving once it is off the screen.
    const away = new IntersectionObserver((e) => {
      visible.current = e[e.length - 1].isIntersecting;
      if (!visible.current && arrived.current && !isMachine()) settle();
    });
    near.observe(opening);
    inView.observe(opening);
    away.observe(opening);
    // Motion switched off: everything stops, and a box that was still waiting is simply open.
    const calm = onMotionChange(() => {
      if (!lessMotion()) return;
      settle();
      if (waitingNow.current) { arrived.current = lightOpened.current = true; setWaiting(false); setSeen(true); }
    });
    return () => {
      near.disconnect();
      inView.disconnect();
      away.disconnect();
      hover.current?.();
      calm();
      motion.current?.cancel();
      motion.current = null;
    };
  }, [settle, prepare, getAhead, openBox]);

  const press = (dir: 1 | -1) => { if (step(dir)) focusAfter.current = "step"; };
  const reset = () => { focusAfter.current = "reset"; choose(START_ON); };
  const replay = () => { settle(); prepare(); };
  const turnOver = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || isMachine() || lessMotion() || motion.current) return;
    hover.current?.();
    hover.current = hoverTurn(e.currentTarget);
  };

  // Sideways swipe changes the page; up and down still scrolls, and a swipe never opens a tool.
  const touchStart = (e: TouchEvent) => { touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
  const touchEnd = (e: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const x = e.changedTouches[0].clientX - from.x, y = e.changedTouches[0].clientY - from.y;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) {
      swipedAt.current = performance.now();
      step(x < 0 ? 1 : -1);
    }
  };
  const afterSwipe = (e: MouseEvent) => {
    if (e.detail && performance.now() - swipedAt.current < 450) { e.preventDefault(); e.stopPropagation(); }
  };

  const openList = () => {
    setQuery("");
    setListOpen(true);
    holdMotion("tool-list", true);
    dialog.current?.showModal();
  };
  // On a computer the cursor goes to the search box; on a phone that would cover the list with the keyboard.
  useEffect(() => {
    if (listOpen) dialog.current?.querySelector<HTMLElement>(window.matchMedia("(hover: hover)").matches ? "input" : ".tm-close")?.focus();
  }, [listOpen]);
  const found = matches.filter((m) => m.tool.title.toLowerCase().includes(query.trim().toLowerCase()));

  const batches = [{ n: turn.n, items, off: false }];
  if (turn.old) batches.unshift({ n: turn.n - 1, items: turn.old, off: true });
  const kinds = (["gh", "six", "africa", "any"] as const).filter((k) => items.some((m) => m.pick.badge === k));

  return (
    <section ref={root} id="free-tools" aria-labelledby="free-tools-title" className={"ttm border-y border-border" + (seen ? " tm-seen" : "") + (closed ? " tl-shut" : "")}>
      {/* In the page itself: a separate file would arrive late and make the section jump. */}
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <div className="tm-in">
        <div className="tm-machine">
          <div className="tm-controls">
            <h2 id="free-tools-title"><span className="tl-free">Free tools</span><span className="tl-name"><i>: </i>The TechTrendi <em>Toolbox</em></span></h2>
            <p>Choose one or more categories.</p>
            <div ref={filters} className="tm-filters" role="group" aria-label="Your categories">
              {PERSONAS.map((p) => (
                <button key={p.id} type="button" aria-pressed={on.includes(p.id)}
                  onClick={() => choose(on.includes(p.id) ? on.filter((x) => x !== p.id) : [...on, p.id])}>
                  {p.short}
                </button>
              ))}
            </div>
          </div>
          <div className="tm-cabinet">
            <div className="tm-mark" aria-hidden="true">TechTrendi</div>
            <div className="tm-count"><strong ref={total}>{matches.length}</strong> matching {matches.length === 1 ? "tool" : "tools"}</div>
            <div className="tm-opening">
              <LightBox />
              <div className="tm-drawer" {...(closed && BOX_IN_DARK ? { inert: "", "aria-hidden": true } : {})}>
                <div id="free-tools-gallery" className="tm-gallery" role="group" aria-label="Recommended tools"
                  onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={() => { touch.current = null; }} onClickCapture={afterSwipe}>
                  {batches.map((b) => <Batch key={b.n} items={b.items} off={b.off} onReset={reset} onHover={turnOver} />)}
                </div>
                <div className="tm-handle" />
              </div>
              {closed && (
                <button type="button" className="tl-open" onClick={tapPlate}>
                  <span>Open toolbox <Glyph name="up" /></span>
                </button>
              )}
            </div>
          </div>
          <div className="tm-keyline" aria-hidden="true">{kinds.map((k) => <Where key={k} kind={k} />)}</div>
          <div className="tm-navigator" role="group" aria-label="Tool navigation">
            <button ref={prev} type="button" className="tm-prev" aria-label="Previous tools" aria-controls="free-tools-gallery" disabled={first || closed} onClick={() => press(-1)} />
            <div>
              <b className="tm-range">{range}</b>
              <div className="tm-bar"><i style={{ transform: `scaleX(${matches.length ? end / matches.length : 0})` }} /></div>
            </div>
            <button ref={next} type="button" className="tm-next" aria-label="Next tools" aria-controls="free-tools-gallery" disabled={last || closed} onClick={() => press(1)} />
          </div>
        </div>
        <div className="tm-links">
          <button ref={viewAll} type="button" className="tm-matches" disabled={!matches.length} aria-haspopup="dialog" onClick={openList}>
            View all {matches.length} {matches.length === 1 ? "match" : "matches"}
          </button>
          <Link to="/tools" className="tm-all">All {allTools.length} tools</Link>
        </div>
        <button type="button" className="tl-replay" disabled={closed} onClick={replay}>Replay opening</button>
        <span className="tm-sr" role="status" aria-live="polite" aria-atomic="true">
          {turn.n ? (matches.length ? `Showing ${range} matching tools.` : "Choose a category to see tools.") : ""}
        </span>
      </div>
      <dialog ref={dialog} aria-labelledby="free-tools-list-title"
        onClose={() => { setListOpen(false); holdMotion("tool-list", false); viewAll.current?.focus({ preventScroll: true }); }}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        {listOpen && (
          <div>
            <div className="tm-top">
              <h3 id="free-tools-list-title">Your matches</h3>
              <button type="button" className="tm-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
            </div>
            <input type="search" aria-label="Find a tool" placeholder="Search tools…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="tm-list">
              {found.map((m) => <Link key={m.tool.id} to={m.tool.href}><span>{m.tool.title}</span><Where kind={m.pick.badge} /></Link>)}
              {!found.length && <p className="tm-empty" role="status">No matches. Try a shorter search.</p>}
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
