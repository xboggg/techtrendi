// The homepage gold strip's live facts that need the data-prices code and the tech events list:
// the best GH₵20 data deal, "Data prices checked every N hours" and the next tech event.
// That code is large, so Index.tsx loads this file only after the page has opened (React.lazy):
// phones get the first screen sooner, and the strip fills in a moment later (10 Dec 2026).
// Renders nothing; it hands the facts back through onChange. Nothing is made up: a fact that
// cannot be worked out is left out (null).
import { useEffect, useMemo, useState } from "react";
import { useBundleData } from "@/hooks/useBundleData";
import { scheduleShown } from "@/components/data-bundles/meta";
import { hoursSince } from "@/components/data-bundles/shared";
import { canWin, fmtMb, isAllDay } from "@/lib/dataBundles";
import { notRecheckedOf } from "@/lib/dataBundleSchema.js";
import { eventPath, MON, parts, useTechEventsLive, useToday } from "@/data/techEvents";

export interface TapeFacts {
  /** "Best GH₵20 data: Telecel 2.56GB" */
  deal: string | null;
  /** "Data prices checked every 3 hours", only while the live prices really are on schedule. */
  schedule: string | null;
  /** The next tech event: Ghana first, else anywhere in Africa. */
  event: { to: string; text: string } | null;
}

/** "2026-11-28" → "28 Nov". */
function shortDay(iso: string): string {
  const p = parts(iso.slice(0, 10));
  return p.d && p.m ? `${p.d} ${MON[p.m - 1]}` : "";
}

export default function HeroTapeFacts({ onChange }: { onChange: (facts: TapeFacts) => void }) {
  // Data prices: the same live prices the data prices page uses (latest check).
  const bundleData = useBundleData("ghana");
  const deal = useMemo(() => {
    const model = bundleData?.model;
    if (!model) return null;
    // The model's own bundles and the data prices page's own rules (Codex, PR #95): only an
    // all-day bundle that the page itself would name a winner. Pending, conditional,
    // unconfirmed, disputed or time-limited bundles are never advertised here.
    // A network the checker could not reach (notRechecked) is never named "best": its prices are old.
    const old = notRecheckedOf(model.doc);
    const list = model.bundles.filter((b) => b.price === 20 && isAllDay(b) && canWin(b) && !(b.network in old));
    // The most data for GH₵20.
    list.sort((a, b) => b.mb - a.mb || a.network.localeCompare(b.network) || a.name.localeCompare(b.name));
    const best = list[0];
    if (!best) return null;
    const name = model.networkInfo(best.network)?.name ?? best.network;
    return `Best GH₵20 data: ${name} ${best.label ?? fmtMb(best.mb)}`;
  }, [bundleData]);

  // "Checked every 3 hours" only while it is true: live answer, and no older than two checks
  // (the same rule as the data prices page, scheduleShown).
  const [now] = useState(() => new Date());
  const every = bundleData?.country.checkEveryHours;
  const schedule =
    bundleData &&
    !bundleData.checking &&
    bundleData.freshness.source === "live" &&
    every &&
    scheduleShown(hoursSince(bundleData.freshness.checkedAt, now), every)
      ? `Data prices checked every ${every} hours`
      : null;

  // Next tech event, from /tech-events, re-read live (only events that have not ended are asked for).
  const [events] = useTechEventsLive({ upcomingOnly: true });
  const today = useToday();
  const event = useMemo(() => {
    const upcoming = events
      .filter((e) => e.ends_on >= today)
      .sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.slug.localeCompare(b.slug));
    const ghana = upcoming.find((e) => e.country_code === "GH");
    const e = ghana ?? upcoming[0];
    if (!e) return null;
    const name = e.title.length > 34 ? `${e.title.slice(0, 33).trimEnd()}…` : e.title;
    const when = e.starts_on <= today ? "on now" : shortDay(e.starts_on);
    return { to: eventPath(e), text: `${ghana ? "Ghana tech event" : "Tech event"}: ${name}, ${when}` };
  }, [events, today]);

  const eventKey = event ? `${event.to}|${event.text}` : "";
  useEffect(() => {
    onChange({ deal, schedule, event });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- eventKey stands for event
  }, [deal, schedule, eventKey, onChange]);

  return null;
}
