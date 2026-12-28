// Browsers slow down normal page timers when a tab is in the background (to about once a minute).
// A small worker keeps its own time, so a countdown still ends on time while people use another tab.
export function startTicker(onTick: () => void, everyMs = 250): () => void {
  let timer: number | undefined;
  const plain = () => {
    timer ??= window.setInterval(onTick, everyMs);
  };
  let worker: Worker | undefined;
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${everyMs})`], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = onTick;
    worker.onerror = plain;
  } catch {
    plain();
  }
  return () => {
    worker?.terminate();
    window.clearInterval(timer);
  };
}
