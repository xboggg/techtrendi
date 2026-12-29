// The turning shelves of the dark vending machine, timed as in the design package. Light mode: light/motion.ts.
export const isDark = () => document.documentElement.classList.contains("dark");
export const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Motion = {
  animations: Animation[]; cancel: () => void; done: Promise<unknown>;
  /** Light toolbox only: `start` begins the drawn turns, `gone` is when the old page has left. */
  light?: true; start?: () => void; gone?: Promise<unknown>;
};

/** `old` is the page going out, or null when the machine opens for the first time. */
export function turnPage(root: HTMLElement, old: HTMLElement | null, dir: 1 | -1): Motion | null {
  const one = (s: string) => root.querySelector<HTMLElement>(s);
  const fresh = one(".tm-batch:not(.tm-old)"), cabinet = one(".tm-cabinet");
  if (!cabinet?.animate || !fresh) return null;
  const animations: Animation[] = [];
  const move = (el: Element | undefined, frames: Keyframe[], duration: number, extra: KeyframeAnimationOptions = {}) => {
    if (el) animations.push(el.animate(frames, { duration, easing: "cubic-bezier(.22,.65,.28,1)", ...extra }));
  };

  for (let row = 0; row < 2; row++) {
    if (old) move(old.children[row], [{ transform: "rotateX(0deg)", opacity: 1 }, { transform: `rotateX(${dir * 94}deg)`, opacity: 0 }], 360, { delay: row * 90, fill: "both" });
    move(fresh.children[row], [{ transform: `rotateX(${-dir * 90}deg)`, opacity: 0 }, { transform: `rotateX(${dir * 3}deg)`, opacity: 1, offset: 0.83 }, { transform: "rotateX(0deg)", opacity: 1 }], 455, { fill: "both", delay: row * 90 + (old ? 135 : 0) });
  }
  move(cabinet, [{ filter: "brightness(1)" }, { filter: "brightness(1.13)" }, { filter: "brightness(1)" }], 620);
  return { animations, cancel: () => animations.forEach((a) => a.cancel()), done: Promise.allSettled(animations.map((a) => a.finished)) };
}
