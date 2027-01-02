// The one place that decides whether things on the site may move (owner's Phase 3 package, 2 Jan 2027).
//   full    = everything as designed.
//   reduced = nothing moves by itself; buttons, swipes and pages still work.
//   paused  = the same, and every change is instant.
// Nothing chosen: the visitor's device setting decides ("reduce motion" = reduced, else full). A choice made
// in Preferences wins over the device. It is kept in this browser only and never sent anywhere.
//
// index.html sets <html data-motion> before the first paint with the same rules, so nothing flashes.
// React reads "full" while it attaches to the built page (useMotionMode), then the real answer: that keeps the
// first browser render equal to the built HTML (the old way, asking the device straight away, made React throw
// the page away and redraw it for everyone with "reduce motion" on).
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

export type MotionMode = "full" | "reduced" | "paused";
export const MOTION_MODES: readonly MotionMode[] = ["full", "reduced", "paused"];

/** Also written out in index.html. */
const KEY = "techtrendi-motion";
const VERSION = "v1:";
const canUse = typeof window !== "undefined" && typeof document !== "undefined";

let chosen: MotionMode | null = null;
let device: MediaQueryList | null = null;
const listeners = new Set<() => void>();

const parse = (raw: string | null): MotionMode | null =>
  (raw?.startsWith(VERSION) && MOTION_MODES.find((m) => m === raw.slice(VERSION.length))) || null;

export const motionMode = (): MotionMode => chosen ?? (device?.matches ? "reduced" : "full");
/** True when nothing may move by itself. */
export const lessMotion = () => motionMode() !== "full";

function apply() {
  const mode = motionMode(), root = document.documentElement;
  root.dataset.motion = mode;
  root.classList.toggle("reduce-motion", mode !== "full"); // older parts of the site listen to this class
  listeners.forEach((tell) => tell());
}

if (canUse) {
  try { chosen = parse(window.localStorage.getItem(KEY)); } catch { /* storage blocked: the device setting decides */ }
  device = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  device?.addEventListener?.("change", () => { if (!chosen) apply(); });
  window.addEventListener("storage", (e) => { if (e.key === KEY) { chosen = parse(e.newValue); apply(); } });
  apply();
}

/** The visitor's choice. Returns whether the browser kept it for next time. */
export function chooseMotion(mode: MotionMode): boolean {
  chosen = mode;
  let kept = false;
  try {
    window.localStorage.setItem(KEY, VERSION + mode);
    kept = window.localStorage.getItem(KEY) === VERSION + mode;
  } catch { /* still applies for this visit */ }
  apply();
  return kept;
}
/** The choice on show is the one kept in this browser. */
export function motionIsSaved(): boolean {
  try { return chosen !== null && parse(window.localStorage.getItem(KEY)) === chosen; } catch { return false; }
}

const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
export const onMotionChange = subscribe;
export const useMotionMode = () => useSyncExternalStore(subscribe, motionMode, () => "full" as MotionMode);

// ---- Opening Preferences from anywhere (phone menu, a section's play button while motion is off) ----
const ASK = "tt-preferences";
let asked = false;
export function openPreferences() {
  asked = true;
  window.dispatchEvent(new Event(ASK));
}
/** For the round button only. Also answers a request made before it had loaded. */
export function onOpenPreferences(open: () => void) {
  const answer = () => { asked = false; open(); };
  if (asked) answer();
  window.addEventListener(ASK, answer);
  return () => window.removeEventListener(ASK, answer);
}

// ---- Two sections never change at the same moment ----
const APART = 900;
let lastAuto = -APART;
/** Ask before an automatic change. False = another section has just changed; try again shortly. */
export function takeTurn() {
  const now = performance.now();
  if (now - lastAuto < APART) return false;
  lastAuto = now;
  return true;
}

// ---- Resting while nobody is looking: hidden tab, open pop-up, or scrolled away ----
const held = new Set<string>();
const watchers = new Set<() => void>();
const tellWatchers = () => watchers.forEach((w) => w());
let covered = false;
/** A full-screen pop-up that does not lock the page (the toolbox's own list). */
export function holdMotion(id: string, on: boolean) {
  if (on) held.add(id); else held.delete(id);
  tellWatchers();
}
const resting = () => document.hidden || covered || held.size > 0;
if (canUse) {
  document.addEventListener("visibilitychange", tellWatchers);
  // The site's pop-ups all lock the page behind them, in one of these two ways.
  const look = () => {
    const now = document.body.hasAttribute("data-scroll-locked") || document.body.style.overflow === "hidden";
    if (now !== covered) { covered = now; tellWatchers(); }
  };
  const start = () => new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ["style", "data-scroll-locked"] });
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
}

const START_AT = 0.4, STOP_AT = 0.15;
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);
/**
 * True while enough of the section is on the screen to be worth moving. It starts at 40% and rests under 15%,
 * measured against the smaller of the section and the screen, so a section taller than a phone still counts.
 * While it rests the element carries `data-idle`, which stops its CSS movement too (index.css).
 */
export function watchZone(el: Element, tell: (active: boolean) => void): () => void {
  let near = false, was: boolean | null = null;
  const update = () => {
    const active = near && !resting();
    if (active === was) return;
    was = active;
    el.toggleAttribute("data-idle", !active);
    tell(active);
  };
  watchers.add(update);
  let io: IntersectionObserver | null = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((list) => {
      const e = list[list.length - 1];
      const room = Math.min(e.boundingClientRect.height, e.rootBounds?.height ?? window.innerHeight);
      const share = room > 0 ? e.intersectionRect.height / room : 0;
      near = near ? share >= STOP_AT : share >= START_AT;
      update();
    }, { threshold: STEPS });
    io.observe(el);
  } else near = true;
  update();
  return () => { io?.disconnect(); watchers.delete(update); el.removeAttribute("data-idle"); };
}
export function useZone(ref: RefObject<Element>): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => (ref.current ? watchZone(ref.current, setActive) : undefined), [ref]);
  return active;
}

/**
 * Waits `ms`, then calls `done`. Waiting stops whenever `run` is false and carries on with the time that was left,
 * so coming back never causes a jump; a new `key` (the next page, the next row) starts a fresh wait.
 * `done` returns false when it cannot act yet (something else is moving): it is asked again shortly.
 */
export function useDwell(run: boolean, ms: number, key: unknown, done: () => boolean | void) {
  const left = useRef(ms), was = useRef(key), act = useRef(done);
  act.current = done;
  useEffect(() => {
    if (was.current !== key) { was.current = key; left.current = ms; }
    if (!run) return;
    let from = performance.now(), timer = 0;
    const go = () => {
      from = performance.now();
      left.current = ms;
      if (act.current() === false) { left.current = 300; timer = window.setTimeout(go, 300); }
    };
    timer = window.setTimeout(go, left.current);
    return () => { clearTimeout(timer); left.current = Math.max(0, left.current - (performance.now() - from)); };
  }, [run, ms, key]);
}

/**
 * A section's own pause button. It always wins over the site setting when it says "pause"; when the site setting
 * says "no motion", Play does not quietly switch motion back on, it opens Preferences.
 */
export function useLocalPause() {
  const mode = useMotionMode();
  const [stopped, setStopped] = useState(false);
  const off = mode !== "full";
  return {
    mode,
    paused: stopped || off,
    stop: () => setStopped(true),
    toggle: () => { if (off) { setStopped(false); openPreferences(); } else setStopped(!stopped); },
  };
}
