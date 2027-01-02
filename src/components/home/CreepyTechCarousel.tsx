import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Eye, ShieldCheck } from "lucide-react";
import staticCreepyTech from "@/data/creepy-tech.json";
import staticCyberAwareness from "@/data/cyber-awareness.json";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CardModal } from "@/components/ui/card-modal";
import { Awareness, useAwareness } from "./Awareness";
import { CreepyCarousel } from "@/components/creepy/CreepyCarousel";
import { useArtOverrides } from "@/components/creepy/useArtOverrides";

interface Post {
  id: string;
  number: number;
  title: string;
  emoji: string;
  category: string;
  content: string;
}

// variant "safety" = Cyber Awareness only (under the Online Safety pillar).
// variant "creepy" = Creepy Tech only (its own curiosity section, lower down).
export function CreepyTechHomeSection({ variant = "both" }: { variant?: "both" | "safety" | "creepy" }) {
  // Initialize with static data — sections always show, API updates silently
  const [creepyPosts, setCreepyPosts] = useState<Post[]>(staticCreepyTech as Post[]);
  const [modalPost, setModalPost] = useState<Post | null>(null);
  const [modalSource, setModalSource] = useState<"creepy" | "cyber">("creepy");

  const showCreepy = variant === "both" || variant === "creepy";
  const showCyber = variant === "both" || variant === "safety";
  const cyberPosts = useAwareness(staticCyberAwareness as Post[], showCyber, !!modalPost);
  const artOverrides = useArtOverrides(showCreepy);
  // Closing the reader puts the keyboard back on the card it was opened from.
  const openedFrom = useRef<HTMLElement | null>(null);
  const openPost = (post: Post, source: "creepy" | "cyber") => {
    openedFrom.current = document.activeElement as HTMLElement | null;
    setModalPost(post);
    setModalSource(source);
  };
  const closePost = () => {
    setModalPost(null);
    requestAnimationFrame(() => openedFrom.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (showCreepy) supabase
      .from("creepy_tech_posts")
      .select("id, number, title, emoji, category, content")
      .eq("is_published", true)
      .order("number")
      .limit(10)
      .then(({ data }) => {
        if (data && data.length > 0) setCreepyPosts(data);
      });
  }, [showCreepy]);

  return (
    <section
      style={showCyber ? { backgroundColor: "#0B0C0F" } : undefined}
      className={cn("py-12 md:py-16 bg-zinc-950 dark:bg-background dark:border-t dark:border-border relative overflow-hidden", showCreepy && "ctRoot")}
    >
      {/* Subtle grid bg */}
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />
      </div>

      <div className="container relative z-10">
        {/* Header — safety framing for the Cyber Awareness pillar; curiosity
            framing when this is the standalone Creepy Tech section. */}
        {showCyber ? (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9 md:mb-[22px]">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-px w-8 bg-gradient-to-r from-emerald-400 to-cyan-400" />
                <span className="text-xs md:text-[13px] md:leading-4 font-semibold tracking-[0.2em] uppercase text-emerald-400">Stay Safe Online</span>
              </div>
              <h2 className="hp-title text-white">
                Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">online safety</span> toolkit
              </h2>
              <p className="hp-lead text-white/75">
                Plain-English guides and quick alerts — from MoMo fraud to romance scams — drawn from Ghana's CSA and SEC.
              </p>
            </div>
            <Link
              to="/blog/how-to-stay-safe-online-in-ghana"
              className="group inline-flex items-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-xl bg-white/5 border border-white/15 text-sm font-medium text-white hover:bg-white/10 hover:border-white/30 transition-all"
            >
              The full safety guide
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9 md:mb-[22px]">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-px w-8 bg-gradient-to-r from-red-500 to-purple-500" />
                <span className="text-xs md:text-[13px] md:leading-4 font-semibold tracking-[0.2em] uppercase text-red-400">Did You Know?</span>
              </div>
              <h2 className="hp-title text-white">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-purple-500">Creepy Tech</span>
              </h2>
              <p className="hp-lead text-white/75">
                The surprising things your phone, apps and gadgets do behind the scenes — explained in plain language.
              </p>
            </div>
            <div className="ctProps" aria-hidden="true" />
            <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
              <Link to="/creepy-tech" className="ctPill group inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium">
                See them all
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        )}
        {/* Creepy Tech Row */}
        {showCreepy && creepyPosts.length > 0 && (
          <div className={showCyber ? "mb-12" : ""}>
            {/* Inner pill header only needed when both rows share one section;
                in the standalone Creepy section the big header already covers it. */}
            {showCyber && (
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20">
                    <Eye className="w-5 h-5 text-red-500" />
                    <span className="font-semibold text-white">Creepy Tech</span>
                  </div>
                  <span className="hidden md:block text-sm text-zinc-500">The surprising things your devices do behind the scenes</span>
                </div>
                <Button variant="ghost" size="sm" asChild className="text-[15px] text-red-400 hover:text-red-300">
                  <Link to="/creepy-tech" className="flex items-center gap-1">
                    View All
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            )}
            <CreepyCarousel posts={creepyPosts} overrides={artOverrides} open={!!modalPost} onOpen={(post) => openPost(post, "creepy")} />
          </div>
        )}

        {/* Cyber Awareness Row */}
        {showCyber && cyberPosts.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-green-500/10 border border-green-500/20">
                  <ShieldCheck className="w-5 h-5 text-green-500" />
                  <span className="font-semibold text-white">Cyber Awareness</span>
                </div>
                <span className="hidden md:block text-sm text-zinc-500">Protecting your family online, no jargon needed</span>
              </div>
              <Button variant="ghost" size="sm" asChild className="text-[15px] text-green-400 hover:text-green-300">
                <Link to="/cyber-awareness" className="flex items-center gap-1">
                  View All
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </div>
            <Awareness posts={cyberPosts} open={!!modalPost} onOpen={(post) => openPost(post as Post, "cyber")} />
          </div>
        )}
      </div>

      {(() => {
        const allPosts = modalSource === "creepy" ? creepyPosts : cyberPosts;
        return (
          <CardModal
            post={modalPost}
            onClose={closePost}
            onPrev={() => {
              if (!modalPost) return;
              const idx = allPosts.findIndex((p) => p.id === modalPost.id);
              setModalPost(idx > 0 ? allPosts[idx - 1] : allPosts[allPosts.length - 1]);
            }}
            onNext={() => {
              if (!modalPost) return;
              const idx = allPosts.findIndex((p) => p.id === modalPost.id);
              setModalPost(idx < allPosts.length - 1 ? allPosts[idx + 1] : allPosts[0]);
            }}
            accentColor={modalSource === "creepy" ? "text-red-400" : "text-green-400"}
            shareUrl={modalSource === "creepy" ? "techtrendi.com/creepy-tech" : "techtrendi.com/cyber-awareness"}
          />
        );
      })()}
    </section>
  );
}
