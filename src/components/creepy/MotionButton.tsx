import { Pause, Play } from "lucide-react";
import { useLocalPause } from "@/lib/motionPolicy";

/** Pause state for the Creepy Tech library cards. */
export function useMotionPause() {
  const { paused, toggle } = useLocalPause();
  return [paused, toggle] as const;
}

export function MotionButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="ctMotion" onClick={onToggle} aria-label={paused ? "Play motion" : "Pause motion"}>
      {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
    </button>
  );
}
