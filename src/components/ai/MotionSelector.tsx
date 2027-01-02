// The Precision Selector: how much the site moves. Three ordinary radio buttons do the work (arrow keys, Space,
// screen readers); the metal slider beside them is a picture of the choice that can also be dragged or tapped.
import { useRef, useState, type PointerEvent } from "react";
import full from "@/assets/controls/motion-full.svg";
import paused from "@/assets/controls/motion-paused.svg";
import reduced from "@/assets/controls/motion-reduced.svg";
import knob from "@/assets/controls/selector-knob.svg";
import day from "@/assets/controls/selector-track-day.svg";
import night from "@/assets/controls/selector-track-night.svg";
import { chooseMotion, MOTION_MODES, motionIsSaved, useMotionMode, type MotionMode } from "@/lib/motionPolicy";

const CHOICES: Record<MotionMode, { name: string; icon: string }> = {
  full: { name: "Full motion", icon: full },
  reduced: { name: "Reduced motion", icon: reduced },
  paused: { name: "Pause all motion", icon: paused },
};

export function MotionSelector() {
  const mode = useMotionMode();
  const [note, setNote] = useState(() => (motionIsSaved() ? "Saved on this device" : ""));
  const [held, setHeld] = useState<number | null>(null); // where the finger holds the knob, 0 (top) to 1
  const track = useRef<HTMLDivElement>(null);
  const at = MOTION_MODES.indexOf(mode);

  const choose = (m: MotionMode) => setNote(chooseMotion(m) ? "Saved on this device" : "Works until you close this page");
  const where = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    return Math.min(5 / 6, Math.max(1 / 6, (e.clientY - r.top) / r.height));
  };
  const nearest = (y: number) => MOTION_MODES[Math.min(2, Math.floor(y * 3))];

  return (
    <fieldset className="sel">
      <legend>Motion</legend>
      <div className="sel-body">
        <div
          ref={track} className="sel-track" aria-hidden="true" data-held={held !== null || undefined}
          onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setHeld(where(e)); }}
          onPointerMove={(e) => { if (held !== null) setHeld(where(e)); }}
          onPointerUp={(e) => { if (held !== null) choose(nearest(where(e))); setHeld(null); }}
          onPointerCancel={() => setHeld(null)}
        >
          <img src={day} alt="" className="dark:hidden" draggable={false} />
          <img src={night} alt="" className="hidden dark:block" draggable={false} />
          <img src={knob} alt="" className="sel-knob" draggable={false} style={{ top: `${(held ?? (at * 2 + 1) / 6) * 100}%` }} />
        </div>
        <div className="sel-rows">
          {MOTION_MODES.map((m) => (
            <label key={m} className="sel-row">
              <input type="radio" name="tt-motion" value={m} checked={m === mode} data-first onChange={() => choose(m)} />
              <img src={CHOICES[m].icon} alt="" />
              <span>{CHOICES[m].name}</span>
              <i aria-hidden="true" />
            </label>
          ))}
        </div>
      </div>
      <p role="status">{note}</p>
    </fieldset>
  );
}
