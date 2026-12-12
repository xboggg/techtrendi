import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import { RundownLive, type RundownEdition } from "@/components/home/RundownLive";
import { AfricaRundownBox } from "@/components/home/AfricaRundownBox";

/**
 * Homepage Rundown box with two tabs (owner's pick 9 Dec 2026, designs board H1-H4):
 * "World · 5am" (RundownLive, unchanged) and "Ghana & Africa · 6pm" (AfricaRundownBox).
 * It opens on whichever edition is newest: World from 5am, Ghana & Africa from 6pm.
 * No Ghana & Africa edition yet -> no tabs, just the World box as before.
 * Phones: both tabs on one line, name over time.
 * The tab you are NOT reading glows softly (.rt-nudge in index.css) so people see it can be tapped
 * (owner, 12 Dec 2026). It always glows, both ways: after a tap the other tab glows instead
 * (owner, same evening: it used to stop after the first tap, so going back never glowed).
 */

type Tab = "world" | "africa";
type Look = "world" | "light" | "dark";

const LOOKS: Record<Look, { wrap: string; on: string; off: string }> = {
  world: { wrap: "bg-white/[0.08]", on: "bg-white text-[#0b1020] shadow", off: "text-white/75 hover:text-white" },
  light: { wrap: "bg-white/[0.16]", on: "bg-white text-orange-800 shadow", off: "text-white/90 hover:text-white" },
  dark: { wrap: "bg-white/[0.08]", on: "bg-amber-400 text-indigo-950 shadow", off: "text-white/75 hover:text-white" },
};

function GhanaFlag() {
  return (
    <span
      aria-hidden="true"
      className="inline-block w-3.5 h-2.5 rounded-[2px] shrink-0 ring-1 ring-black/10"
      style={{ background: "linear-gradient(#ce1126 0 33%,#fcd116 33% 66%,#006b3f 66%)" }}
    />
  );
}

function TabBar({ look, tab, onPick }: { look: Look; tab: Tab; onPick: (t: Tab) => void }) {
  const s = LOOKS[look];
  const items: { id: Tab; name: string; time: string; icon: JSX.Element }[] = [
    { id: "world", name: "World", time: "5am", icon: <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> },
    { id: "africa", name: "Ghana & Africa", time: "6pm", icon: <GhanaFlag /> },
  ];
  return (
    <div role="tablist" aria-label="Which Rundown" className={cn("flex gap-1 p-[3px] rounded-[17px] sm:rounded-full", s.wrap)}>
      {items.map((t) => {
        const on = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            data-rt-tab={t.id}
            onClick={() => onPick(t.id)}
            className={cn(
              "flex-1 rounded-[14px] sm:rounded-full px-1.5 py-1 sm:py-1.5 font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
              on ? s.on : s.off,
              !on && "rt-nudge",
            )}
          >
            <span className="flex flex-col sm:flex-row items-center justify-center sm:gap-1 leading-tight">
              <span className="flex items-center gap-1 whitespace-nowrap text-[11px] sm:text-xs">{t.icon}{t.name}</span>
              <span className="text-[9.5px] sm:text-xs font-bold opacity-80 sm:opacity-100 whitespace-nowrap">
                <span className="hidden sm:inline">· </span>{t.time}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function RundownTabs({ world, africa }: { world: RundownEdition[]; africa: RundownEdition[] }) {
  const hasWorld = world.length > 0;
  const hasAfrica = africa.length > 0;
  const newest: Tab =
    hasAfrica && (!hasWorld || Date.parse(africa[0].created_at) > Date.parse(world[0].created_at)) ? "africa" : "world";
  const [chosen, setChosen] = useState<Tab | null>(null);
  const tab = chosen ?? newest;

  // After a tap the box is swapped, so put keyboard focus back on the (visible) chosen tab.
  useEffect(() => {
    if (!chosen) return;
    const el = Array.from(document.querySelectorAll<HTMLElement>(`[data-rt-tab="${chosen}"]`)).find((b) => b.offsetParent !== null);
    el?.focus();
  }, [chosen]);

  if (!hasAfrica) return hasWorld ? <RundownLive editions={world} /> : null;
  if (!hasWorld) return <AfricaRundownBox editions={africa} />;

  const tabsFor = (look: Look) => <TabBar look={look} tab={tab} onPick={setChosen} />;
  return tab === "world"
    ? <RundownLive editions={world} tabs={tabsFor("world")} />
    : <AfricaRundownBox editions={africa} tabs={tabsFor} />;
}

export default RundownTabs;
