// "Listen": the visitor's own device reads the headlines aloud, only after a tap. Voices that send text
// to a company's server (localService false) are never used; without a built-in English voice it says so.
import { useCallback, useEffect, useRef, useState } from "react";

const PREFERRED = ["en-gh", "en-ng", "en-za", "en-gb"];
function localVoice(): SpeechSynthesisVoice | null {
  const own = window.speechSynthesis.getVoices().filter((v) => v.localService && /^en/i.test(v.lang));
  const lang = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace("_", "-");
  for (const p of PREFERRED) { const v = own.find((x) => lang(x) === p); if (v) return v; }
  return own.find((v) => v.default) ?? own[0] ?? null;
}

export function useNarration(near: boolean) {
  const [speaking, setSpeaking] = useState(false);
  const [missing, setMissing] = useState(false);
  const run = useRef(0);
  const keep = useRef<SpeechSynthesisUtterance | null>(null);
  const volume = useRef(0.85);

  // Some browsers fill their voice list only after it is first asked for.
  useEffect(() => { if (near && "speechSynthesis" in window) window.speechSynthesis.getVoices(); }, [near]);

  const stop = useCallback(() => {
    // Only ever silences our own reading.
    if (keep.current) window.speechSynthesis.cancel();
    keep.current = null;
    run.current++;
    setSpeaking(false);
  }, []);

  /** Reads one line, then calls `done`. Returns false when this device has no voice of its own. */
  const say = useCallback((text: string, done: () => void): boolean => {
    const voice = "speechSynthesis" in window ? localVoice() : null;
    if (!voice) { setMissing(true); setSpeaking(false); return false; }
    window.speechSynthesis.cancel();
    const id = ++run.current, u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.volume = volume.current;
    u.onend = () => { if (id === run.current) done(); };
    u.onerror = () => { if (id === run.current) { keep.current = null; setSpeaking(false); } };
    keep.current = u; // held on to: Chrome forgets "onend" of a line nobody keeps
    setMissing(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
    return true;
  }, []);

  useEffect(() => {
    const quiet = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", quiet);
    return () => { document.removeEventListener("visibilitychange", quiet); stop(); };
  }, [stop]);

  return { speaking, missing, say, stop, volume };
}
