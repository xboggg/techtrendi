// Keeps the Reading Room's guides and both Rundowns up to date. The build bakes the first copy into the
// page; the browser reads again after opening, every five minutes and when the tab comes back.
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { accraDay, choosePages, fillPages, headlinesFrom, toRoomGuide, type GuideRow, type Room, type RoomEdition, type RoomGuide } from "@/lib/readingRoom";

const MINUTE = 60000;
const GUIDES_AGE = 30 * MINUTE;

async function readGuides(now: number): Promise<RoomGuide[][]> {
  const rows: GuideRow[] = [];
  for (;;) {
    const { data, error } = await supabase.from("articles").select("slug,category,created_at,views,is_featured,tags")
      .eq("is_published", true).order("created_at", { ascending: false }).order("slug").range(rows.length, rows.length + 499);
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as GuideRow[]));
    if (!data || data.length < 500) break;
  }
  const chosen = choosePages(rows, now);
  if (!chosen.length) return [];
  const { data, error } = await supabase.from("articles").select("slug,title,category,cover_image,read_time_minutes")
    .eq("is_published", true).in("slug", chosen.flat().map((g) => g.slug));
  if (error) throw error;
  return fillPages(chosen, (data ?? []).flatMap((r) => toRoomGuide(r) ?? []));
}

export async function readHeadlines(id: string): Promise<string[]> {
  const { data, error } = await supabase.from("news").select("content").eq("id", id).eq("is_published", true).maybeSingle();
  if (error) throw error;
  return headlinesFrom(data?.content);
}

async function readEditions(prefix: string, known: RoomEdition[]): Promise<RoomEdition[]> {
  const { data, error } = await supabase.from("news").select("id,title,slug,created_at")
    .eq("is_published", true).like("slug", `${prefix}%`).lte("created_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(10);
  if (error) throw error;
  const list = (data ?? []).map((e) => ({ ...e, headlines: known.find((k) => k.id === e.id)?.headlines })) as RoomEdition[];
  // The newest edition arrives together with its headlines, never as an empty radio.
  if (list[0] && !list[0].headlines) list[0].headlines = await readHeadlines(list[0].id);
  return list;
}

export function useReadingRoom(baked: Room | null, enabled: boolean) {
  const [room, setRoom] = useState<Room | null>(baked);
  const [failed, setFailed] = useState(false);
  const now = useRef<Room | null>(baked);
  const waiting = useRef<Room | null>(null);
  const held = useRef(false);

  const show = useCallback((next: Room) => {
    waiting.current = null;
    if (JSON.stringify(next) === JSON.stringify(now.current)) return;
    now.current = next;
    setRoom(next);
  }, []);
  /** While the section is on screen a newer copy waits, so nothing changes under the reader's eyes. */
  const hold = useCallback((v: boolean) => {
    held.current = v;
    if (!v && waiting.current) show(waiting.current);
  }, [show]);

  useEffect(() => {
    if (!enabled) return;
    let gone = false, busy = false, last = 0, guidesAt = 0;
    const refresh = async () => {
      if (gone || busy || document.hidden || Date.now() - last < MINUTE) return;
      busy = true;
      try {
        const t = Date.now(), base = waiting.current ?? now.current;
        const fresh = base && base.day === accraDay(t) && t - guidesAt < GUIDES_AGE;
        const [pages, world, africa] = await Promise.all([
          fresh ? base.pages : readGuides(t),
          readEditions("the-rundown-", base?.world ?? []),
          readEditions("africa-rundown-", base?.africa ?? []),
        ]);
        if (gone) return;
        if (!fresh) guidesAt = t;
        last = t;
        const next: Room = { day: accraDay(t), pages, world, africa };
        if (held.current && now.current) waiting.current = next;
        else show(next);
      } catch {
        // No connection: the last good copy stays.
        if (!gone && !now.current) setFailed(true);
      } finally { busy = false; }
    };
    const onTab = () => {
      // Nobody is looking at a hidden tab: a good moment for the waiting copy.
      if (document.hidden) { if (waiting.current) show(waiting.current); } else void refresh();
    };
    void refresh();
    const timer = setInterval(refresh, 5 * MINUTE);
    document.addEventListener("visibilitychange", onTab);
    return () => { gone = true; clearInterval(timer); document.removeEventListener("visibilitychange", onTab); };
  }, [enabled, show]);

  return { room, failed, hold };
}
