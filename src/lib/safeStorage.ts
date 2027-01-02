// Reading and saving in this browser without ever breaking the page: a full or blocked store makes the plain
// calls throw, and a throw while the page starts took the whole homepage down (found 2 Jan 2027).
export function readSaved(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
export function save(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* not kept for next time; this visit still works */ }
}
