import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, Cookie, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { applyCookieChoice, googleMayAsk, googleMessage, googleNoteHeight, googleShieldReach, readCookieChoice, saveCookieChoice, type CookiePreferences } from '@/lib/cookieChoice';

/** While Google's privacy message is open, the round chat button and LOL.exe step aside. */
const OPEN_CLASS = 'privacy-open';
const OPEN_CSS = `html.${OPEN_CLASS} :is(.eit-float, button[aria-label="Open AI Chat"]) { opacity: 0 !important; visibility: hidden !important; pointer-events: none !important; }`;

/** The data bundle pages (preview and launch addresses) get a compact one-row bar on phones,
 *  so the page's answer stays on the first screen (UI audit M3). */
const COMPACT_PATH = /^\/(?:tools-preview\/)?data-bundles(?:\/|$)/;

export function CookieConsent() {
  const [isVisible, setIsVisible] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>({
    essential: true,
    analytics: false,
    advertising: false,
    functional: false,
    timestamp: '',
  });

  const { pathname } = useLocation();
  // The homepage too: the taller bar covered the hero's "Search & tools" button, which has only 56 px
  // under it on small phones. "home" also tightens the spacing under 360 px, so it stays one row there.
  const home = pathname === '/';
  const compact = home || COMPACT_PATH.test(pathname);
  const barRef = useRef<HTMLDivElement>(null);

  // While the bar shows, the page scrolls focused fields and #anchors clear of it
  // (scroll-padding-bottom = its height; UI audit M4). Put back when it goes.
  // It also publishes its height as --cookie-bar-h so the floating Ei Tech! and
  // AI chat buttons sit just above it instead of hiding underneath (audit, 12 Nov 2026).
  useEffect(() => {
    if (!isVisible || showSettings || googleOpen) return;
    const el = barRef.current;
    if (!el || typeof document === 'undefined') return;
    const root = document.documentElement;
    const prev = root.style.scrollPaddingBottom;
    const set = () => {
      root.style.scrollPaddingBottom = `${el.offsetHeight}px`;
      root.style.setProperty('--cookie-bar-h', `${el.offsetHeight}px`);
    };
    set();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); root.style.scrollPaddingBottom = prev; root.style.removeProperty('--cookie-bar-h'); };
  }, [isVisible, showSettings, googleOpen, compact]);

  // One privacy message at a time. Google's (shown to visitors in Europe and the UK) comes a few seconds
  // after the page, so looking for it once after 1.5 seconds missed it and both stood on top of each other
  // (audit, 2 Jan 2027). Now ours waits for it, and comes only after Google's has been closed. If Google asks
  // the same question itself, ours stays away.
  useEffect(() => {
    const stored = readCookieChoice();
    if (stored) { setPreferences(stored); applyCookieChoice(stored); }
    const began = Date.now();
    let chosen = !!stored, noteSeen = false, t = 0;
    const look = () => {
      const now = document.hidden ? null : googleMessage(), age = Date.now() - began;
      setGoogleOpen(!!now);
      if (now === 'choice' && !noteSeen) { chosen = true; setIsVisible(false); }
      if (now === 'note') noteSeen = true;
      if (!chosen && !now && !document.hidden) {
        if (age >= (googleMayAsk() && !noteSeen ? 5000 : 1500)) { setIsVisible(true); chosen = true; }
      }
      // LOL.exe rests above Google's shield button instead of under it (EiTechFloat.tsx).
      const reach = googleShieldReach(), root = document.documentElement.style;
      if (reach) root.setProperty('--google-shield', `${reach}px`); else root.removeProperty('--google-shield');
      // Our own parts make room for Google's open note, which stands on top of everything: the footer gets that much
      // space under it (footer.css) and the Preferences panel opens above it on phones (orb.css).
      // 50 px is where Google rests the note, 16 px is air.
      const note = googleNoteHeight();
      if (note) root.setProperty('--google-note', `${note + 66}px`); else root.removeProperty('--google-note');
      t = window.setTimeout(look, age < 30000 ? 400 : 1500);
    };
    t = window.setTimeout(look, 1500);
    // A choice made on the Cookie Policy page.
    const onChoice = (e: Event) => { chosen = true; setPreferences((e as CustomEvent<CookiePreferences>).detail); setIsVisible(false); };
    window.addEventListener('cookieConsentUpdate', onChoice);
    return () => { clearTimeout(t); for (const v of ['--google-shield', '--google-note']) document.documentElement.style.removeProperty(v); window.removeEventListener('cookieConsentUpdate', onChoice); };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle(OPEN_CLASS, googleOpen);
    return () => document.documentElement.classList.remove(OPEN_CLASS);
  }, [googleOpen]);

  const savePreferences = (prefs: CookiePreferences) => {
    setPreferences(saveCookieChoice(prefs));
    setIsVisible(false);
    setShowSettings(false);
  };

  const acceptAll = () => {
    savePreferences({ essential: true, analytics: true, advertising: true, functional: true, timestamp: '' });
  };

  const acceptEssential = () => {
    savePreferences({ essential: true, analytics: false, advertising: false, functional: false, timestamp: '' });
  };

  if (googleOpen) return <style>{OPEN_CSS}</style>;
  if (!isVisible) return null;

  // Accept: white on a darker blue than the site's (the site blue gives 4.45:1 in light and 3.4:1 in
  // dark mode); "Learn more" in blue-700 / blue-300. Both at least 4.5:1 in both themes.
  const acceptCls = 'bg-blue-700 text-white hover:bg-blue-800';

  // Homepage and data bundle pages: one row, at most 56 px tall on phones, 44 px buttons.
  if (!showSettings && compact) {
    return (
      <div ref={barRef} data-testid="cookie-banner" data-compact="1" className="fixed bottom-0 left-0 right-0 z-[9999] animate-in slide-in-from-bottom duration-300">
        <div className={`bg-card/95 backdrop-blur-md border-t border-border shadow-lg px-4 py-[5px] sm:py-2 ${home ? 'max-[359px]:px-2.5' : ''}`}>
          <div className="container mx-auto flex flex-row items-center justify-between gap-2 sm:gap-3 px-0">
            <p className="min-w-0 text-xs text-muted-foreground">
              We use cookies{home && <span className="hidden sm:inline"> to improve your experience</span>}.{' '}
              <Link to="/cookies" className="inline-flex min-h-11 items-center font-semibold text-blue-700 underline underline-offset-2 dark:text-blue-300 sm:min-h-0">Learn more</Link>
            </p>
            <div className={`flex shrink-0 items-center gap-1.5 ${home ? 'max-[359px]:gap-0.5' : ''}`}>
              <Button onClick={acceptAll} size="sm" className={`h-11 px-3 text-xs sm:h-8 sm:px-4 ${home ? 'max-[359px]:px-2.5' : ''} ${acceptCls}`}>
                Accept
              </Button>
              <Button onClick={acceptEssential} variant="ghost" size="sm" className={`h-11 px-3 text-xs text-foreground sm:h-8 ${home ? 'max-[359px]:px-2' : ''}`}>
                Decline
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Compact bottom bar
  if (!showSettings) {
    return (
      <div ref={barRef} data-testid="cookie-banner" className="fixed bottom-0 left-0 right-0 z-[9999] animate-in slide-in-from-bottom duration-300">
        <div className="bg-card/95 backdrop-blur-md border-t border-border shadow-lg px-4 py-3">
          <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground text-center sm:text-left">
              We use cookies to improve your experience.{' '}
              <Link to="/cookies" className="text-blue-700 hover:underline dark:text-blue-300">Learn more</Link>
            </p>
            <div className="flex items-center gap-2">
              <Button onClick={acceptAll} size="sm" className={`h-8 px-4 text-xs ${acceptCls}`}>
                Accept
              </Button>
              <Button onClick={acceptEssential} variant="ghost" size="sm" className="h-8 px-3 text-xs">
                Decline
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Settings modal
  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-[9998]" onClick={() => setShowSettings(false)} />
      <div className="fixed z-[9999] inset-4 md:inset-auto md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-lg">
        <div className="bg-card border border-border rounded-2xl shadow-elevated p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Cookie className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-foreground">Cookie Settings</h3>
            </div>
            <button onClick={() => setShowSettings(false)} className="p-1 text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3 mb-4">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-green-500" />
                <span className="text-sm font-medium">Essential</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-green-500/10 text-green-600 rounded">Always On</span>
              </div>
            </div>

            {[
              { key: 'analytics', label: 'Analytics' },
              { key: 'advertising', label: 'Advertising' },
              { key: 'functional', label: 'Functional' },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <span className="text-sm font-medium">{label}</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences[key as keyof CookiePreferences] as boolean}
                    onChange={(e) => setPreferences(p => ({ ...p, [key]: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-muted rounded-full peer peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4" />
                </label>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button onClick={() => savePreferences(preferences)} className="flex-1" size="sm">Save</Button>
            <Button onClick={acceptAll} variant="outline" className="flex-1" size="sm">Accept All</Button>
          </div>
        </div>
      </div>
    </>
  );
}

export function useCookieConsent() {
  const [consent, setConsent] = useState<CookiePreferences | null>(null);

  useEffect(() => {
    setConsent(readCookieChoice());
    const handleUpdate = (e: CustomEvent<CookiePreferences>) => setConsent(e.detail);
    window.addEventListener('cookieConsentUpdate', handleUpdate as EventListener);
    return () => window.removeEventListener('cookieConsentUpdate', handleUpdate as EventListener);
  }, []);

  return consent;
}

export default CookieConsent;
