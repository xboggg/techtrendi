import { useState } from "react";
import { ChevronDown, Palette, RefreshCw } from "lucide-react";
import { chooseHeroStyle, HERO_STYLES, readHeroStyle, type HeroStyle } from "@/lib/heroStyle";
import { cn } from "@/lib/utils";

/** "Change homepage style" in the phone menu: the four control panels of the homepage hero. */
export function HeroStylePicker({ onPick }: { onPick: () => void }) {
  const [open, setOpen] = useState(false);
  // Drawn only after the menu is tapped open, so reading the saved choice here is safe.
  const [now] = useState<HeroStyle>(readHeroStyle);
  const choose = (mode: HeroStyle) => {
    onPick(); // close the menu first, so the hero can take the focus
    requestAnimationFrame(() => chooseHeroStyle(mode));
  };
  const next = HERO_STYLES[(HERO_STYLES.findIndex((s) => s.mode === now) + 1) % HERO_STYLES.length].mode;
  const button = "flex items-center justify-center gap-1.5 min-h-[44px] px-2 rounded-xl text-[14px] font-semibold transition-colors";
  return (
    <div className="min-[900px]:hidden pointer-events-auto shrink-0 w-full max-w-lg mx-auto rounded-[22px] border border-border bg-card shadow-2xl px-4 py-1">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="hero-style-choices"
        className="flex w-full items-center gap-3 min-h-[44px] px-1 text-[15px] font-semibold text-foreground"
      >
        <Palette className="w-[18px] h-[18px] shrink-0 text-violet-600 dark:text-violet-400" aria-hidden="true" />
        <span className="flex-1 text-left">Change homepage style</span>
        <ChevronDown className={cn("w-4 h-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <div id="hero-style-choices" role="group" aria-label="Homepage style" className="grid grid-cols-2 gap-2 pt-1 pb-2.5">
          {HERO_STYLES.map((s) => (
            <button
              key={s.mode}
              type="button"
              aria-pressed={s.mode === now}
              onClick={() => choose(s.mode)}
              className={cn(button, s.mode === now ? "bg-blue-700 text-white" : "bg-muted/60 text-foreground hover:bg-muted")}
            >
              {s.label}
            </button>
          ))}
          <button type="button" onClick={() => choose(next)} className={cn(button, "col-span-2 border border-border text-foreground hover:bg-muted/60")}>
            Next style <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
