import { useEffect, useLayoutEffect } from "react";

/**
 * "The Rundown: Ghana & Africa" banner (page and homepage box): night look 6pm-6am by the
 * visitor's own clock. Sets html[data-tt-night] (read by src/components/news/africaRundown.css)
 * before paint and keeps it right while the page stays open. index.html sets it even earlier
 * on the africa-rundown pages themselves.
 */
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function isNightHour(d: Date) {
  const h = d.getHours();
  return h < 6 || h >= 18;
}

export function useNightBanner() {
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      if (isNightHour(new Date())) root.setAttribute("data-tt-night", "");
      else root.removeAttribute("data-tt-night");
    };
    apply();
    const id = window.setInterval(apply, 60_000);
    return () => {
      window.clearInterval(id);
      root.removeAttribute("data-tt-night");
    };
  }, []);
}
