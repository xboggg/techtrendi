import type { CSSProperties } from "react";
import "./africaRundown.css";

/**
 * The A18 sky for "The Rundown: Ghana & Africa": sun banner by day, night banner (moon, stars,
 * lit windows) from 6pm. Both are drawn; CSS shows one (html[data-tt-night], see useNightBanner).
 * variant "page" = the article page banner (AfricaRundown.tsx), "box" = the small homepage box
 * (src/components/home/AfricaRundownBox.tsx). Everything is fixed numbers, so the prerendered
 * HTML matches the browser.
 */

type Variant = "page" | "box";

// [left %, width %, height %]
const SKYLINE: [number, number, number][] = [
  [0, 9, 40], [8, 6, 62], [13, 10, 30], [22, 5, 75], [27, 12, 45], [38, 7, 55],
  [44, 14, 28], [57, 6, 68], [62, 11, 38], [72, 8, 58], [79, 13, 33], [91, 9, 50],
];

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeStars(seed: number, count: number, clear: [number, number]) {
  const r = seeded(seed);
  const out: { x: number; y: number; s: number; dur: number; delay: number }[] = [];
  for (let k = 0; out.length < count && k < 400; k++) {
    const x = r() * 100, y = r() * 70, delay = r() * 3;
    if (x < clear[0] && y < clear[1]) continue; // keep the words clear
    out.push({ x, y, s: 1 + (k % 3), dur: 2.5 + (k % 5) * 0.7, delay });
  }
  return out;
}

const STARS: Record<Variant, ReturnType<typeof makeStars>> = {
  page: makeStars(5, 48, [56, 64]),
  box: makeStars(11, 22, [72, 66]),
};

const WINDOWS = (() => {
  const r = seeded(7);
  return Array.from({ length: 9 }, (_, k) => {
    const b = SKYLINE[Math.floor(r() * SKYLINE.length)];
    return { left: b[0] + 1 + r() * (b[1] - 2), bottom: 6 + r() * (b[2] - 14), dur: 5 + (k % 4), delay: r() * 4 };
  });
})();

const pct = (n: number) => `${Math.round(n * 100) / 100}%`;

function Skyline({ night, variant }: { night: boolean; variant: Variant }) {
  const color = night ? "#0b0a1f" : "#3b0764";
  return (
    <div aria-hidden="true" className={variant === "page" ? "absolute inset-x-0 bottom-0 h-10 md:h-[60px]" : "absolute inset-x-0 bottom-0 h-[26px]"}>
      {SKYLINE.map(([x, w, h], k) => {
        const style: CSSProperties = { left: `${x}%`, width: `${w}%`, height: `${h}%`, background: color };
        if (night) {
          const a = ["cc", "99", "77", "aa"][k % 4];
          style.backgroundImage =
            `repeating-linear-gradient(90deg,transparent 0 3px,${color} 3px 8px),` +
            `repeating-linear-gradient(0deg,${color} 0 4px,#fcd34d${a} 4px 7px)`;
          style.backgroundPosition = "2px 3px";
        }
        return <span key={k} className="absolute bottom-0" style={style} />;
      })}
      {night && WINDOWS.map((w, k) => (
        <span
          key={`w${k}`}
          className="ar-window absolute w-1 h-1 bg-amber-200"
          style={{ left: pct(w.left), bottom: pct(w.bottom), boxShadow: "0 0 6px #fbbf24", animationDuration: `${w.dur}s`, animationDelay: `${w.delay.toFixed(2)}s` }}
        />
      ))}
    </div>
  );
}

export function DaySky({ variant = "page" }: { variant?: Variant }) {
  const page = variant === "page";
  return (
    <div aria-hidden="true" className="ar-day absolute inset-0" style={{ background: "linear-gradient(180deg,#4338ca 0%,#be185d 42%,#f97316 78%,#fcd34d 100%)" }}>
      {page ? (
        <>
          <span className="ar-cloud absolute left-[42%] top-3 w-36 h-10 rounded-full bg-amber-200 opacity-50 blur-md hidden md:block" />
          <span className="ar-cloud absolute left-[60%] md:left-[52%] top-[120px] w-24 h-7 rounded-full bg-amber-200 opacity-40 blur-md" style={{ animationDuration: "18s", animationDelay: "2s" }} />
          <span className="ar-cloud absolute left-[80%] top-5 w-28 h-8 rounded-full bg-amber-200 opacity-50 blur-md hidden md:block" style={{ animationDelay: "1s" }} />
        </>
      ) : (
        <span className="ar-cloud absolute left-[48%] top-[84px] w-20 h-6 rounded-full bg-amber-200 opacity-40 blur-md" />
      )}
      <span
        className={
          page
            ? "ar-sun absolute rounded-full right-[10%] top-[150px] w-11 h-11 md:right-[22%] md:top-10 md:w-[92px] md:h-[92px]"
            : "ar-sun absolute rounded-full right-[9%] top-[88px] w-9 h-9"
        }
        style={{ background: "radial-gradient(circle,#fff7cc,#fbbf24 55%,#f59e0b)", boxShadow: page ? "0 0 60px 10px rgba(251,191,36,.7)" : "0 0 30px 6px rgba(251,191,36,.7)" }}
      />
      <Skyline night={false} variant={variant} />
    </div>
  );
}

export function NightSky({ variant = "page" }: { variant?: Variant }) {
  const page = variant === "page";
  return (
    <div aria-hidden="true" className="ar-night absolute inset-0" style={{ background: "linear-gradient(180deg,#020617 0%,#0f1238 45%,#2e1065 82%,#4c1d95 100%)" }}>
      {STARS[variant].map((s, k) => (
        <span
          key={k}
          className="ar-star absolute rounded-full bg-white"
          style={{ left: pct(s.x), top: pct(s.y), width: s.s, height: s.s, boxShadow: `0 0 ${s.s * 2}px #fff`, animationDuration: `${s.dur.toFixed(1)}s`, animationDelay: `${s.delay.toFixed(2)}s` }}
        />
      ))}
      {page && (
        <span className="ar-shoot absolute left-1/2 top-3.5 w-[110px] h-0.5 rounded hidden md:block" style={{ background: "linear-gradient(90deg,rgba(255,255,255,0),#fff)" }} />
      )}
      <span
        className={
          page
            ? "ar-moon absolute rounded-full right-[8%] top-[150px] w-10 h-10 md:right-[24%] md:top-8 md:w-[74px] md:h-[74px]"
            : "ar-moon absolute rounded-full right-[9%] top-[84px] w-9 h-9"
        }
        style={{
          boxShadow: "inset -0.2em 0.08em 0 0 #fef3c7",
          fontSize: page ? "clamp(40px, 9vw, 74px)" : "36px",
          filter: "drop-shadow(0 0 12px rgba(254,243,199,.55))",
        }}
      />
      <Skyline night variant={variant} />
    </div>
  );
}
