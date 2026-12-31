// Homepage hero "Digital Ghana 07, Switchable V2" (owner's approved package, 31 Dec 2026).
// The picture, the motion and the phone control panels are the supplied web component in
// public/hero-ghana/v3 (the top comments in hero.js and hero.css say what differs). This file only:
//   - puts a normal heading, still picture and links in the page's HTML, and swaps in the moving
//     hero once its script and styles are ready. If they never arrive, the normal search box shows;
//   - joins the hero to the site's own search, pages and "Change homepage style" (phone menu).
// The live site caches those files for a year. Changed hero.js or hero.css: raise both ?v= numbers (here
// and in hero.js, so visitors keep the pictures they have), and do not open the new address on the live
// site before the deploy: the old file would be kept under it. Changed pictures: new folder (v4).
import { createElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HeroToolSearch, typeIcon, typeLabel, useHeroSearch } from "@/components/home/HeroToolSearch";
import { chooseHeroStyle, HERO_STYLES, onHeroStyle, readHeroStyle } from "@/lib/heroStyle";
import { cn } from "@/lib/utils";
import css from "./digital-ghana-hero.css?inline";

const BASE = "/hero-ghana/v3/";
type HeroElement = HTMLElement & {
  setPanel(mode: string): void;
  showTools(on: boolean, instant?: boolean): void;
  setPaused(paused: boolean): void;
};

const PAGES: Record<string, string> = {
  data: "/data-bundles/ghana",
  scam: "/tools/ghana-scam-checker",
  tax: "/tools/ghana-tax-calculator",
  ecg: "/tools/ecg-bill-estimator",
  alerts: "/scam-alerts",
};
/** The hero's own icons (from hero.js), so the still version matches the moving one. */
const ICONS = {
  search: <><circle cx="10" cy="10" r="7.6" /><path d="m16 16 6 6" /></>,
  up: <path d="M5 15.5 12 8.5l7 7" />,
  data: <path d="M4 21v-3m5 3v-8m5 8V8m5 13V3" strokeWidth="3.2" />,
  scam: <path d="M12 2Q16 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q8 5 12 2Z" />,
  tax: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="M4 8H20M8 12h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4 0h.1" /></>,
  ecg: <path d="M14 1L3 14h8l-2 9 12-14h-9z" />,
  alerts: <><path d="M12 2Q16 5 21 5V11Q21 18 12 22Q3 18 3 11V5Q8 5 12 2Z" /><path d="M12 8v4m0 4h.1" /></>,
};
function Icon({ name, color }: { name: keyof typeof ICONS; color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ color }}>
      {ICONS[name]}
    </svg>
  );
}

const LINKS = [
  { id: "data", label: "Data prices", color: "#23e97c" },
  { id: "scam", label: "Is it a scam?", color: "#ffcb14" },
  { id: "tax", label: "Tax calculator", color: "#23dfff" },
  { id: "ecg", label: "ECG estimator", color: "#da80ff" },
] as const;
/** Phone panel: long enough to see the knob turn or the switch flip before the page changes. */
const PRESS_MS = 240;

