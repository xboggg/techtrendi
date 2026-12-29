import { lazy, type ComponentType } from "react";

/**
 * React.lazy for extras the page can do without. If the file fails to load (weak internet, or an old
 * tab after a deploy) the extra is left out and the page keeps working. A plain lazy() would pass the
 * failure up to the site-wide ErrorBoundary, which replaces the whole page with "Oops!".
 */
export const quietLazy = <P extends object>(load: () => Promise<{ default: ComponentType<P> }>) =>
  lazy<ComponentType<P>>(() => load().catch(() => ({ default: () => null })));
