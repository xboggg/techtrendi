import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { isOwnerAdOptOut } from "@/config/adSlots";

// Same address as the backup loader in index.html (keep in sync).
const ADSENSE_SRC = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3437377907350211";
const RELOADED_KEY = "tt-adfree-reload";

/** No Google ads on: paid sponsor pages (their HTML has no AdSense loader, see scripts/strip-ads-sponsored.mjs),
 *  and the short-link safety page /s/<code>, whose only job is to show where a link goes. */
const isAdFreePath = (path: string) => path.startsWith("/sponsored/") || path.startsWith("/s/");

// Starts Google AdSense once the page has started (this runs only after hydration,
// inside <ClientOnly>), and keeps Auto ads off sponsor pages:
// - a normal page: add the AdSense tag (5 Nov 2026: no longer in the HTML, because
//   Auto ads placed an ad inside the article before hydration and React threw it away);
// - reaching a sponsor page inside the site while the tag is already running:
//   reload it once, so the browser gets the ad-free HTML.
export function AdsenseRestore() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!import.meta.env.PROD) return; // dev serves index.html (with the tag) on every route
    if (location.hostname !== "techtrendi.com") return; // previews never load AdSense (see vite.config.ts)
    if (isOwnerAdOptOut()) return; // owner/tester IVT protection (?no_ads=1)
    const tag = document.querySelector(`script[src^="${ADSENSE_SRC.split("?")[0]}"]`);

    if (isAdFreePath(pathname)) {
      if (!tag) return;
      let done: string | null = null;
      try { done = sessionStorage.getItem(RELOADED_KEY); } catch { /* storage blocked */ }
      if (done === pathname) return; // already reloaded once for this page: never loop
      try { sessionStorage.setItem(RELOADED_KEY, pathname); } catch { return; }
      window.location.reload();
      return;
    }

    try { sessionStorage.removeItem(RELOADED_KEY); } catch { /* storage blocked */ }
    if (tag) return;
    const s = document.createElement("script");
    s.async = true;
    s.src = ADSENSE_SRC;
    s.crossOrigin = "anonymous";
    document.head.appendChild(s);
  }, [pathname]);

  return null;
}
