// Which look the free tools section wears. Owner, 29 Dec 2026: the red toolbox in BOTH modes.
// To bring the dark vending machine back, change this one word to false; its styles, pictures and movements are all kept.
export const BOX_IN_DARK: boolean = true;

/** The vending machine is the one on show. */
export const isMachine = () => !BOX_IN_DARK && document.documentElement.classList.contains("dark");

/** The style sheets are written for "toolbox in light, machine in dark". This hands both modes to the toolbox. */
export function sectionCss(shared: string, box: string, boxInDark: string) {
  if (!BOX_IN_DARK) return shared + box;
  const both = (css: string) => css.replace(/html:not\(\.dark\) \.ttm/g, "html .ttm.ttm").replace(/\.dark \.ttm/g, ".tm-machine-look .ttm");
  return both(shared) + both(box) + boxInDark;
}
