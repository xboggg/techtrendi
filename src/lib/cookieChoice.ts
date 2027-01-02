// The visitor's cookie choice, in one place: the cookie message and the Cookie Policy page both use it, so a
// choice made on either really counts (until 2 Jan 2027 the page saved to a name nothing read).
import { updateConsent } from "@/lib/gtag";

export interface CookiePreferences {
  essential: boolean;
  analytics: boolean;
  advertising: boolean;
  functional: boolean;
  timestamp: string;
}
export const COOKIE_CONSENT_KEY = "cookie-consent";

/** The saved choice, or null when the visitor has not chosen yet. */
export function readCookieChoice(): CookiePreferences | null {
  try {
    const p = JSON.parse(localStorage.getItem(COOKIE_CONSENT_KEY) ?? "null");
    return p && typeof p === "object" ? p : null;
  } catch { return null; }
}

export function applyCookieChoice(prefs: CookiePreferences) {
  (window as unknown as { cookieConsent?: CookiePreferences }).cookieConsent = prefs;
  window.dispatchEvent(new CustomEvent("cookieConsentUpdate", { detail: prefs }));
  // Always send both signals, granted AND denied. An earlier version only ever sent 'granted' and never
  // revoked, so Decline silently did nothing, which matters now that non-EEA visitors default to granted.
  updateConsent(prefs.analytics, prefs.advertising);
}

/** Only ever called by the visitor's own tap. */
export function saveCookieChoice(prefs: Omit<CookiePreferences, "essential" | "timestamp">): CookiePreferences {
  const final = { analytics: !!prefs.analytics, advertising: !!prefs.advertising, functional: !!prefs.functional, essential: true, timestamp: new Date().toISOString() };
  try { localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(final)); } catch { /* storage blocked: it counts for this visit */ }
  applyCookieChoice(final);
  return final;
}

/** The visible box of something Google put on the page. Its privacy note lives in a shadow box at the end of <body>. */
const googleBox = (selector: string): DOMRect | null => {
  const roots: ParentNode[] = [document, ...[...document.body.children].flatMap((e) => e.shadowRoot ?? [])];
  for (const root of roots) for (const e of root.querySelectorAll<HTMLElement>(selector)) {
    const r = e.getBoundingClientRect();
    if (r.width > 30 && r.height > 30 && getComputedStyle(e).visibility !== "hidden") return r;
  }
  return null;
};
/** What Google's own privacy message (AdSense, "Privacy & messaging") shows right now. Read only: we never touch it. */
export const googleMessage = (): "choice" | "note" | null =>
  googleBox(".fc-dialog, .fc-dialog-container") ? "choice" : googleBox(".ft-reg-bubble") ? "note" : null;
/** Google's round shield button stays in the bottom left corner: how far up from the bottom it reaches, in px. */
export const googleShieldReach = (): number => {
  const r = googleBox(".ft-reg-button");
  return r && r.left < innerWidth / 2 ? Math.round(innerHeight - r.top) : 0;
};
/** How tall Google's open note is, in px (0 = closed). Its height only, not its place: Google moves it about by itself,
 *  so making room from its place would chase it up and down. */
export const googleNoteHeight = (): number => Math.ceil(googleBox(".ft-reg-bubble")?.height ?? 0);
/** Ads, and so Google's message, only load on the real address (AdsenseRestore.tsx). */
export const googleMayAsk = (): boolean => {
  try { return location.hostname === "techtrendi.com" && localStorage.getItem("tt_no_ads") !== "1"; } catch { return true; }
};
