import { useState, useEffect, useRef } from "react";
import { plainTextExcerpt } from "@/lib/plainTextExcerpt";
import { postBodyToText } from "@/lib/renderPostBody";
import { motion } from "framer-motion";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ChevronLeft, ChevronRight, Eye, Share2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CardModal } from "@/components/ui/card-modal";
import { TopicPicker, type TopicOption } from "@/components/blog/TopicPicker";
import { artChoices } from "@/lib/creepyArt";
import { CreepyArt } from "@/components/creepy/CreepyArt";
import { MotionButton, useMotionPause } from "@/components/creepy/MotionButton";
import { useArtOverrides } from "@/components/creepy/useArtOverrides";

interface CreepyTechPost {
  id: string;
  number: number;
  title: string;
  emoji: string;
  category: string;
  content: string;
  views: number;
  created_at: string;
}

const POSTS_PER_PAGE = 12;
const TOPIC_GRADIENT = "from-red-500 to-purple-600";

const categoryColors: Record<string, { badge: string }> = {
  "Smartphone Paranoia": { badge: "bg-red-500/20 text-red-400 border-red-500/30" },
  "Everyday Surveillance": { badge: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  "Cybersecurity & Scams": { badge: "bg-green-500/20 text-green-400 border-green-500/30" },
  "AI & The Creepy Future": { badge: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
  "The Invisible Web": { badge: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  "Smart Home Spying": { badge: "bg-teal-500/20 text-teal-400 border-teal-500/30" },
  "Money & Banking Creep": { badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  "Kids & Tech": { badge: "bg-pink-500/20 text-pink-400 border-pink-500/30" },
  "Big Tech Watching Africa": { badge: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  "Social Media Secrets": { badge: "bg-indigo-500/20 text-indigo-400 border-indigo-500/30" },
  "Your Data for Sale": { badge: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30" },
  "Phone Permissions Gone Wrong": { badge: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  "AI Is Watching": { badge: "bg-violet-500/20 text-violet-400 border-violet-500/30" },
};

const categoryEmojis: Record<string, string> = {
  "Smartphone Paranoia": "📱",
  "Everyday Surveillance": "🛒",
  "Cybersecurity & Scams": "🕵️",
  "AI & The Creepy Future": "🤖",
  "The Invisible Web": "🕸️",
  "Smart Home Spying": "🏠",
  "Money & Banking Creep": "💳",
  "Kids & Tech": "👶",
  "Big Tech Watching Africa": "🌍",
  "Social Media Secrets": "📲",
  "Your Data for Sale": "🏷️",
  "Phone Permissions Gone Wrong": "🔓",
  "AI Is Watching": "👁️",
};

// Topics added later: a neutral badge and emoji until they get their own line above.
const NEW_TOPIC_BADGE = "bg-zinc-700/50 text-zinc-200 border-zinc-500/40";
const NEW_TOPIC_EMOJI = "🔎";

// Every topic with a published article: known ones in the order above, then new names A to Z.
async function readTopics(): Promise<string[]> {
  const present = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("creepy_tech_posts")
      .select("category")
      .eq("is_published", true)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data as { category: string | null }[]) if (row.category?.trim()) present.add(row.category);
    if (data.length < 1000) break;
  }
  const known = Object.keys(categoryColors);
  return [
    ...known.filter((c) => present.has(c)),
    ...[...present].filter((c) => !known.includes(c)).sort((a, b) => a.localeCompare(b)),
  ];
}

// Every published article, for the search.
async function readAllPosts(): Promise<CreepyTechPost[]> {
  const rows: CreepyTechPost[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("creepy_tech_posts")
      .select("*")
      .eq("is_published", true)
      .order("number", { ascending: true })
      .order("id")
      .range(rows.length, rows.length + 999);
    if (error) throw error;
    rows.push(...(data as CreepyTechPost[]));
    if (data.length < 1000) return rows;
  }
}

const REFRESH_MS = 5 * 60_000;

export default function CreepyTech() {
  const [posts, setPosts] = useState<CreepyTechPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [modalPost, setModalPost] = useState<CreepyTechPost | null>(null);
  const [activeCategories, setActiveCategories] = useState<string[]>([]);

  const artOverrides = useArtOverrides();
  const [paused, togglePaused] = useMotionPause();
  const request = useRef(0);
  const [allPosts, setAllPosts] = useState<CreepyTechPost[] | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const [searchPage, setSearchPage] = useState(1);

  const topicOptions: TopicOption[] = [
    { name: "All", emoji: "✨", gradient: TOPIC_GRADIENT, iconColor: "" },
    ...activeCategories.map((c) => ({ name: c, emoji: categoryEmojis[c] ?? NEW_TOPIC_EMOJI, gradient: TOPIC_GRADIENT, iconColor: "" })),
  ];

  // quiet = a refresh in the background: no spinner, and the cards stay if it fails.
  const fetchPosts = async (quiet = false) => {
    const mine = ++request.current;
    if (!quiet) setLoading(true);
    try {
      let query = supabase
        .from("creepy_tech_posts")
        .select("*", { count: "exact" })
        .eq("is_published", true)
        .order("number", { ascending: true })
        .order("id");

      if (selectedCategory) {
        query = query.eq("category", selectedCategory);
      }

      const from = (page - 1) * POSTS_PER_PAGE;
      const to = from + POSTS_PER_PAGE - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (mine !== request.current) return; // a newer page or topic was picked meanwhile
      // Articles were unpublished and this page no longer exists.
      if (page > 1 && (error?.code === "PGRST103" || (!error && !data?.length))) return setPage(1);
      if (error) throw error;
      setPosts(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error("Error fetching creepy tech posts:", err);
    } finally {
      if (mine === request.current) setLoading(false);
    }
  };

  const fetchTopics = async () => {
    try {
      const topics = await readTopics();
      setActiveCategories(topics);
      // The chosen topic lost its last article.
      setSelectedCategory((c) => {
        if (!c || topics.includes(c)) return c;
        setPage(1);
        return null;
      });
    } catch (err) {
      console.error("Error fetching creepy tech topics:", err);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [page, selectedCategory]);

  useEffect(() => {
    fetchTopics();
  }, []);

  // New, edited and unpublished articles show up without a reload: every 5 minutes, and on
  // coming back to the tab (at most once a minute).
  const refresh = useRef(() => {});
  refresh.current = () => {
    fetchPosts(true);
    fetchTopics();
    if (allPosts) fetchAll();
  };
  useEffect(() => {
    let last = Date.now();
    const run = (minAge: number) => {
      if (document.hidden || Date.now() - last < minAge) return;
      last = Date.now();
      refresh.current();
    };
    const onReturn = () => run(60_000);
    const timer = setInterval(() => run(0), REFRESH_MS);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  const totalPages = Math.ceil(totalCount / POSTS_PER_PAGE);

  // The search looks through every article (in the chosen topic), not only the page on screen.
  // The full list is downloaded once, when somebody starts to search.
  const words = searchQuery.trim().toLowerCase();
  const searching = words !== "";
  const fetchAll = async () => {
    try {
      setAllPosts(await readAllPosts());
      setSearchFailed(false);
    } catch (err) {
      console.error("Error loading creepy tech search:", err);
      setSearchFailed(true);
    }
  };
  useEffect(() => {
    if (searching && !allPosts) fetchAll();
  }, [searching]);
  useEffect(() => {
    setSearchPage(1);
  }, [words, selectedCategory]);

  const matches = searching
    ? (allPosts ?? posts).filter(
        (p) =>
          (!selectedCategory || p.category === selectedCategory) &&
          `${p.title}\n${p.category}\n${p.content ?? ""}`.toLowerCase().includes(words)
      )
    : [];
  const pageCount = searching ? Math.ceil(matches.length / POSTS_PER_PAGE) : totalPages;
  const shownPage = searching ? Math.min(searchPage, Math.max(1, pageCount)) : page;
  const goToPage = searching ? setSearchPage : setPage;
  const filteredPosts = searching
    ? matches.slice((shownPage - 1) * POSTS_PER_PAGE, shownPage * POSTS_PER_PAGE)
    : posts;
  const waiting = searching ? !allPosts && !searchFailed : loading;

  const handleShare = async (post: CreepyTechPost) => {
    // Deep-link straight to this post so clicking the shared link opens it.
    const url = `https://techtrendi.com/creepy-tech#post-${post.number}`;
    // Was a raw slice of content, so posts opening with a Markdown heading
    // pushed a literal "#" into the shared WhatsApp/X text.
    const teaser = plainTextExcerpt(post.content, 160);
    const text = `${post.emoji} ${post.title}\n\n${teaser}\n\n👉 Read more:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, text, url });
      } catch {}
    } else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
    }
  };

  // Deep-link landing: if the URL has #post-<number>, fetch that exact post and
  // open it in the modal on load — independent of pagination/filters/draft gaps.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = window.location.hash.match(/^#post-(\d+)$/);
    if (!m) return;
    const num = parseInt(m[1], 10);
    (async () => {
      const { data } = await supabase
        .from("creepy_tech_posts")
        .select("*")
        .eq("number", num)
        .eq("is_published", true)
        .maybeSingle();
      if (data) setModalPost(data as CreepyTechPost);
    })();
  }, []);

  return (
    <Layout>
      <SEOHead
        title="Creepy Tech - The Surprising Things Your Devices Do Behind the Scenes"
        description="The surprising, lesser-known things your devices and apps do with your data — explained in plain language, so you can make informed choices about your privacy."
        canonical="/creepy-tech"
        image="https://techtrendi.com/images/og-creepy-tech.jpg"
      />
      {/* Always the dark surface, like the homepage section (owner's design, 1 Jan 2027):
          paper cards in the light theme, glass cards in the dark theme. */}
      <div className={cn("dark ctRoot text-foreground", paused && "ctPaused")}>
      <section className="relative bg-background overflow-hidden border-b border-border">
        <div className="container relative z-10 py-12 md:py-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-500/10 border border-red-500/20 text-red-500 dark:text-red-400 text-sm font-medium mb-6">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              {totalCount > 0 ? `${totalCount} Things` : "Things"} Worth Knowing About Your Tech
            </span>
            <h1 className="text-4xl md:text-6xl font-black text-foreground mb-4 tracking-tight">
              Creepy <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-purple-500 to-blue-500">Tech</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              The surprising things your devices and apps do behind the scenes — explained simply, so you can decide what you're comfortable with. Learn it, share it, stay informed.
            </p>
          </motion.div>

          {/* Topic button (owner, 31 Oct 2026: same picker as the blog and news pages; the 13
              wrapping pills filled a phone screen before any post showed). */}
          <motion.div
            className="mt-8 max-w-md mx-auto"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <TopicPicker
              options={topicOptions}
              value={selectedCategory ?? "All"}
              onChange={(n) => { setSelectedCategory(n === "All" ? null : n); setPage(1); }}
              hint="Show only the posts you want."
            />
          </motion.div>

          {/* Search bar */}
          <motion.div
            className="mt-6 max-w-md mx-auto relative"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search creepy tech posts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 rounded-full bg-muted border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:border-primary/50 transition-colors"
            />
          </motion.div>
        </div>
      </section>

      {/* Cards grid */}
      <section className="bg-background pb-16 pt-8 min-h-[60vh]">
        <div className="container">
          {waiting ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-muted-foreground text-lg">{searching ? "No article matches that. Try another word or topic." : "No posts found. Check back soon!"}</p>
            </div>
          ) : (
            <>
              <div className="mb-10 flex items-center justify-between gap-3 text-sm text-muted-foreground">
                <span aria-live="polite">{searching ? `${matches.length} ${matches.length === 1 ? "article" : "articles"} found` : `${totalCount} ${totalCount === 1 ? "article" : "articles"}`}</span>
                <MotionButton paused={paused} onToggle={togglePaused} />
              </div>
              <div className="ctGrid">
                {filteredPosts.map((post) => {
                  const isExpanded = expandedCards.has(post.id);
                  const toggleExpand = () => {
                    setExpandedCards((prev) => {
                      const next = new Set(prev);
                      if (next.has(post.id)) next.delete(post.id);
                      else next.add(post.id);
                      return next;
                    });
                  };

                  return (
                    <article key={post.id} className="ctCard">
                      <CreepyArt choices={artChoices(post, artOverrides)} emoji={post.emoji} />
                      <span className="ctTopic">{post.category}</span>
                      <h3><button type="button" aria-haspopup="dialog" onClick={() => setModalPost(post)}>{post.title}</button></h3>
                      {/* 80 of these posts store HTML, so the body is turned into plain text first. */}
                      <p className={isExpanded ? "ctFull" : undefined}>{isExpanded ? postBodyToText(post.content) : plainTextExcerpt(post.content, 420)}</p>
                      <div className="ctActions">
                        {post.content && post.content.length > 300 && (
                          <button type="button" className="ctMore" aria-expanded={isExpanded} aria-label={`${isExpanded ? "Show less of" : "Read more of"} ${post.title}`} onClick={toggleExpand}>
                            {isExpanded ? "Show less" : "Read more"}
                          </button>
                        )}
                        <button type="button" aria-label={`Share ${post.title}`} onClick={() => handleShare(post)}>
                          <Share2 className="w-3.5 h-3.5" aria-hidden />
                          Share
                        </button>
                        <small><Eye className="w-3.5 h-3.5" aria-hidden /><span className="sr-only">Views: </span>{post.views || 0}</small>
                        <small className="!ml-2">#{post.number}</small>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {/* Pagination */}
          {pageCount > 1 && (
            <div className="flex items-center justify-center gap-2 mt-12">
              <Button
                variant="outline"
                size="sm"
                disabled={shownPage === 1}
                onClick={() => goToPage(shownPage - 1)}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Prev
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-1">
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => goToPage(p)}
                    className={cn(
                      "w-9 h-9 rounded-lg text-sm font-medium transition-all duration-200",
                      p === shownPage
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={shownPage === pageCount}
                onClick={() => goToPage(shownPage + 1)}
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}
        </div>
      </section>
      </div>

      <CardModal
        post={modalPost}
        onClose={() => setModalPost(null)}
        onPrev={() => {
          if (!modalPost) return;
          const idx = filteredPosts.findIndex((p) => p.id === modalPost.id);
          if (idx > 0) setModalPost(filteredPosts[idx - 1]);
          else setModalPost(filteredPosts[filteredPosts.length - 1]);
        }}
        onNext={() => {
          if (!modalPost) return;
          const idx = filteredPosts.findIndex((p) => p.id === modalPost.id);
          if (idx < filteredPosts.length - 1) setModalPost(filteredPosts[idx + 1]);
          else setModalPost(filteredPosts[0]);
        }}
        categoryBadgeClass={modalPost ? categoryColors[modalPost.category]?.badge ?? NEW_TOPIC_BADGE : undefined}
        categoryEmoji={modalPost ? categoryEmojis[modalPost.category] ?? NEW_TOPIC_EMOJI : undefined}
        accentColor="text-red-400"
        shareUrl="techtrendi.com/creepy-tech"
      />
    </Layout>
  );
}
