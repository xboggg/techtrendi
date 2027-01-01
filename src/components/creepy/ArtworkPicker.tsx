// Admin > Creepy Tech: choose the picture of one article, or the standard picture of a topic.
import { useEffect, useMemo, useState } from "react";
import { Check, RotateCcw, Search } from "lucide-react";
import toast from "react-hot-toast";
import inventory from "@/data/creepyArtInventory.json";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { artChoices, categoryArt, type ArtOverrides, type ArtPost } from "@/lib/creepyArt";
import { CreepyArt } from "./CreepyArt";
import { saveArtOverride } from "./useArtOverrides";

export type ArtTarget = { scope: "post"; post: ArtPost & { emoji: string } } | { scope: "category"; categories: string[] };

interface Props {
  target: ArtTarget | null;
  overrides: ArtOverrides;
  /** False until the artwork table exists in the database: then the picker only shows, it cannot save. */
  ready: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const nameOf = (key: string) => inventory.find((a) => a.key === key)?.title ?? key;

export function ArtworkPicker({ target, overrides, ready, onClose, onSaved }: Props) {
  const [topic, setTopic] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const post = target?.scope === "post" ? target.post : null;
  const firstTopic = target?.scope === "category" ? target.categories[0] ?? "" : "";
  useEffect(() => { setTopic(firstTopic); setQuery(""); setPicked(null); }, [target, firstTopic]);

  const scope = target?.scope ?? "post";
  const ref = post ? post.id : topic;
  const current = post ? artChoices(post, overrides) : categoryArt(topic, overrides);
  const chosen = overrides[scope][ref];
  const shown = picked ? [picked, ...current] : current;
  const list = useMemo(() => {
    const words = query.trim().toLowerCase();
    return inventory.filter((a) => `${a.key} ${a.title} ${a.category} ${a.brief}`.toLowerCase().includes(words));
  }, [query]);

  const save = async (key: string | null) => {
    setSaving(true);
    try {
      await saveArtOverride(scope, ref, key);
      toast.success(key ? "Artwork saved" : "Original artwork is back");
      setPicked(null);
      onSaved();
    } catch (err) {
      console.error(err);
      toast.error("Could not save the artwork");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!target} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogTitle>{post ? "Article artwork" : "Topic artwork"}</DialogTitle>
        <DialogDescription>
          {post ? post.title : "Used by every article in the topic that has no picture of its own."}
        </DialogDescription>
        {!ready && <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">You can look around, but saving needs the artwork table to be added to the database first.</p>}
        {target?.scope === "category" && (
          <select aria-label="Topic" value={topic} onChange={(e) => { setTopic(e.target.value); setPicked(null); }}
            className="h-10 rounded-md border border-border bg-background px-3 text-sm">
            {target.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        )}
        <div className="flex flex-wrap items-center gap-4">
          {/* Both looks, whatever theme the admin uses. */}
          {["bg-[#111a30]", "bg-[#f9e6cd]"].map((bg) => (
            <div key={bg} className={cn("ctRoot ctStill relative h-24 w-24 shrink-0 rounded-xl", bg)}><CreepyArt choices={shown} emoji={post?.emoji} /></div>
          ))}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{shown[0] ? nameOf(shown[0]) : "Emoji"}</p>
            <p className="text-muted-foreground">{picked ? "Preview, not saved yet" : chosen ? "Chosen by an editor" : "Original artwork"}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" disabled={!ready || !picked || saving || !ref} onClick={() => save(picked)}><Check className="mr-1 h-4 w-4" />Save</Button>
              <Button size="sm" variant="outline" disabled={!ready || !chosen || saving} onClick={() => save(null)}><RotateCcw className="mr-1 h-4 w-4" />Reset to original</Button>
            </div>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          <input type="search" aria-label="Find a picture" placeholder="Find a picture, e.g. camera" value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm" />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {list.map((a) => (
            <button key={a.key} type="button" aria-pressed={shown[0] === a.key} title={a.brief} onClick={() => setPicked(a.key)}
              className={cn("rounded-lg border p-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary", shown[0] === a.key ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}>
              <span className="ctRoot ctStill relative mx-auto mb-1 block h-20 w-20"><CreepyArt choices={[a.key]} /></span>
              <span className="line-clamp-2">{a.title}</span>
            </button>
          ))}
          {list.length === 0 && <p className="col-span-full py-6 text-center text-sm text-muted-foreground">No picture matches that word.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
