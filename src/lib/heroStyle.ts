// Which phone control panel the homepage hero shows. Picked in the phone menu (HeroStylePicker),
// used by the hero (DigitalGhanaHero). Only the panel's name is remembered, on the visitor's own phone.
export const HERO_STYLES = [
  { mode: "camera", label: "Camera controls" },
  { mode: "leather", label: "Leather folio" },
  { mode: "cockpit", label: "Cockpit" },
  { mode: "cassette", label: "Cassette deck" },
] as const;
export type HeroStyle = (typeof HERO_STYLES)[number]["mode"];

const KEY = "tt_hero_style";
const EVENT = "tt-hero-style";
let picked: HeroStyle | null = null; // for this visit, when the browser won't let us save

export function readHeroStyle(): HeroStyle {
  let saved: string | null = picked;
  try {
    saved = window.localStorage.getItem(KEY) ?? picked;
  } catch { /* private mode */ }
  return HERO_STYLES.find((s) => s.mode === saved)?.mode ?? "camera";
}

/** The visitor chose a panel: remember it and tell the hero to show it. */
export function chooseHeroStyle(mode: HeroStyle) {
  picked = mode;
  try {
    window.localStorage.setItem(KEY, mode);
  } catch { /* private mode: just not remembered */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: mode }));
}

export function onHeroStyle(fn: (mode: HeroStyle) => void) {
  const on = (e: Event) => fn((e as CustomEvent<HeroStyle>).detail);
  window.addEventListener(EVENT, on);
  return () => window.removeEventListener(EVENT, on);
}
