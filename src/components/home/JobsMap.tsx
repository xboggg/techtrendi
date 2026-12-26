// The map in the homepage Jobs section (see JobsStrip.tsx). The drawing is decoration and hidden from screen
// readers. The labels at the ends of the lines are real links to those jobs on the Jobs page.
// The lines are drawings. They leave from the chosen country and every one ends at a label, out at sea, so they
// never point at a place we don't have jobs data for.
// Loaded on its own when the visitor gets near the section, so the homepage itself stays light.
import { BarChart3, Code2, Headphones, Laptop, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { COUNTRY_NAME, type Country, type Field } from "@/lib/careers";
import { cn } from "@/lib/utils";
import { AFRICA, BEADS_L, BEADS_M, BEADS_S, CENTRE, CONTOURS, DUST_FAR, DUST_NEAR, GHANA, NIGERIA } from "./jobsMapPaths";

const W = 940;
const H = 700;
const SHAPE: Record<Country, string> = { GH: GHANA, NG: NIGERIA };
/** Where each line ends, and how it bends on its way out ([x, y] of its two bend points).
 *  wide  = computers: the end sits beside its label.
 *  small = phones and tablets: the lower two run further down and end under their labels, which sit in the
 *          empty sea below the Horn of Africa and below Madagascar. */
type Size = "wide" | "small";
type Route = { end: [number, number]; bend: [number, number, number, number] };
const ROUTES: Record<Size, Route[]> = {
  wide: [
    { end: [690, 92], bend: [330, 110, 520, 50] },
    { end: [704, 236], bend: [400, 210, 560, 170] },
    { end: [690, 380], bend: [420, 290, 560, 300] },
  ],
  small: [
    { end: [690, 92], bend: [330, 110, 520, 50] },
    { end: [800, 400], bend: [400, 210, 640, 250] },
    { end: [800, 664], bend: [420, 290, 600, 440] },
  ],
};
const SIZES: Size[] = ["wide", "small"];
const line = (c: Country, { end, bend }: Route) => `M${CENTRE[c].join(" ")}C${bend.join(" ")} ${end.join(" ")}`;
/** The place t (0 to 1) of the way along a line, as a move in % of the map's own size. */
const at = (c: Country, { end, bend }: Route, t: number) => {
  const [x, y] = CENTRE[c];
  const [ax, ay, bx, by] = bend;
  const on = (p0: number, p1: number, p2: number, p3: number) =>
    (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3;
  return `translate(${((on(x, ax, bx, end[0]) / W) * 100).toFixed(2)}%,${((on(y, ay, by, end[1]) / H) * 100).toFixed(2)}%)`;
};
const STEPS = 16;
/** One trip takes 70% of the 9 seconds, fading in at the start and out at the end; then a short rest. */
const TRAVEL_CSS = SIZES.flatMap((size) =>
  (["GH", "NG"] as Country[]).flatMap((c) =>
    ROUTES[size].map((route, i) => {
      const steps = Array.from({ length: STEPS + 1 }, (_s, k) => {
        const o = k === 0 || k === STEPS ? 0 : k === 1 ? 0.6 : 1;
        return `${((k / STEPS) * 70).toFixed(2)}%{transform:${at(c, route, k / STEPS)};opacity:${o}}`;
      });
      return `@keyframes jm-go-${size}-${c}-${i}{${steps.join("")}100%{transform:${at(c, route, 1)};opacity:0}}`;
    })
  )
).join("");
const ICONS: Partial<Record<Field, LucideIcon>> = { tech: Code2, data: BarChart3, support: Headphones };
/** One label per line, in the same order. */
export type MapLabel = { field: Field; name: string; count: string | null; to: string };
/** Phones and tablets show "Work from home" and these two (owner's choice, 26 Dec 2026). */
const SMALL_FIELDS: Field[] = ["tech", "support"];
const COUNTRIES: Country[] = ["GH", "NG"];
const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;

export function JobsMap({
  country, wide, counts, labels, homeLink, homeCount, onOpen,
}: {
  country: Country;
  /** At Tailwind's xl and up; must match the xl: classes below. */
  wide: boolean;
  counts: Record<Country, string | null>;
  labels: MapLabel[];
  homeLink: string;
  /** Work-from-home jobs open to the chosen country; null while loading or if it can't be had. */
  homeCount: string | null;
  onOpen: () => void;
}) {
  const size: Size = wide ? "wide" : "small";
  const routes = ROUTES[size];
  const from = <span className="sr-only"> from {COUNTRY_NAME[country]}</span>;
  return (
    <>
    <div aria-hidden="true" className="absolute inset-0 select-none">
      {/* 1. The still picture: gold beads on the coast, gold dust and flowing lines inside. Drawn once. */}
      <svg viewBox={`0 0 ${W} ${H}`} className="jm-still absolute inset-0 h-full w-full overflow-visible" focusable="false">
        <defs>
          <filter id="jm-blur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <radialGradient id="jm-ground" gradientUnits="userSpaceOnUse" cx="333" cy="686" r="250" gradientTransform="translate(0 617) scale(1 .1)">
            <stop offset="0" className="jm-ground-a" />
            <stop offset="1" className="jm-ground-b" />
          </radialGradient>
        </defs>
        {/* The curve of the ground under the southern tip */}
        <path d="M30 716Q333 658 636 716Z" fill="url(#jm-ground)" />
        <path d="M30 716Q333 658 636 716" fill="none" stroke="url(#jm-ground)" className="jm-ground-edge" />
        <path d={AFRICA} className="jm-coast-glow" filter="url(#jm-blur)" />
        <path d={AFRICA} className="jm-land" />
        <path d={CONTOURS} className="jm-contours" />
        <path d={DUST_FAR} className="jm-bead jm-dust-far" />
        <path d={DUST_NEAR} className="jm-bead jm-dust-near" />
        <path d={BEADS_S} className="jm-bead jm-bead-s" />
        <path d={BEADS_M} className="jm-bead jm-bead-m" />
        <path d={BEADS_L} className="jm-bead jm-bead-l" />
      </svg>

      {/* 2. What the country choice changes: the two countries, their lines and their pins. */}
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible" focusable="false">
        <defs>
          {COUNTRIES.map((c) => (
            <radialGradient key={c} id={`jm-fill-${c}`} className={`jm-${c}`} gradientUnits="userSpaceOnUse" cx={CENTRE[c][0]} cy={CENTRE[c][1]} r={c === "GH" ? 38 : 58}>
              <stop offset="0" className="jm-fill-a" />
              <stop offset="1" className="jm-fill-b" />
            </radialGradient>
          ))}
          <filter id="jm-blur-wide" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
          <radialGradient id="jm-spark">
            <stop offset="0" className="jm-spark-a" />
            <stop offset="0.35" className="jm-spark-b" />
            <stop offset="1" className="jm-spark-c" />
          </radialGradient>
        </defs>
        {COUNTRIES.map((c) => (
          <g key={c} className={cn("jm-country", `jm-${c}`, c === country && "is-on")}>
            <path d={SHAPE[c]} className="jm-country-glow" filter="url(#jm-blur-wide)" />
            <path d={SHAPE[c]} className="jm-country-shape" fill={`url(#jm-fill-${c})`} />
          </g>
        ))}
        {COUNTRIES.map((c) => (
          <g key={c} className={cn("jm-links", c === country && "is-on")}>
            {routes.map((route, i) => (
              <g key={i}>
                <path d={line(c, route)} pathLength={1} className="jm-line jm-line-glow" style={{ transitionDelay: `${0.25 + i * 0.25}s` }} />
                <path d={line(c, route)} pathLength={1} className="jm-line" style={{ transitionDelay: `${0.25 + i * 0.25}s` }} />
                <g className="jm-end" style={{ transitionDelay: `${1.7 + i * 0.25}s` }}>
                  <circle cx={route.end[0]} cy={route.end[1]} r="26" fill="url(#jm-spark)" />
                  <circle cx={route.end[0]} cy={route.end[1]} r="6" className="jm-end-core" />
                </g>
              </g>
            ))}
          </g>
        ))}
        {/* Little stalks from the two count labels to their countries (wide screens only) */}
        <path d={`M${CENTRE.GH[0]} ${CENTRE.GH[1]}L132 174`} className="jm-stalk jm-GH hidden xl:block" />
        <path d={`M${CENTRE.NG[0]} ${CENTRE.NG[1]}L300 374`} className="jm-stalk jm-NG hidden xl:block" />
        {COUNTRIES.map((c) => (
          <g key={c} className={cn("jm-pin", `jm-${c}`, c === country && "is-on")}>
            <circle cx={CENTRE[c][0]} cy={CENTRE[c][1]} r="24" className="jm-halo" />
            <circle cx={CENTRE[c][0]} cy={CENTRE[c][1]} r="15" className="jm-halo" />
            <circle cx={CENTRE[c][0]} cy={CENTRE[c][1]} r="8" className="jm-core" />
          </g>
        ))}
      </svg>

      {/* 3. The travelling lights. Each one is a full-size, empty layer carrying one glowing dot, moved with
          transform only, so even a slow phone never has to redraw the map. */}
      <style>{TRAVEL_CSS}</style>
      {routes.flatMap((route, i) =>
        [0, 1].map((n) => (
          <span
            key={`${size}${country}${i}${n}`}
            className="jm-light absolute inset-0"
            style={{
              transform: at(country, route, n ? 0.72 : 0.36), // where it rests when motion is turned off
              animationName: `jm-go-${size}-${country}-${i}`,
              animationDelay: `${2.4 + i * 1.5 + n * 4.5}s`,
            }}
          >
            <span className="jm-light-dot" />
          </span>
        ))
      )}

      {/* Count labels on the map: wide screens only (phones show the count under the map) */}
      {COUNTRIES.map((c) =>
        counts[c] ? (
          <span
            key={c}
            className={cn("jm-tag hidden xl:block", `jm-${c}`, c === country && "is-on")}
            style={c === "GH" ? { left: pct(60, W), bottom: pct(H - 178, H) } : { left: pct(284, W), top: pct(372, H) }}
          >
            <b className="block text-[15px] leading-tight">{COUNTRY_NAME[c]}</b>
            <span className="block text-[13px] leading-tight tabular-nums">{counts[c]} jobs</span>
          </span>
        ) : null
      )}
    </div>

    {labels.map(({ field, name, count, to }, i) => {
      const Icon = ICONS[field] ?? Laptop;
      return (
        <Link
          key={field}
          to={to}
          onClick={onOpen}
          className="jm-chip hidden xl:flex"
          style={{ left: pct(ROUTES.wide[i].end[0] + 12, W), top: pct(ROUTES.wide[i].end[1], H) }}
        >
          <Icon className="h-5 w-5 flex-none" aria-hidden="true" />
          <span className="leading-tight">
            <span className="block whitespace-nowrap">{name}</span>
            {/* The line keeps its height while the number loads, and stays empty if it can't be had */}
            <span className="jm-soft block min-h-[17px] text-[13px] font-medium tabular-nums">{count ? `${count} jobs` : ""}</span>
          </span>
          {from}
        </Link>
      );
    })}
    {/* Phones and tablets: small labels, in the same order as the lines. The narrowest phones have no room for the icon. */}
    {[{ key: "home", name: "Work from home", count: homeCount, to: homeLink, Icon: Laptop }, ...SMALL_FIELDS.flatMap((f) => {
      const l = labels.find((x) => x.field === f);
      return l ? [{ key: f as string, name: l.name, count: l.count, to: l.to, Icon: ICONS[f] ?? Laptop }] : [];
    })].map(({ key, name, count, to, Icon }, i) => (
      <Link key={key} to={to} onClick={onOpen} className="jm-chip jm-chip-small flex xl:hidden" style={{ right: 0, top: pct(ROUTES.small[i].end[1], H) }}>
        <Icon className="hidden h-4 w-4 flex-none min-[375px]:block" aria-hidden="true" />
        <span className="leading-tight">
          <span className="block whitespace-nowrap">{name}</span>
          <span className="jm-soft block min-h-[15px] text-[12px] font-medium leading-[15px] tabular-nums">{count ? `${count} jobs` : ""}</span>
        </span>
        {from}
      </Link>
    ))}
    </>
  );
}
