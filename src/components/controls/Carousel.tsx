// What the two card rows on the homepage (Cyber Awareness and Creepy Tech) share: moving on by itself, waiting
// while somebody reads, swiping, dragging, arrow keys, and the row of buttons under the cards.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { takeTurn, useLocalPause, useZone } from "@/lib/motionPolicy";
import { Key } from "./Key";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** After a finger leaves the cards they wait this long before moving on by themselves again. */
const AFTER_TOUCH_MS = 15_000;
/** Sideways movement that makes a press a drag, and a drag a turn. */
const DRAG_PX = 7, TURN_PX = 40;

interface Options {
  /** The cards, in order. */
  ids: string[];
  /** How long each card stays. */
  dwell: number;
  /** How long a change takes. */
  glide: number;
  /** The reader is open. */
  open: boolean;
}

export function useCarousel({ ids, dwell, glide, open }: Options) {
  const root = useRef<HTMLDivElement>(null);
  const active = useZone(root);
  const { mode, paused, toggle, stop } = useLocalPause();
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const [touched, setTouched] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [said, setSaid] = useState("");
  const n = ids.length;
  const pos = n ? ((index % n) + n) % n : 0;
  const running = active && !open && !paused && !hover && !touched && !dragging && n > 1;

  // A fresh list from the database keeps the card that is on show.
  const key = ids.join();
  const on = useRef({ key, id: ids[0] });
  useIsoLayoutEffect(() => {
    if (on.current.key !== key) {
      const at = ids.indexOf(on.current.id);
      on.current.key = key;
      setIndex(at < 0 ? 0 : at);
    } else on.current.id = ids[pos];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, pos]);

  // One change at a time: a second tap while the cards slide is done right after.
  const sliding = useRef(0), waiting = useRef(0);
  const refocus = useRef(false);
  const time = mode === "full" ? glide : 0;
  const move = useCallback((step: number, byHand = true) => {
    if (sliding.current) { if (byHand) waiting.current = step; return; }
    setIndex((i) => i + step);
    if (byHand && !refocus.current) setSaid(`Article ${((pos + step + n) % n) + 1} of ${n}`);
    sliding.current = window.setTimeout(() => {
      sliding.current = 0;
      const next = waiting.current;
      waiting.current = 0;
      if (next) again.current(next);
    }, time + 20);
  }, [n, pos, time]);
  const again = useRef(move);
  again.current = move;
  useEffect(() => () => clearTimeout(sliding.current), []);

  // The line under the cards is the clock. When it is full, the next card comes, unless another section has just changed.
  const live = useRef(running);
  live.current = running;
  const retry = useRef(0);
  const full = () => {
    clearTimeout(retry.current);
    if (live.current && !sliding.current && takeTurn()) again.current(1, false);
    else retry.current = window.setTimeout(full, 300);
  };
  useEffect(() => () => clearTimeout(retry.current), [index, paused]);

  // The focused card slides away on an arrow key, so focus follows to the new first card.
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const first = root.current?.querySelector<HTMLElement>('[data-slot="0"]');
    (first?.matches("button") ? first : first?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
  }, [index]);

  const idle = useRef(0);
  const touch = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    setTouched(true);
    clearTimeout(idle.current);
    idle.current = window.setTimeout(() => setTouched(false), AFTER_TOUCH_MS);
  };
  useEffect(() => () => clearTimeout(idle.current), []);

  const drag = useRef<{ id: number; x: number; dx: number } | null>(null);
  const blockClick = useRef(0);
  const endDrag = (view: HTMLElement, commit: boolean) => {
    const d = drag.current;
    drag.current = null;
    view.style.removeProperty("--drag");
    setDragging(false);
    if (!d || Math.abs(d.dx) < DRAG_PX) return;
    blockClick.current = Date.now() + 320;
    if (commit && Math.abs(d.dx) > TURN_PX) move(d.dx < 0 ? 1 : -1);
  };

  return {
    n, pos, index, dwell, glide, paused, mode, said, full,
    previous: () => move(-1),
    next: () => move(1),
    toggle: () => { setTouched(false); clearTimeout(idle.current); toggle(); },
    /** False for the click that ends a drag. */
    tapped: (e: { detail: number }) => !e.detail || Date.now() > blockClick.current,
    rootProps: {
      ref: root, role: "region", "aria-roledescription": "carousel", "data-run": running,
      onPointerDown: touch,
      // Somebody using the keyboard decides when the cards move on, until they press Play.
      onFocus: (e: FocusEvent) => { if (!paused && mode === "full" && e.target.matches(":focus-visible")) stop(); },
      onKeyDown: (e: KeyboardEvent) => {
        // The reader and the line below have their own arrow keys.
        if (open || e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
        e.preventDefault();
        refocus.current = !sliding.current && !!(e.target as HTMLElement).closest("[data-slot]");
        move(e.key === "ArrowRight" ? 1 : -1);
      },
    },
    viewProps: {
      "data-drag": dragging || undefined,
      onPointerEnter: (e: PointerEvent) => setHover(e.pointerType === "mouse"),
      onPointerLeave: () => setHover(false),
      onDragStart: (e: { preventDefault(): void }) => e.preventDefault(),
      onPointerDown: (e: PointerEvent) => { if (e.button === 0 && e.isPrimary && n > 1 && !sliding.current) drag.current = { id: e.pointerId, x: e.clientX, dx: 0 }; },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        if (e.pointerType === "mouse" && !e.buttons) return endDrag(e.currentTarget, false);
        d.dx = e.clientX - d.x;
        if (Math.abs(d.dx) < DRAG_PX) return;
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        e.currentTarget.style.setProperty("--drag", `${d.dx}px`);
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => endDrag(e.currentTarget, true),
      onPointerCancel: (e: PointerEvent<HTMLElement>) => endDrag(e.currentTarget, false),
    },
  };
}

/** Previous, the line, pause or play, next: in the space under the cards. */
export function CarouselControls({ carousel: c, skin, counter }: { carousel: ReturnType<typeof useCarousel>; skin: string; counter?: ReactNode }) {
  if (c.n < 2) return null;
  return (
    <div className={`tk-row ${skin}`}>
      <Key glyph="previous" label="Previous article" onClick={c.previous} />
      <span className="tk-track">
        {counter}
        {/* Moving by itself: how long this card still stays. By hand: where you are in the row. */}
        {c.paused
          ? <i className="tk-at" style={{ width: `${((c.pos + 1) / c.n) * 100}%` }} />
          : <i key={c.index} className="tk-clock" style={{ animationDuration: `${c.dwell}ms`, animationDelay: `${c.glide}ms` }} onAnimationEnd={c.full} />}
      </span>
      <Key
        glyph={c.paused ? "play" : "pause"}
        label={c.mode !== "full" ? "Play carousel: opens motion preferences" : c.paused ? "Play carousel" : "Pause carousel"}
        onClick={c.toggle}
      />
      <Key glyph="next" label="Next article" onClick={c.next} />
      <p className="sr-only" aria-live="polite">{c.said}</p>
    </div>
  );
}
