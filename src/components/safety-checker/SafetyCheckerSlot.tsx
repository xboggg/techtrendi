import { Component, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { SAFETY_CHECKER_ON } from "@/config/safetyChecker";

class CheckerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// On a slow phone someone can tap or type before React has started, and React never hears about
// it. Notice that here, and send the text through again so the original checker knows it has it.
function keepEarlyTyping(el: HTMLElement, touched: { current: boolean }) {
  if (el.contains(document.activeElement)) touched.current = true;
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  el.querySelectorAll("textarea").forEach((field) => {
    const typed = field.value, start = field.selectionStart, end = field.selectionEnd;
    if (!typed) return;
    touched.current = true;
    for (const value of ["", typed]) {
      setValue?.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    field.setSelectionRange(start, end);
  });
}

// The original checker is what the server renders and what stays on screen until the new one has
// loaded, and for good if it can't load or breaks. If the visitor has already started using the
// original, it is left alone for the rest of the visit, so nothing they typed is ever lost.
function NewChecker({ legacy }: { legacy: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [waiting, setWaiting] = useState(true);
  const [Checker, setChecker] = useState<ComponentType<{ fallback: ReactNode }> | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => import("./SafetyChecker")
      .then((m) => { if (!alive) return; if (touched.current) setWaiting(false); else setChecker(() => m.default); })
      .catch(() => { if (alive) setWaiting(false); /* the original checker stays */ });
    const el = box.current;
    if (el) keepEarlyTyping(el, touched);
    if (!el || !window.IntersectionObserver) { load(); return () => { alive = false; }; }
    const near = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { near.disconnect(); load(); } }, { rootMargin: "1200px" });
    near.observe(el);
    return () => { alive = false; near.disconnect(); };
  }, []);

  const touch = () => { touched.current = true; };
  if (Checker) return <CheckerBoundary fallback={legacy}><Checker fallback={legacy} /></CheckerBoundary>;
  // While waiting, hold about the height the new one needs, so the page below doesn't jump.
  return <div ref={box} className={waiting ? "min-h-[1224px] md:min-h-[970px]" : undefined} onPointerDownCapture={touch} onKeyDownCapture={touch} onInputCapture={touch} onPasteCapture={touch}>{legacy}</div>;
}

export function SafetyCheckerSlot({ legacy }: { legacy: ReactNode }) {
  return SAFETY_CHECKER_ON ? <NewChecker legacy={legacy} /> : <>{legacy}</>;
}
