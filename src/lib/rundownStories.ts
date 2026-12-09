import DOMPurify from "isomorphic-dompurify"; // SSG-safe: works in Node build + browser

/**
 * Split a Rundown briefing's HTML into the opening paragraph(s) and one entry per story.
 * Both Rundowns are written the same way: an intro <p>, then <h3>headline</h3><p>summary</p> per story
 * (/opt/tech-news/daily_rundown.py and africa_rundown.py). Shared by RundownTabloid and AfricaRundown.
 */
export function parseRundownStories(html: string) {
  const clean = DOMPurify.sanitize(html, { ADD_ATTR: ["target", "rel", "class"] });
  const parts = clean.split(/<h3[^>]*>/i);
  const intro = parts[0];
  const stories = parts.slice(1).map((chunk) => {
    const end = chunk.indexOf("</h3>");
    const heading = (end >= 0 ? chunk.slice(0, end) : "").replace(/<[^>]+>/g, "").trim();
    const body = end >= 0 ? chunk.slice(end + 5) : chunk;
    return { heading, html: body };
  });
  return { intro, stories };
}
