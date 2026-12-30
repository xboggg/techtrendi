// The red hinged toolbox (owner's design, 29 Dec 2026), shown in light mode and, while BOX_IN_DARK is on, in dark mode too. It has no state of its own:
// ToolsMachine.tsx keeps the choices, pages and links, and the same four links serve both looks.
// With the vending machine on show everything here is display:none and its pictures are lazy, so none is downloaded.
import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { BOX_IN_DARK } from "../look";
import { RESTS, TURN_SIZE } from "./motion";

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

/** One tool lying in its slot, with its name plate. If the resting picture fails the earlier still one is used, then the icon. */
export function LightTool({ name, title, short, ghana, icon: Icon }: { name: string; title: string; short: string; ghana: boolean; icon: LucideIcon }) {
  const [art, setArt] = useState<"rest" | "tools" | null>(RESTS.includes(name) ? "rest" : ART.includes(name) ? "tools" : null);
  const failed = () => setArt((now) => (now === "rest" ? "tools" : null));
  // A picture can fail before React is listening.
  const check = (img: HTMLImageElement | null) => { if (img && img.complete && img.currentSrc && !img.naturalWidth) failed(); };
  // No address while the vending machine is on show, so a hidden picture can never be downloaded.
  const { resolvedTheme } = useTheme();
  const hidden = !BOX_IN_DARK && resolvedTheme === "dark";
  // The earlier still picture of a resting tool does not match its turn, so then it only lifts and settles.
  const turn = art === "tools" && RESTS.includes(name) ? 0 : TURN_SIZE[name];
  return (
    <>
      <div className="tl-shadow" />
      <div className={turn ? "tl-art tl-turns" : "tl-art"} data-art={name}>
        {!art ? <Icon aria-hidden="true" /> : (
          <img key={art} ref={check} src={hidden ? undefined : `${BASE}${art}/${name}.webp`} alt="" width={320} height={320} loading="lazy" decoding="async" draggable={false}
            style={turn ? { width: `${(turn / 192) * 100}%` } : undefined} onError={failed} />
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
