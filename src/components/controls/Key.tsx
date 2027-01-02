// The site's round metal and glass buttons (owner's Phase 3 package, 2 Jan 2027). The button faces and the small
// signs on them are the supplied drawings in src/assets/controls; the sign takes the colour of the text.
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import close from "@/assets/controls/glyph-close.svg";
import down from "@/assets/controls/glyph-down.svg";
import next from "@/assets/controls/glyph-next.svg";
import pause from "@/assets/controls/glyph-pause.svg";
import play from "@/assets/controls/glyph-play.svg";
import previous from "@/assets/controls/glyph-previous.svg";
import up from "@/assets/controls/glyph-up.svg";
import "./controls.css";

const GLYPHS = { close, down, next, pause, play, previous, up };
export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, className }: { name: GlyphName; className?: string }) {
  const url = `url("${GLYPHS[name]}")`;
  return <span aria-hidden="true" className={cn("tk-glyph", className)} style={{ WebkitMaskImage: url, maskImage: url }} />;
}

interface KeyProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  glyph: GlyphName;
  label: string;
}
export const Key = forwardRef<HTMLButtonElement, KeyProps>(({ glyph, label, className, ...rest }, ref) => (
  <button ref={ref} type="button" aria-label={label} className={cn("tk-key", className)} {...rest}>
    <Glyph name={glyph} />
  </button>
));
Key.displayName = "Key";
