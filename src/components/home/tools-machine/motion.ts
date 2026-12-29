// The drawer on its rails (light) and the turning shelves (dark), timed as in the design package.
export const isDark = () => document.documentElement.classList.contains("dark");
export const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Motion = { animations: Animation[]; cancel: () => void; done: Promise<unknown> };

/** `old` is the page going out, or null when the machine opens for the first time. */
export function turnPage(root: HTMLElement, old: HTMLElement | null, dir: 1 | -1): Motion | null {
  const one = (s: string) => root.querySelector<HTMLElement>(s);
  const drawer = one(".tm-drawer"), handle = one(".tm-handle"), fresh = one(".tm-batch:not(.tm-old)"), cabinet = one(".tm-cabinet");
  if (!drawer?.animate || !handle || !fresh || !cabinet) return null;
  const animations: Animation[] = [];
  const move = (el: Element | undefined, frames: Keyframe[], duration: number, extra: KeyframeAnimationOptions = {}) => {
    if (el) animations.push(el.animate(frames, { duration, easing: "cubic-bezier(.22,.65,.28,1)", ...extra }));
  };

  if (!isDark()) {
    // The tools are changed while the drawer is inside the box.
    const depth = drawer.offsetHeight - handle.offsetHeight - 6;
    const tilt = window.matchMedia("(min-width:900px)").matches ? 7 : 0;
    const open = `translate3d(0,0,0) rotateX(${tilt}deg)`, shut = `translate3d(0,-${depth}px,-48px) rotateX(0deg)`;
    move(drawer, old
      ? [{ transform: open }, { transform: shut, offset: 0.4 }, { transform: shut, offset: 0.47 }, { transform: `translate3d(0,3px,2px) rotateX(${tilt}deg)`, offset: 0.91 }, { transform: open }]
      : [{ transform: shut }, { transform: open }], old ? 690 : 480);
    if (old) {
      move(old, [{ opacity: 1 }, { opacity: 1, offset: 0.39 }, { opacity: 0, offset: 0.42 }, { opacity: 0 }], 690, { easing: "linear", fill: "forwards" });
      move(fresh, [{ opacity: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1, offset: 0.46 }, { opacity: 1 }], 690, { easing: "linear" });
    }
  } else {
    for (let row = 0; row < 2; row++) {
      if (old) move(old.children[row], [{ transform: "rotateX(0deg)", opacity: 1 }, { transform: `rotateX(${dir * 94}deg)`, opacity: 0 }], 360, { delay: row * 90, fill: "both" });
      move(fresh.children[row], [{ transform: `rotateX(${-dir * 90}deg)`, opacity: 0 }, { transform: `rotateX(${dir * 3}deg)`, opacity: 1, offset: 0.83 }, { transform: "rotateX(0deg)", opacity: 1 }], 455, { fill: "both", delay: row * 90 + (old ? 135 : 0) });
    }
    move(cabinet, [{ filter: "brightness(1)" }, { filter: "brightness(1.13)" }, { filter: "brightness(1)" }], 620);
  }
  return { animations, cancel: () => animations.forEach((a) => a.cancel()), done: Promise.allSettled(animations.map((a) => a.finished)) };
}
