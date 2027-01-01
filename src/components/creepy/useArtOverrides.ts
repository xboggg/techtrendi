import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { NO_OVERRIDES, type ArtOverrides } from "@/lib/creepyArt";

// The generated site types do not include this table (DOCS/sql/creepy-tech-artwork.sql).
interface ArtRow { scope: "post" | "category"; ref: string; art_key: string }
type ArtSchema = { public: { Tables: { creepy_tech_artwork: {
  Row: ArtRow; Insert: ArtRow; Update: Partial<ArtRow>; Relationships: [];
} }; Views: Record<never, never>; Functions: Record<never, never> } };
const client = supabase as unknown as SupabaseClient<ArtSchema>;

export async function readArtOverrides(): Promise<ArtOverrides> {
  const found: ArtOverrides = { post: {}, category: {} };
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("creepy_tech_artwork").select("scope,ref,art_key")
      .order("scope").order("ref").range(from, from + 999);
    if (error) throw error;
    for (const row of data) found[row.scope][row.ref] = row.art_key;
    if (data.length < 1000) return found;
  }
}

/** Saves an editor's choice; null puts the original picture back. Row rules allow admins and editors only. */
export async function saveArtOverride(scope: ArtRow["scope"], ref: string, key: string | null) {
  const table = client.from("creepy_tech_artwork");
  const { data, error } = key
    ? await table.upsert({ scope, ref, art_key: key }, { onConflict: "scope,ref" }).select("ref")
    : await table.delete().eq("scope", scope).eq("ref", ref).select("ref");
  if (error) throw error;
  if (key && !data?.length) throw new Error("Not saved");
}

/** Editors' choices for readers. Without the table (or offline) the built-in pictures are used. */
export function useArtOverrides(enabled = true) {
  const [overrides, setOverrides] = useState(NO_OVERRIDES);
  useEffect(() => {
    if (!enabled) return;
    let gone = false;
    readArtOverrides().then((o) => { if (!gone) setOverrides(o); }, () => {});
    return () => { gone = true; };
  }, [enabled]);
  return overrides;
}
