// Homepage Creepy Tech cards: Optical Glass (dark theme) and Night Desk (light theme).
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { plainTextExcerpt } from "@/lib/plainTextExcerpt";
import { artChoices, type ArtOverrides, type ArtPost } from "@/lib/creepyArt";
import { CreepyArt } from "./CreepyArt";

const READ_MS = 6500;

interface Props<T> {
  posts: T[];
  overrides: ArtOverrides;
  onOpen: (post: T) => void;
  /** The reader is open. */
  open: boolean;
  /** Stopped by the reader's pause button. */
  paused: boolean;
}

export function CreepyCarousel<T extends ArtPost & { emoji: string; content: string }>({ posts, overrides, onOpen, open, paused }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; dx: number } | null>(null);
  const blockClick = useRef(0);
  const refocus = useRef(false);
  const n = posts.length;
  const pos = n ? ((index % n) + n) % n : 0;
  const running = visible && !open && !paused && !hover && !focused && !dragging && n > 1;
  const move = (step: number) => setIndex((i) => i + step);

  useEffect(() => {
    let inside = false;
    const update = () => setVisible(inside && !document.hidden);
    const io = new IntersectionObserver((list) => { inside = list[list.length - 1].isIntersecting; update(); });
    io.observe(root.current!);
    document.addEventListener("visibilitychange", update);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", update); };
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => move(1), READ_MS);
    return () => clearTimeout(timer);
  }, [running, index]);
  // The focused card slides away on an arrow key, so focus follows to the new first card.
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    root.current?.querySelector<HTMLElement>('[data-slot="0"] button')?.focus({ preventScroll: true });
  }, [index]);

  const endDrag = (commit: boolean) => {
    const d = drag.current;
    drag.current = null;
    view.current?.style.removeProperty("--drag");
    setDragging(false);
    if (!d || Math.abs(d.dx) < 7) return;
    blockClick.current = Date.now() + 320;
    if (commit && Math.abs(d.dx) > 40) move(d.dx < 0 ? 1 : -1);
  };

  return (
    <div ref={root} className="ctCarousel" role="region" aria-roledescription="carousel" aria-label="Creepy Tech articles"
      data-run={running}
      onKeyDown={(e) => {
        if (open || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
        e.preventDefault();
        refocus.current = !!(e.target as HTMLElement).closest(".ctView");
        move(e.key === "ArrowRight" ? 1 : -1);
      }}>
      <div ref={view} className="ctView" data-drag={dragging || undefined}
        onPointerEnter={(e) => setHover(e.pointerType === "mouse")} onPointerLeave={() => setHover(false)}
        onFocus={(e) => setFocused(e.target.matches(":focus-visible"))} onBlur={() => setFocused(false)}
        onPointerDown={(e) => { if (e.button === 0 && e.isPrimary) drag.current = { id: e.pointerId, x: e.clientX, dx: 0 }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          if (e.pointerType === "mouse" && !e.buttons) return endDrag(false);
          d.dx = e.clientX - d.x;
          if (Math.abs(d.dx) < 7) return;
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          e.currentTarget.style.setProperty("--drag", `${d.dx}px`);
        }}
        onPointerUp={() => endDrag(true)} onPointerCancel={() => endDrag(false)}>
        {posts.map((post, i) => {
          const offset = (i - pos + n) % n;
          // Four cards can show at once, so the last one only waits on the left when there are more.
          const slot = offset === n - 1 && n > 4 ? -1 : offset;
          return (
            <article key={post.id} className="ctCard ctSlide" data-slot={slot} style={{ "--slot": slot } as React.CSSProperties}>
              <CreepyArt choices={artChoices(post, overrides)} emoji={post.emoji} />
              <span className="ctTopic">{post.category}</span>
              <h3><button type="button" aria-haspopup="dialog" onClick={(e) => { if (!e.detail || Date.now() > blockClick.current) onOpen(post); }}>{post.title}</button></h3>
              <p>{plainTextExcerpt(post.content, 320)}</p>
            </article>
          );
        })}
      </div>
      {n > 1 && (
        <div className="ctControls">
          <button type="button" aria-label="Previous article" onClick={() => move(-1)}><ChevronLeft aria-hidden /></button>
          <span aria-live={running ? "off" : "polite"}>{pos + 1} / {n}</span>
          <button type="button" aria-label="Next article" onClick={() => move(1)}><ChevronRight aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
