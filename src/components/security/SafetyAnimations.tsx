// Moving drawings for the Online Safety page (/security), owner's go 27 Nov 2026.
// Same family as the moving drawings in blog/news articles: CSS keyframes only
// (classes .sh-* in index.css), calm and slow, nothing flashes. With the phone's
// "reduce motion" setting, or the site's own Reduce Motion switch, every drawing
// shows as a still picture in its finished state. Help buttons never move.

type Verdict = "high" | "medium" | "low" | "clear";

/** Hero picture: the owner's own animated phone (27 Dec 2026). Its code and styles are used exactly as supplied. */
export { ScamStoryDrawing } from "./ScamStoryDrawing";

const STEPS = [
  { n: "1", t: "Stop now", d: "Send no more money, codes or PIN. Whatever they tell you, stop." },
  { n: "2", t: "Freeze it", d: "Call your bank or mobile-money network and ask them to block the account." },
  { n: "3", t: "Report it: call 292", d: "Call or text 292, the Cyber Security Authority. Free, day and night." },
  { n: "4", t: "Lost money to an “investment”?", d: "Report to the SEC on 0800 100 065 or info@sec.gov.gh." },
];

/** The 4 "Been scammed?" steps, with a light travelling 1 → 2 → 3 → 4 and ticking each number. */
export function HelpStepsJourney() {
  return (
    <div className="relative mt-6">
      {/* rail — down the numbers on phones, across them on wider screens */}
      <span aria-hidden className="md:hidden absolute left-[15px] top-6 bottom-6 w-[3px] rounded-full bg-red-500/25">
        <span className="sh-dot-v absolute left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-red-300 shadow-[0_0_14px_4px_rgba(248,113,113,0.7)]" />
      </span>
      <span aria-hidden className="hidden md:block absolute top-[15px] left-[12.5%] right-[12.5%] h-[3px] rounded-full bg-red-500/25">
        <span className="sh-dot-h absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-red-300 shadow-[0_0_14px_4px_rgba(248,113,113,0.7)]" />
      </span>
      <ol className="relative space-y-3 md:space-y-0 md:grid md:grid-cols-4 md:gap-3">
        {STEPS.map((s, i) => (
          <li key={s.n} className="flex gap-3 md:flex-col md:items-center md:text-center">
            <span
              className="sh-step relative z-10 shrink-0 w-8 h-8 rounded-full bg-red-500 text-white text-base font-bold flex items-center justify-center"
              style={{ animationDelay: `${i * 2}s` }}
            >
              {s.n}
            </span>
            <div className="flex-1 rounded-2xl bg-white/[0.05] border border-white/10 p-4 md:w-full">
              <p className="text-lg font-bold text-white leading-snug">{s.t}</p>
              <p className="text-base text-white/80 mt-1 leading-relaxed">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Scanning line laid over the message box while it is being checked. */
export function ScanOverlay() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden bg-cyan-400/[0.06]">
      <span className="sh-scan absolute inset-x-0 h-12" />
    </span>
  );
}

const MARK: Record<Verdict, { color: string; d: string }> = {
  high: { color: "#ef4444", d: "M22 22 L42 42 M42 22 L22 42" },
  medium: { color: "#f59e0b", d: "M32 18 V36 M32 45 V46" },
  low: { color: "#3b82f6", d: "M32 18 V36 M32 45 V46" },
  // A question mark, not a tick: "nothing found" is not the same as "safe".
  clear: { color: "#64748b", d: "M24 26 C24 14 41 15 40 26 C40 32 32 32 32 39 M32 46 V47" },
};

/** Big drawn ✗ / ! / ? for the checker's answer. */
export function VerdictMark({ verdict }: { verdict: Verdict }) {
  const m = MARK[verdict];
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden>
      <circle className="sh-draw" cx="32" cy="32" r="28" fill="none" stroke={m.color} strokeWidth="4" pathLength={1} strokeDasharray="1" />
      <path className="sh-draw sh-draw-late" d={m.d} fill="none" stroke={m.color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" />
    </svg>
  );
}

/** Calm "live" dot (slower than Tailwind's animate-ping). */
export function LiveDot({ color = "bg-red-500", size = "h-2.5 w-2.5" }: { color?: string; size?: string }) {
  return (
    <span className={`relative flex ${size}`}>
      <span className={`sh-live absolute inline-flex h-full w-full rounded-full ${color}`} />
      <span className={`relative inline-flex rounded-full h-full w-full ${color}`} />
    </span>
  );
}
