// The gold strip at the foot of the homepage hero (owner's ask, 11 Dec 2026: "can users slide it
// themselves?"). It still slides slowly by itself, but a finger (or a mouse drag) can now push it
// either way. It waits 3 seconds after the finger lifts, then carries on sliding by itself, so it is
// never left stuck. A plain tap on an item still opens it. A mouse resting on it, or keyboard focus
// inside it, pauses it as before. It has its own pause button at the right (Phase 3, 2 Jan 2027), and
// follows the site's motion setting; standing still, it can be pushed by hand, or with the keyboard.
//
// The movement is drawn with a transform (not by scrolling the box), so it stays smooth on phones,
// and two copies of the list sit side by side so it loops without a gap (CSS: .hp-tape in index.css).
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Key } from "@/components/controls/Key";
import { useLocalPause, watchZone } from "@/lib/motionPolicy";

export type TapeItem = { to: string; text: string };

/** Pixels a second when it slides by itself (the pace it always had), whatever the length of the list. */
const SPEED = 38;
/** A focused item stops this far from the left edge, clear of the fade. */
const EDGE_PX = 36;
/** After the finger lifts, wait this long before sliding by itself again. */
const RESUME_AFTER_MS = 3_000;
/** A finger has to move this far sideways before it counts as a push, not a tap. */
const DRAG_START_PX = 6;

