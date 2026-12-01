/**
 * Central AdSense manual unit configuration.
 *
 * Google AdSense requires numeric 10-digit ad unit IDs created in:
 *   AdSense -> Ads -> By ad unit -> Display / In-article ads
 *
 * Set these via VITE_ADSENSE_SLOT_* build variables (or replace the empty
 * string fallbacks below once your units are created). Any placement without a
 * valid numeric slot ID safely renders nothing in production instead of sending
 * broken ad requests or showing placeholder boxes.
 */
export const AD_SLOTS = {
  articleTop: import.meta.env.VITE_ADSENSE_SLOT_ARTICLE_TOP || "4102983140",
  articleInContent: import.meta.env.VITE_ADSENSE_SLOT_ARTICLE_IN_CONTENT || "5915205371",
  articleSidebar: import.meta.env.VITE_ADSENSE_SLOT_ARTICLE_SIDEBAR || "5635556667",
  newsTop: import.meta.env.VITE_ADSENSE_SLOT_NEWS_TOP || "4102983140",
  newsSidebar: import.meta.env.VITE_ADSENSE_SLOT_NEWS_SIDEBAR || "5635556667",
  toolBottom: import.meta.env.VITE_ADSENSE_SLOT_TOOL_BOTTOM || "6373923264",
} as const;

export function isValidAdSlotId(slotId: string | undefined | null): slotId is string {
  return typeof slotId === "string" && /^\d{8,14}$/.test(slotId.trim());
}

/**
 * Owner/tester self-view opt-out so inspecting the live site never triggers
 * Invalid Traffic (IVT). Visit any page with `?no_ads=1` once to disable
 * AdSense in that browser (`?no_ads=0` re-enables).
 */
export const OWNER_NO_ADS_KEY = "tt_no_ads";

export function isOwnerAdOptOut(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get("no_ads");
    if (flag === "1") {
      localStorage.setItem(OWNER_NO_ADS_KEY, "1");
      return true;
    }
    if (flag === "0") {
      localStorage.removeItem(OWNER_NO_ADS_KEY);
      return false;
    }
    return localStorage.getItem(OWNER_NO_ADS_KEY) === "1";
  } catch {
    return false;
  }
}
