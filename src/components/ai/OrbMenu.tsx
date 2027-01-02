// The round purple button, bottom right on every page, and what it opens (owner's Phase 3 package, 2 Jan 2027):
// a short list (Ask TechTrendi, LOL.exe, Preferences, Back to top) and, behind Preferences, the motion selector.
// Nothing here locks the page: it closes with Escape, its own X or a tap outside, and the keyboard goes back to
// where it came from. The button keeps its old name ("Open AI Chat"): other parts of the site find it by that name.
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUp, MessageCircle, Settings, Smile, Sparkles } from "lucide-react";
import { Key } from "@/components/controls/Key";
import { useMotionMode, lessMotion } from "@/lib/motionPolicy";
import { cn } from "@/lib/utils";
import { MotionSelector } from "./MotionSelector";
import "./orb.css";

export type OrbPanel = null | "menu" | "preferences";
interface Props {
  panel: OrbPanel;
  setPanel: (panel: OrbPanel) => void;
  onAsk: () => void;
  /** Out of the way while the visitor reads down the page. */
  away: boolean;
}

/** The LOL.exe button, on the pages that have it (EiTechFloat.tsx leaves it off the safety and tool pages). */
const memeButton = () => document.querySelector<HTMLButtonElement>(".eit-float .eit-neon");

export function OrbMenu({ panel, setPanel, onAsk, away }: Props) {
  const mode = useMotionMode();
  const { pathname } = useLocation();
  const orb = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const [extra, setExtra] = useState({ meme: false, top: false });
  const open = panel !== null;
  const hidden = away && !open;

  const close = (back = true) => {
    setPanel(null);
    if (!back) return;
    const el = from.current;
    (el?.isConnected && el !== document.body ? el : orb.current)?.focus({ preventScroll: true });
  };
  const closeNow = useRef(close);
  closeNow.current = close;

  useEffect(() => { setPanel(null); }, [pathname, setPanel]);
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement as HTMLElement | null;
    from.current = active && !box.current?.contains(active) ? active : orb.current;
    setExtra({ meme: !!memeButton(), top: window.scrollY > window.innerHeight * 0.8 });
    // Closing Google's privacy note (a shadow box at the end of the page) does not close this.
    const inside = (e: Event) => { const t = e.target as Node; return !!(t as Element).shadowRoot || !!box.current?.contains(t) || !!orb.current?.contains(t); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); closeNow.current(); } };
    const outside = (e: Event) => { if (!inside(e)) closeNow.current(false); };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  // Each view starts at its first control.
  useEffect(() => {
    if (panel) box.current?.querySelector<HTMLElement>("[data-first]:checked, button[data-first]")?.focus({ preventScroll: true });
  }, [panel]);

  const row = "orb-row";
  return (
    <>
      <button
        ref={orb}
        type="button"
        onClick={() => (open ? close() : setPanel("menu"))}
        className={cn(
          "tt-orb fixed right-6 z-50 group transition-[opacity,transform,bottom] duration-300",
          hidden ? "opacity-0 translate-y-24 pointer-events-none" : "opacity-100 translate-y-0"
        )}
        // 24px from the bottom, or just above the cookie bar while it shows.
        style={{ bottom: "calc(var(--cookie-bar-h, 0px) + 24px)" }}
        data-scroll-hidden={hidden ? "true" : undefined}
        tabIndex={hidden ? -1 : undefined}
        aria-label="Open AI Chat"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? "orb-panel" : undefined}
        aria-description="Ask TechTrendi, motion preferences and more"
      >
        <div className="relative w-14 h-14 overflow-visible">
          {/* Ghostly emanation rings */}
          <div className="orb-live absolute inset-0 rounded-full bg-purple-500/20 animate-ping" style={{ animationDuration: "2s" }} />
          <div className="orb-live absolute inset-[-4px] rounded-full bg-violet-400/15 animate-ping" style={{ animationDuration: "3s", animationDelay: "0.5s" }} />

          {/* Outer glow ring */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-500/30 to-purple-600/30 blur-md animate-pulse-slow" />

          {/* Main button */}
          <div className="relative flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 shadow-lg shadow-purple-500/40 group-hover:shadow-xl group-hover:shadow-purple-500/50 group-hover:scale-110 transition-all duration-300">
            <Sparkles className="w-6 h-6 text-white" />
          </div>

          {/* Orbiting stars */}
          <div className="absolute inset-[-6px] animate-spin" style={{ animationDuration: "6s" }}>
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_2px_rgba(34,211,238,0.6)]" />
          </div>
          <div className="absolute inset-[-8px] animate-spin" style={{ animationDuration: "8s", animationDirection: "reverse" }}>
            <div className="absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full bg-yellow-300 shadow-[0_0_6px_2px_rgba(253,224,71,0.6)]" />
          </div>
          <div className="absolute inset-[-4px] animate-spin" style={{ animationDuration: "5s" }}>
            <div className="absolute top-1/2 right-0 w-1 h-1 rounded-full bg-pink-400 shadow-[0_0_6px_2px_rgba(244,114,182,0.6)]" />
          </div>
          {mode === "paused" && <span className="orb-paused" aria-hidden="true"><i /><i /></span>}
        </div>

        {/* Tooltip */}
        {!open && (
          <div className="absolute bottom-full right-0 mb-3 px-3 py-1.5 rounded-lg bg-card border border-border shadow-lg text-xs font-medium text-foreground whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            Ask TechTrendi AI
          </div>
        )}
      </button>

      {panel && (
        <div ref={box} id="orb-panel" role="dialog" aria-label={panel === "menu" ? "TechTrendi menu" : "Preferences"} className={cn("orb-panel", panel === "preferences" && "is-metal")}>
          {panel === "menu" ? (
            <div className="orb-list">
              <button type="button" data-first className={row} onClick={() => { setPanel(null); onAsk(); }}><MessageCircle aria-hidden="true" />Ask TechTrendi</button>
              {extra.meme && <button type="button" className={row} onClick={() => { close(false); memeButton()?.click(); }}><Smile aria-hidden="true" />LOL.exe</button>}
              <button type="button" className={row} onClick={() => setPanel("preferences")}><Settings aria-hidden="true" />Preferences</button>
              {extra.top && (
                <button type="button" className={row} onClick={() => { close(false); window.scrollTo({ top: 0, behavior: lessMotion() ? "auto" : "smooth" }); orb.current?.focus({ preventScroll: true }); }}>
                  <ArrowUp aria-hidden="true" />Back to top
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="orb-head">
                <Key glyph="previous" label="Back" className="orb-plain" onClick={() => setPanel("menu")} />
                <h2>Preferences</h2>
                <Key glyph="close" label="Close" className="orb-plain" onClick={() => close()} />
              </div>
              <MotionSelector />
            </>
          )}
          <svg className="orb-tail" viewBox="0 0 40 20" aria-hidden="true"><path className="orb-tail-fill" d="M0 0C12 0 17 6 20 20C23 6 28 0 40 0Z" /><path className="orb-tail-line" d="M0 .8C12 .8 17 6 20 20C23 6 28 .8 40 .8" /></svg>
        </div>
      )}
    </>
  );
}