export default function HeroTape({ items }: { items: TapeItem[] }) {
  const { mode, paused, toggle } = useLocalPause();
  // Enough copies of the list to fill the widest screen with no gap.
  const [copies, setCopies] = useState(2);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const wrapRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const run = runRef.current;
    const first = firstRef.current;
    if (!wrap || !run || !first) return;

    let offset = 0; // how far the strip has moved to the left, in pixels
    let loop = first.offsetWidth; // width of one copy of the list
    let hover = false;
    let focused = false;
    let resumeAt = 0;
    let onScreen = true;

    // The finger (or mouse button) currently pressed on the strip, if any.
    let press: { id: number; startX: number; startOffset: number; dragging: boolean } | null = null;
    // After a mouse drag the browser still sends a click; ignore clicks only in this short moment.
    // (A finger swipe sends no click at all, so a lasting flag would eat the next real tap.)
    let swallowUntil = 0;

    const wrapAround = (o: number) => (loop > 0 ? ((o % loop) + loop) % loop : 0);
    const draw = () => {
      run.style.transform = `translate3d(${-offset}px,0,0)`;
    };

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      if (!pausedRef.current && !hover && !focused && !press && now >= resumeAt && loop > 0) {
        offset = wrapAround(offset + (SPEED / 1000) * dt);
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame || !onScreen) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // The list grows when the live facts arrive, so keep its width up to date.
    const sizes = new ResizeObserver(() => {
      loop = first.offsetWidth;
      if (loop) setCopies(Math.max(2, Math.ceil(wrap.offsetWidth / loop) + 1));
      offset = wrapAround(offset);
      draw();
    });
    sizes.observe(first);
    sizes.observe(wrap);

    // Only animate while the strip is on screen (saves the phone's battery).
    const unwatch = watchZone(wrap, (active) => {
      onScreen = active;
      if (onScreen) start();
      else stop();
    });

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      swallowUntil = 0; // a fresh press is never part of the last drag
      press = { id: e.pointerId, startX: e.clientX, startOffset: offset, dragging: false };
    };
    const move = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      // The mouse button was let go somewhere we never heard about (e.g. outside the browser): end it.
      if (e.pointerType === "mouse" && e.buttons === 0) return up(e);
      const dx = e.clientX - press.startX;
      if (!press.dragging) {
        if (Math.abs(dx) < DRAG_START_PX) return;
        press.dragging = true;
        // Hold on to the finger only once it is a real push: before that a tap must still reach the link.
        wrap.setPointerCapture(e.pointerId);
        wrap.classList.add("is-dragging");
      }
      offset = wrapAround(press.startOffset - dx);
      draw();
    };
    // Listened for on the whole window (Codex, PR #97): a press that leaves the strip up/down before
    // it turns into a push is never captured, and letting go outside must still end it.
    function up(e: PointerEvent) {
      if (!press || e.pointerId !== press.id) return;
      if (press.dragging) {
        swallowUntil = performance.now() + 400; // a push is not a tap: don't open the link under it
        wrap.classList.remove("is-dragging");
      }
      // A cancelled touch that never pushed sideways is the page scrolling up/down: carry on at once.
      const scrolledAway = e.type === "pointercancel" && !press.dragging;
      resumeAt = scrolledAway ? 0 : performance.now() + RESUME_AFTER_MS;
      press = null;
    }
    const click = (e: MouseEvent) => {
      if (performance.now() > swallowUntil) return;
      swallowUntil = 0;
      e.preventDefault();
      e.stopPropagation();
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = true;
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hover = false;
    };
    const focusIn = (e: FocusEvent) => {
      // Only keyboard focus pauses the strip: a mouse click or a tap also focuses the link, and that
      // must not leave the strip stuck (the very thing the owner noticed).
      const link = e.target as HTMLElement;
      let keyboard = false;
      try {
        keyboard = link.matches(":focus-visible");
      } catch {
        keyboard = false; // very old browsers without :focus-visible
      }
      focused = keyboard;
      // Keyboard users: slide the focused item into view.
      if (keyboard && run.contains(link)) {
        const inRun = link.getBoundingClientRect().left - run.getBoundingClientRect().left;
        // The very first item may need a little room on its left, so this can be a small minus. Not wrapped here:
        // that would show the hidden copy and push the focused one off screen (Codex, PR #97).
        offset = inRun - EDGE_PX;
        draw();
      }
    };
    const focusOut = (e: FocusEvent) => {
      if (!wrap.contains(e.relatedTarget as Node | null)) focused = false;
    };
    // A sideways wheel or trackpad push.
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      offset = wrapAround(offset + e.deltaX);
      resumeAt = performance.now() + RESUME_AFTER_MS;
      draw();
    };
    const noNativeDrag = (e: DragEvent) => e.preventDefault();

    wrap.addEventListener("pointerdown", down);
    wrap.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    wrap.addEventListener("click", click, true);
    wrap.addEventListener("pointerenter", enter);
    wrap.addEventListener("pointerleave", leave);
    wrap.addEventListener("focusin", focusIn);
    wrap.addEventListener("focusout", focusOut);
    wrap.addEventListener("dragstart", noNativeDrag);
    wrap.addEventListener("wheel", wheel, { passive: false });
    start();

    return () => {
      stop();
      sizes.disconnect();
      unwatch();
      wrap.removeEventListener("pointerdown", down);
      wrap.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      wrap.removeEventListener("click", click, true);
      wrap.removeEventListener("pointerenter", enter);
      wrap.removeEventListener("pointerleave", leave);
      wrap.removeEventListener("focusin", focusIn);
      wrap.removeEventListener("focusout", focusOut);
      wrap.removeEventListener("dragstart", noNativeDrag);
      wrap.removeEventListener("wheel", wheel);
    };
  }, []);

  return (
    <div className="hp-strip">
      <div ref={wrapRef} className="hp-tape">
      <div ref={runRef} className="hp-tape-run">
        {Array.from({ length: copies }, (_, copy) => (
          <ul
            key={copy}
            ref={copy === 0 ? firstRef : undefined}
            aria-hidden={copy > 0 ? true : undefined}
            className="flex items-center gap-8 pr-8 py-3 text-sm md:text-[15px] font-bold whitespace-nowrap"
          >
            {items.map((item, i) => (
              <li key={i} className="flex items-center gap-8">
                <Link
                  to={item.to}
                  draggable={false}
                  tabIndex={copy > 0 ? -1 : undefined}
                  className="hover:underline underline-offset-4"
                >
                  {item.text}
                </Link>
                <i aria-hidden="true" />
              </li>
            ))}
          </ul>
        ))}
      </div>
      </div>
      <Key
        glyph={paused ? "play" : "pause"}
        label={mode !== "full" ? "Play news strip: opens motion preferences" : paused ? "Play news strip" : "Pause news strip"}
        onClick={toggle}
      />
    </div>
  );
}
