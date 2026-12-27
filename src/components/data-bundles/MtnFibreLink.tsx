import { Link } from "react-router-dom";
import { ArrowRight, Wifi } from "lucide-react";

/** Small box on the Ghana data bundles page that points to the MTN Fibre guide. Static text only. */
export function MtnFibreLink() {
  return (
    <Link
      to="/broadband/ghana/mtn-fibre"
      className="group flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 text-left transition-colors hover:bg-amber-500/15"
    >
      <Wifi className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span className="text-sm text-foreground">
        <strong>Need internet for the whole house?</strong>{" "}
        See MTN Fibre plans, prices and how to order.{" "}
        <span className="inline-flex items-center gap-1 font-semibold text-amber-800 underline-offset-2 group-hover:underline dark:text-amber-300">
          Open the MTN Fibre guide <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}
