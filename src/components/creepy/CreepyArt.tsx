import { useState } from "react";
import { artUrl, spriteOf } from "@/lib/creepyArt";
import "./creepy.css";

/** Decorative picture. `choices` is best first; a picture that fails to load gives way to the next, then the emoji. */
export function CreepyArt({ choices, emoji }: { choices: string[]; emoji?: string | null }) {
  const id = choices.join();
  const [failed, setFailed] = useState({ id, count: 0 });
  const step = failed.id === id ? failed.count : 0;
  const next = () => setFailed({ id, count: step + 1 });
  const key = choices[step];
  if (!key) return <span className="ctArt ctEmoji" aria-hidden="true">{emoji || "🔎"}</span>;
  const tile = spriteOf(key);
  if (tile === undefined)
    return <img key={key} className="ctArt ctObject" src={artUrl(key)} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} onError={next} />;
  return (
    <span key={key} className={`ctArt ctSprite ctA${tile}`} aria-hidden="true"
      style={{ "--x": `${(tile % 3) * 50}%`, "--y": `${Math.floor(tile / 3) * 50}%` } as React.CSSProperties}>
      {/* A background cannot report a failed download; these unseen copies can (only the theme in use loads). */}
      {tile === 9
        ? <img src={artUrl("power")} alt="" loading="lazy" onError={next} />
        : <><img className="ctDarkOnly" src={artUrl("dark")} alt="" loading="lazy" onError={next} />
            <img className="ctLightOnly" src={artUrl("light")} alt="" loading="lazy" onError={next} /></>}
    </span>
  );
}
