import { Link } from "react-router-dom";
import { Plane, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Where the December visitor checklist lives (a blog guide, prerendered). */
export const VISITING_GHANA_GUIDE = "/blog/visiting-ghana-december-checklist";

/**
 * Small "Visiting Ghana?" box that points visitors and people coming home to the
 * checklist guide (entry papers, SIM and data, MoMo, scams). Static text only, so the
 * prerendered HTML and the browser render are identical.
 */
export function VisitingGhanaLink({ className }: { className?: string }) {
  return (
    <Link
      to={VISITING_GHANA_GUIDE}
      className={cn(
        "group flex items-start gap-3 rounded-xl border border-sky-500/25 bg-sky-500/10 p-4 text-left transition-colors hover:bg-sky-500/15",
        className,
      )}
    >
      <Plane className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
      <span className="text-sm text-foreground">
        <strong>Visiting Ghana or coming home for December?</strong>{" "}
        Entry papers, SIM and data, MoMo fees and the scams to avoid, in one checklist.{" "}
        <span className="inline-flex items-center gap-1 font-semibold text-sky-700 underline-offset-2 group-hover:underline dark:text-sky-300">
          Read the checklist <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}
