// The red hinged toolbox (owner's design, 29 Dec 2026), shown in light mode and, while BOX_IN_DARK is on, in dark mode too. It has no state of its own:
// ToolsMachine.tsx keeps the choices, pages and links, and the same four links serve both looks.
// With the vending machine on show everything here is display:none and its pictures are lazy, so none is downloaded.
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { BOX_IN_DARK } from "../look";
import { TURN_SIZE } from "./motion";

const BASE = "/home-tools/light-toolbox/";
const ART = ["tax", "pay", "salcmp", "rate", "inv", "varb", "price", "contract", "reg", "track", "cv", "cover", "caption", "hash", "yt", "monet", "trivia", "sit", "fx", "life"];

/** The box itself. The clasps sit inside the lid, so they stay screwed to it while it opens. */
export function LightBox() {
  const part = (name: string, width: number, height: number) => (
    <img src={`${BASE}${name}.webp`} alt="" width={width} height={height} loading="lazy" decoding="async" draggable={false} />
  );
  return (
    <div className="tl-box" aria-hidden="true">
      <div className="tl-floor" />
      <div className="tl-tray">{part("tray", 1254, 496)}</div>
      <div className="tl-wall" />
      <div className="tl-lid">
        {part("lid", 1254, 535)}
        <div className="tl-gleam"><i /></div>
        <div className="tl-lock"><i /></div>
        <div className="tl-lock tl-right"><i /></div>
      </div>
    </div>
  );
}

/** One tool lying in its slot, with its name plate. A picture that fails here never affects the dark one. */
export function LightTool({ name, title, short, ghana, icon: Icon }: { name: string; title: string; short: string; ghana: boolean; icon: LucideIcon }) {
  const [broken, setBroken] = useState(!ART.includes(name));
  // A picture can fail before React is listening.
  const check = (img: HTMLImageElement | null) => { if (img && img.complete && img.currentSrc && !img.naturalWidth) setBroken(true); };
  // No address while the vending machine is on show, so a hidden picture can never be downloaded.
  const { resolvedTheme } = useTheme();
  const hidden = !BOX_IN_DARK && resolvedTheme === "dark";
  const turn = TURN_SIZE[name];
  return (
    <>
      <div className="tl-shadow" />
      <div className={turn ? "tl-art tl-turns" : "tl-art"} data-art={name}>
        {broken ? <Icon aria-hidden="true" /> : (
          <img ref={check} src={hidden ? undefined : `${BASE}tools/${name}.webp`} alt="" width={320} height={320} loading="lazy" decoding="async" draggable={false}
            style={turn ? { width: `${(turn / 192) * 100}%` } : undefined} onError={() => setBroken(true)} />
        )}
      </div>
      <div className={ghana ? "tl-plate tl-ghana" : "tl-plate"}>
        {ghana && <i aria-hidden="true">★</i>}
        <b className="tl-full">{title}</b>
        <b className="tl-short">{short.split(" ").join("\n")}</b>
      </div>
    </>
  );
}
