// The server sends the homepage's built file (index.html) for addresses that have no built page of
// their own: admin, sign-in, profile, dashboard, arcade, my-ad and "page not found" (nginx
// @tt_spa_or_404). The app used to attach itself to that homepage content, so visitors saw the
// homepage first and React reported errors #418/#423 before starting again.
//
// Now: the build marks the homepage file (markHomeShell). When the marked file is opened at any
// other address, a small script in its <head> hides the homepage content before it can show,
// main.tsx empties it, and the app starts fresh (startFreshInShell). Every page with its own built
// file is untouched, and so is the homepage at its own address.

/** Set on <html> by the script below when the homepage file is standing in for another page. */
export const SHELL_ATTR = "data-tt-shell";

const SHELL_HEAD =
  `<style>html[${SHELL_ATTR}] #root{visibility:hidden}` +
  // "Loading…" while the app's files arrive: first over the hidden homepage, then in the emptied page.
  `html[${SHELL_ATTR}] body::before,#root:empty::before{content:"Loading\\2026";position:fixed;top:45%;left:0;right:0;text-align:center;font:500 16px Inter,system-ui,sans-serif;color:#7c8591}</style>` +
  `<script>if(!/^\\/(index\\.html)?$/.test(window.location.pathname))document.documentElement.setAttribute("${SHELL_ATTR}","")</script>`;

/** Build step: add the marker to the homepage's file only. */
export function markHomeShell(route: string, html: string): string {
  if (route !== "/") return html;
  if (!html.includes("</head>")) throw new Error("homeShell: the homepage file has no </head>");
  return html.replace("</head>", () => `${SHELL_HEAD}</head>`);
}

const HYDRATE_CHECK = 'if (!isSSR && process.env.NODE_ENV === "development") {';

/** Build step: vite-react-ssg always attaches in production; let it start fresh when main.tsx asks. */
export function startFreshInShell() {
  let done = false;
  let ssr = false;
  return {
    name: "start-fresh-in-shell",
    apply: "build" as const,
    enforce: "pre" as const,
    configResolved(c: { build: { ssr?: unknown } }) { ssr = !!c.build.ssr; },
    transform(code: string, id: string) {
      if (!/\/vite-react-ssg\/dist\/index\.mjs$/.test(id.split("\\").join("/").split("?")[0])) return;
      if (code.split(HYDRATE_CHECK).length !== 2) throw new Error("homeShell: vite-react-ssg changed; its start-up check was not found");
      done = true;
      return { code: code.replace(HYDRATE_CHECK, () => "if (window.__TT_START_FRESH__) {\n        render(app, container, options);\n      } else " + HYDRATE_CHECK), map: null };
    },
    buildEnd(err?: Error) {
      if (!err && !ssr && !done) throw new Error("homeShell: vite-react-ssg was never seen in the build");
    },
  };
}
