/**
 * Split sanitized article HTML at natural section breaks (<h2> headings) so
 * deterministic In-Article ad units can be placed between sections without
 * breaking nested lists, tables, or callout boxes, and identically during
 * SSR and client hydration.
 */
export function splitHtmlAtHeadings(html: string): string[] {
  if (!html) return [];
  const parts = html.split(/(?=<h2\b)/i);
  if (parts.length < 3) return [html];

  // Group into up to 3 chunks:
  //   chunk 0: intro + first H2 section (ad 1 renders after this)
  //   chunk 1: next 2 H2 sections (ad 2 renders after this, if present)
  //   chunk 2: remainder of article
  const chunks: string[] = [];
  chunks.push(parts.slice(0, 2).join(""));
  if (parts.length >= 5) {
    chunks.push(parts.slice(2, 4).join(""));
    chunks.push(parts.slice(4).join(""));
  } else {
    chunks.push(parts.slice(2).join(""));
  }
  return chunks.filter(Boolean);
}
