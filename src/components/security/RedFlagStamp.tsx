import { Stamp } from "lucide-react";
import { SafetyStamp } from "@/components/interactive/MotionDemos";

/**
 * "Spot the red flag" card in the daily section of /security (owner's design and place, 27 Dec 2026).
 * The stamp itself is the owner's own code (components/interactive): keep every part and movement as supplied.
 * The messages are made up, for practice only. It never checks a real message; the checker higher up does that.
 */
export function RedFlagStamp({ className = "" }: { className?: string }) {
  return (
    <div className={`rounded-2xl border border-red-500/20 bg-[#ffede4] p-5 dark:bg-[#111317] md:p-6 lg:flex lg:h-full lg:flex-col ${className}`}>
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-orange-600 shadow-lg">
          <Stamp className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-foreground">Spot the red flag</h3>
          <p className="text-xs text-[#713422] dark:text-muted-foreground">Practice game with made-up messages</p>
        </div>
      </div>
      {/* The card carries the colour and edge, so the stamp's own box is see-through here. */}
      <div className="-mx-3 -mb-2 lg:my-auto [&_.ttx-safety]:!max-w-[460px] [&_.ttx-safety]:!bg-transparent [&_.ttx-safety]:!pb-2 [&_.ttx-safety]:![font-family:inherit] [&_.ttx-safety]:!shadow-none">
        <SafetyStamp />
      </div>
    </div>
  );
}
