// The map in the homepage Jobs section (see JobsStrip.tsx). Decoration only: everything here is hidden from
// screen readers, because the country choice, the counts and the button are real page text next to it.
// The lines are drawings. They leave from the chosen country and end out at sea, so they never point at a
// place we don't have jobs data for.
// Loaded on its own when the visitor gets near the section, so the homepage itself stays light.
import { Headphones, Laptop, Layers } from "lucide-react";
import { COUNTRY_NAME, type Country } from "@/lib/careers";
import { cn } from "@/lib/utils";
import { AFRICA, BORDERS, CENTRE, CONTOURS, GHANA, NIGERIA } from "./jobsMapPaths";

const W = 940;
const H = 700;
const SHAPE: Record<Country, string> = { GH: GHANA, NG: NIGERIA };
/** Where each line ends: beside its label on computers. */
const ENDS: [number, number][] = [[690, 92], [704, 236], [690, 380]];
/** How high each line bends on its way out. */
const BENDS: [number, number, number, number][] = [[330, 110, 520, 50], [400, 210, 560, 170], [420, 290, 560, 300]];
const line = (c: Country, i: number) => {
  const [x, y] = CENTRE[c];
  const [ax, ay, bx, by] = BENDS[i];
  return `M${x} ${y}C${ax} ${ay} ${bx} ${by} ${ENDS[i][0]} ${ENDS[i][1]}`;
};
const LABELS = [
  { Icon: Laptop, text: "Remote design" },
  { Icon: Headphones, text: "Global support" },
  { Icon: Layers, text: "Tech opportunities" },
];
const COUNTRIES: Country[] = ["GH", "NG"];
const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;

export function JobsMap({ country, counts }: { country: Country; counts: Record<Country, string | null> }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" focusable="false">
        <defs>
          <pattern id="jm-dots" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <circle cx="3" cy="3" r="1.15" className="jm-dot" />
          </pattern>
        </defs>
        <path d={AFRICA} className="jm-land" />
        <path d={AFRICA} fill="url(#jm-dots)" />
        <path d={CONTOURS} className="jm-contours" />
        <path d={BORDERS} className="jm-borders" />
        <path d={AFRICA} className="jm-coast" />
        {COUNTRIES.map((c) => (
          <path key={c} d={SHAPE[c]} className={cn("jm-country", `jm-${c}`, c === country && "is-on")} />
        ))}
        {/* Little stalks from the two count labels to their countries (wide screens only) */}
        <path d={`M${CENTRE.GH[0]} ${CENTRE.GH[1]}L132 174`} className="jm-stalk jm-GH hidden xl:block" />
        <path d={`M${CENTRE.NG[0]} ${CENTRE.NG[1]}L300 372`} className="jm-stalk jm-NG hidden xl:block" />
        {COUNTRIES.map((c) => (
          <g key={c} className={cn("jm-links", `jm-${c}`, c === country && "is-on")}>
            {ENDS.map((e, i) => (
              <g key={i}>
                <path d={line(c, i)} pathLength={1} className="jm-line" style={{ transitionDelay: `${0.25 + i * 0.25}s` }} />
                <circle cx={e[0]} cy={e[1]} r="5" className="jm-end" style={{ transitionDelay: `${1.7 + i * 0.25}s` }} />
              </g>
            ))}
          </g>
        ))}
        {COUNTRIES.map((c) => (
          <g key={c} className={cn("jm-pin", `jm-${c}`, c === country && "is-on")}>
            <circle cx={CENTRE[c][0]} cy={CENTRE[c][1]} r="19" className="jm-halo" />
            <circle cx={CENTRE[c][0]} cy={CENTRE[c][1]} r="7" className="jm-core" />
          </g>
        ))}
      </svg>

      {/* The travelling lights sit on their own layer, so the map under them is not redrawn while they move. */}
      <svg viewBox={`0 0 ${W} ${H}`} className="jm-lights absolute inset-0 h-full w-full" focusable="false">
        {ENDS.map((_, i) => (
          <g key={`${country}${i}`} className={`jm-${country}`}>
            <path d={line(country, i)} pathLength={1} className="jm-light jm-light-glow" style={{ animationDelay: `${2.4 + i * 2.3}s` }} />
            <path d={line(country, i)} pathLength={1} className="jm-light" style={{ animationDelay: `${2.4 + i * 2.3}s` }} />
          </g>
        ))}
      </svg>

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

      {LABELS.map(({ Icon, text }, i) => (
        <span
          key={text}
          className="jm-chip hidden xl:flex"
          style={{ left: pct(ENDS[i][0] + 12, W), top: pct(ENDS[i][1], H), maxWidth: pct(W - ENDS[i][0] - 12, W) }}
        >
          <Icon className="h-5 w-5 flex-none" />
          <span className="leading-tight">{text}</span>
        </span>
      ))}
      <span className="jm-chip jm-chip-small flex xl:hidden" style={{ right: 0, top: pct(ENDS[0][1], H) }}>
        <Laptop className="h-4 w-4 flex-none" />
        Remote work
      </span>
    </div>
  );
}