let scriptOnce: Promise<void> | null = null;
/** Loads hero.js once, as a classic script (it finds its pictures from its own address). */
function loadHero() {
  scriptOnce ??= new Promise<void>((done, fail) => {
    const ctx = window.CanvasRenderingContext2D?.prototype;
    if (!window.customElements || !ctx || !("createConicGradient" in ctx) || !window.CSS?.supports?.("width", "1cqw")) {
      fail(new Error("browser too old for the moving hero"));
      return;
    }
    if (customElements.get("tt-ghana-hero")) return done();
    const s = document.createElement("script");
    s.src = `${BASE}hero.js?v=4`;
    s.onload = () => (customElements.get("tt-ghana-hero") ? done() : fail(new Error("hero.js did not start")));
    s.onerror = () => {
      s.remove();
      scriptOnce = null; // try again on the next visit to the homepage
      fail(new Error("hero.js did not load"));
    };
    document.head.appendChild(s);
  });
  return scriptOnce;
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function DigitalGhanaHero({ onPausedChange }: { onPausedChange: (paused: boolean) => void }) {
  const navigate = useNavigate();
  // "still": picture + links from the HTML. "moving": the real hero. "failed": picture + normal search.
  const [stage, setStage] = useState<"still" | "moving" | "failed">("still");
  const [registered, setRegistered] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HeroElement | null>(null);
  const openWhenReady = useRef(false);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<React.CSSProperties>({});
  const { q, hits, loading, active, setActive } = useHeroSearch(query);
  const search = useRef({ hits, active, open });
  search.current = { hits, active, open };

  useEffect(() => {
    let live = true;
    loadHero().then(
      () => live && setRegistered(true),
      () => live && setStage("failed"),
    );
    return () => { live = false; };
  }, []);

  /** Puts the results list exactly under the hero's own search box. */
  const place = useCallback(() => {
    const form = heroRef.current?.shadowRoot?.querySelector("form")?.getBoundingClientRect();
    const wrap = wrapRef.current?.getBoundingClientRect();
    if (form && wrap) setBox({ left: form.left - wrap.left, top: form.bottom - wrap.top + 6, width: form.width });
  }, []);

  const go = useCallback((url: string) => {
    setOpen(false);
    navigate(url);
  }, [navigate]);

  useLayoutEffect(() => {
    const hero = heroRef.current;
    const root = hero?.shadowRoot;
    const wrap = wrapRef.current;
    if (!registered || !hero || !root || !wrap) return;
    const off = new AbortController();
    const { signal } = off;
    let press: ReturnType<typeof setTimeout> | undefined;
    const input = root.querySelector("input")!;
    const handle = root.querySelector(".handle")!;
    const isPhone = () => !!root.querySelector(".hero.mobile");

    hero.setPanel(readHeroStyle());

    // Show it only once its styles are in, so it is never seen unstyled.
    const link = root.querySelector("link")!;
    const shown = () => setStage("moving");
    const broken = () => { setStage("failed"); setRegistered(false); };
    if (link.sheet) shown();
    else {
      link.addEventListener("load", shown, { signal });
      link.addEventListener("error", broken, { signal });
    }

    // Opening the panel does not move the page, unless part of the panel would be off the screen
    // (page already scrolled, or a phone on its side).
    const reveal = () => {
      const top = 72; // the site header
      const h = hero.getBoundingClientRect();
      const panelTop = h.bottom - h.width * 0.87;
      let by = 0;
      if (h.bottom > window.innerHeight) by = Math.min(h.bottom - window.innerHeight, panelTop - top);
      else if (panelTop < top) by = panelTop - top;
      if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" });
    };
    // Closing it on a phone: if the page had moved (typing does that too), slide back up, so the whole hero is on the screen again.
    let wasOpen = false;
    const opened = new MutationObserver(() => {
      const isOpen = handle.getAttribute("aria-expanded") === "true";
      if (isOpen) reveal();
      else {
        setOpen(false);
        if (wasOpen && isPhone() && window.scrollY > 0 && hero.getBoundingClientRect().bottom > 0) {
          window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
        }
      }
      wasOpen = isOpen;
    });
    opened.observe(handle, { attributes: true, attributeFilter: ["aria-expanded"] });

    hero.addEventListener("tt-input", (e) => {
      setQuery((e as CustomEvent<{ query: string }>).detail.query);
      place();
      setOpen(true);
    }, { signal });
    let newTab = false;
    hero.addEventListener("tt-action", (e) => {
      const { action } = (e as CustomEvent<{ action: string; query?: string }>).detail;
      if (action === "search") {
        const { hits: h, active: a } = search.current;
        if (h[a]) go(h[a].url);
        else { place(); setOpen(true); } // shows the "no matches" line
        return;
      }
      if (action === "style") { // the small button on the panel: the next of the four
        const at = HERO_STYLES.findIndex((s) => s.mode === readHeroStyle());
        chooseHeroStyle(HERO_STYLES[(at + 1) % HERO_STYLES.length].mode);
        return;
      }
      const page = Object.hasOwn(PAGES, action) ? PAGES[action] : null;
      if (!page) return;
      if (newTab) { window.open(page, "_blank", "noopener"); return; }
      clearTimeout(press);
      if (!isPhone() || calm()) go(page);
      else press = setTimeout(() => go(page), PRESS_MS);
    }, { signal });
    hero.addEventListener("tt-motion", (e) => onPausedChange((e as CustomEvent<{ paused: boolean }>).detail.paused), { signal });

    // The hero's shortcuts are buttons: keep what people expect from links (Ctrl/middle click = new tab).
    hero.addEventListener("click", (e) => { newTab = e.ctrlKey || e.metaKey || e.shiftKey; }, { signal, capture: true });
    hero.addEventListener("auxclick", (e) => {
      const b = e.composedPath().find((n) => n instanceof HTMLElement && n.dataset.action) as HTMLElement | undefined;
      if (e.button === 1 && b) window.open(PAGES[b.dataset.action!], "_blank", "noopener");
    }, { signal });

    input.addEventListener("focus", () => {
      if (input.value.trim().length >= 2) { place(); setOpen(true); }
      if (!isPhone()) return;
      // Leave room for the results above the phone's keyboard.
      const by = input.getBoundingClientRect().top - 90;
      if (by > 0) window.scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" });
    }, { signal });
    // Capture, so Escape closes the results first and only then the panel.
    wrap.addEventListener("keydown", (e) => {
      const { hits: h, open: isOpen } = search.current;
      if (e.composedPath()[0] === input && h.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        setOpen(true);
        setActive((i) => (e.key === "ArrowDown" ? Math.min(i + 1, h.length - 1) : Math.max(i - 1, 0)));
      } else if (e.key === "Escape" && isOpen) {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
        input.focus({ preventScroll: true });
      }
    }, { signal, capture: true });
    const results = () => wrap.querySelector(".dg-results");
    const outside = (e: Event) => {
      const path = e.composedPath();
      const list = results();
      if (!path.includes(root.querySelector("form")!) && !(list && path.includes(list))) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, { signal });
    document.addEventListener("focusin", outside, { signal });
    root.addEventListener("focusin", outside, { signal });

    const sizes = new ResizeObserver(place);
    sizes.observe(hero);

    const stopStyle = onHeroStyle((mode) => {
      hero.setPanel(mode);
      // Two frames, as in the supplied preview: the new panel is in place before it rises.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!hero.isConnected) return;
        if (root.activeElement?.className === "restyle") return; // picked on the panel itself
        if (handle.getAttribute("aria-expanded") === "true") reveal();
        else hero.showTools(true);
        (handle as HTMLElement).focus({ preventScroll: true });
      }));
    });
    return () => {
      off.abort();
      opened.disconnect();
      sizes.disconnect();
      stopStyle();
      clearTimeout(press);
      onPausedChange(false);
    };
  }, [registered, go, place, setActive, onPausedChange]);

  // Tapped before the moving hero was ready: do it now.
  useEffect(() => {
    if (stage !== "moving" || !openWhenReady.current) return;
    openWhenReady.current = false;
    const hero = heroRef.current;
    if (hero?.shadowRoot?.querySelector(".hero.mobile")) hero.showTools(true);
    else hero?.shadowRoot?.querySelector("input")?.focus();
  }, [stage]);

  const early = (e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    openWhenReady.current = true;
  };

  return (
    <div className="dg-wrap">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div ref={wrapRef} className={cn("dg-stage", stage === "failed" && "dg-failed")}>
        {registered && createElement("tt-ghana-hero", { ref: heroRef, class: stage === "moving" ? "dg-hero" : "dg-hero dg-waiting" })}

        {/* The page's own HTML. Stays in the page (hidden) once the moving hero has taken over. */}
        <div className="dg-still" hidden={stage === "moving"}>
          <picture>
            <source media="(min-width: 900px)" srcSet={`${BASE}assets/Desktop-poster.webp`} />
            <img
              src={`${BASE}assets/Mobile-poster.webp`}
              alt=""
              className="dg-poster"
              // React 18 passes the lower-case name through.
              {...{ fetchpriority: "high" }}
            />
          </picture>
          <div className="dg-copy">
            <h1>What&apos;s <span>trending</span> <em>in tech.</em></h1>
            <p>Ghana’s data deals, scam checks, free tools and tech guides.</p>
          </div>
          {stage === "failed" ? (
            <div className="dg-plain">
              <HeroToolSearch />
              <Link to={PAGES.alerts} className="dg-alerts">
                <Icon name="alerts" /> <span>Latest scam alerts</span> →
              </Link>
            </div>
          ) : (
            <>
              <Link to="/tools" onClick={early} className="dg-pill">
                <Icon name="search" /> Search &amp; tools <Icon name="up" />
              </Link>
              <div className="dg-panel">
                <Link to="/tools" onClick={early} className="dg-search">
                  <Icon name="search" /> Search tools and guides…
                </Link>
                <div className="dg-keys">
                  {LINKS.map((l) => (
                    <Link key={l.id} to={PAGES[l.id]}>
                      <Icon name={l.id} color={l.color} /> {l.label}
                    </Link>
                  ))}
                </div>
                <Link to={PAGES.alerts} className="dg-alerts">
                  <Icon name="alerts" /> <span>Latest scam alerts</span> →
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Search results, right under the hero's search box */}
        {stage === "moving" && open && q.length >= 2 && (hits.length > 0 || !loading) && (
          <div
            className="dg-results absolute z-30 max-h-[min(60svh,460px)] overflow-y-auto rounded-2xl border border-white/25 bg-background shadow-2xl"
            style={box}
          >
            {hits.map((h, i) => {
              const TypeIcon = typeIcon[h.type];
              return (
                <Link
                  key={h.url}
                  to={h.url}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex w-full items-center gap-3 px-3 sm:px-4 py-2.5 text-left transition-colors", i === active ? "bg-primary/10" : "hover:bg-muted")}
                >
                  <span className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                    <TypeIcon className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0 truncate font-medium text-foreground">{h.title}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                    {typeLabel[h.type]}
                  </span>
                </Link>
              );
            })}
            {hits.length === 0 && (
              <p className="px-4 py-4 text-sm text-muted-foreground">No matches for “{q}”. Try a word like data, scam, tax or ECG.</p>
            )}
          </div>
        )}
        <p role="status" className="sr-only">
          {stage === "moving" && open && q.length >= 2 && !loading
            ? hits.length ? `${hits.length} results. ${hits[active]?.title ?? ""}` : "No matches"
            : ""}
        </p>
      </div>
    </div>
  );
}
