import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";

/** Pause state for the Creepy Tech cards: starts paused for people who ask their device for less motion. */
export function useMotionPause() {
  const reduced = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const paused = choice ?? !!reduced;
  return [paused, () => setChoice(!paused)] as const;
}

export function MotionButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="ctMotion" onClick={onToggle} aria-label={paused ? "Play motion" : "Pause motion"}>
      {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
    </button>
  );
}
