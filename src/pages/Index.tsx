import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Sparkles, Shield, Zap, BookOpen, Star, TrendingUp, Clock, Eye, FileText,
  ChevronLeft, ChevronRight, Gamepad2, Send, Globe, Calculator, Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
// No static JSON fallback — API-first with sessionStorage cache
import staticNews from "@/data/news.json";
// No static featured articles fallback
import staticFeaturedGuides from "@/data/featured-guides.json";
import { CreepyTechHomeSection } from "@/components/home/CreepyTechCarousel";
import { RundownLive } from "@/components/home/RundownLive";
import { cn } from "@/lib/utils";
import { AnimatedCard } from "@/components/ui/animated-card";
import { AutoCarousel } from "@/components/home/AutoCarousel";
import { CarouselItem } from "@/components/ui/carousel";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { AnimatedTestimonials } from "@/components/ui/animated-testimonials";
import { HeroSearch } from "@/components/home/HeroSearch";
import { SponsoredCard } from "@/components/sponsored/SponsoredCard";
import bakedHeroSlides from "@/data/heroSlides.json";
import { cleanHeroSlides, FALLBACK_HERO_SLIDES, HERO_SELECT, sameHeroSlides, type HeroSlide } from "@/lib/heroSlides";
import { newsLabel } from "@/lib/newsTopic";

interface TrendingArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  cover_image: string | null;
  read_time_minutes: number | null;
  views: number | null;
}

interface FeaturedGuide {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  cover_image: string | null;
  read_time_minutes: number | null;
  // News cards showed "x days ago" while guides showed only reading time, so
  // readers had no way to tell whether a guide was current.
  updated_at?: string | null;
  created_at?: string | null;
}

/**
 * Short absolute date for guide cards, e.g. "12 Oct 2026".
 *
 * Deliberately absolute rather than the relative "x days ago" used on news
 * cards: news is about recency, a guide is about whether the advice still
 * holds. "Updated 12 Oct 2026" answers that; "40 days ago" does not.
 *
 * Module scope because EditorsPickCarousel is a separate top-level component
 * and cannot reach the formatTimeAgo defined inside Index().
 */
function formatGuideDate(dateString: string | null | undefined): string | null {
  if (!dateString) return null;
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface NewsItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  topic?: string | null;
  cover_image: string | null;
  read_time_minutes: number | null;
  created_at: string;
}

interface TickerItem {
  text: string;
  link: string | null;
  emoji: string | null;
  sort_order: number;
}
interface TickerSettings {
  enabled: boolean;
  position: "fixed" | "static";
  speed_secs: number;
}

// Hero background pictures (rotate with a crossfade). Managed in /admin/hero-images
// (owner, 31 Oct 2026); the build bakes the list in, the page re-reads it on load.
const BAKED_HERO_SLIDES = (() => {
  const s = cleanHeroSlides(bakedHeroSlides);
  return s.length ? s : FALLBACK_HERO_SLIDES;
})();

const categoryLabels: Record<string, string> = {
  phones: "Phones",
  productivity: "Productivity",
  security: "Security",
  "how-to": "How-To",
  "ai-tech": "AI Tech",
  "smart-income": "Smart Income",
};

// Flagship local tools — TechTrendi's real differentiation (no global site has these).
// `burst` = the comic speech-burst badge (tool-specific).
const flagshipTools = [
  { title: "ECG Bill Estimator", description: "Estimate your electricity bill on the PURC 2026 tariff", icon: Zap, gradient: "from-amber-500 to-yellow-600", href: "/tools/ecg-bill-estimator", burst: "ECG!" },
  { title: "Ghana Tax Calculator", description: "PAYE, SSNIT & VAT (new 2026 rules)", icon: Calculator, gradient: "from-green-600 to-emerald-700", href: "/tools/ghana-tax-calculator", burst: "GRA!" },
  { title: "Ghana Scam Checker", description: "Check a suspicious message before you reply", icon: Shield, gradient: "from-cyan-500 to-blue-600", href: "/tools/ghana-scam-checker", burst: "419!" },
  { title: "MoMo Fee Calculator", description: "MTN MoMo & Telecel Cash fees — no E-Levy", icon: Calculator, gradient: "from-yellow-400 to-orange-500", href: "/tools/momo-fee-calculator", burst: "MTN!" },
];

// Browse-by-category — the biggest/most relevant categories (counts are real).
const toolCategories = [
  {
    id: "business",
    title: "Business & Freelancer",
    description: "Invoicing, calculators, and money tools for hustlers and small businesses",
    icon: TrendingUp,
    gradient: "from-green-500 to-emerald-600",
    count: 28,
  },
  {
    id: "security",
    title: "Security & Privacy",
    description: "Scam checkers, password tools, and privacy utilities to keep you safe",
    icon: Shield,
    gradient: "from-cyan-500 to-blue-600",
    count: 7,
  },
  {
    id: "productivity",
    title: "Productivity",
    description: "Timers, trackers, journals and tools to supercharge your daily workflow",
    icon: Zap,
    gradient: "from-yellow-400 to-orange-500",
    count: 22,
  },
  {
    id: "creator",
    title: "Creator & Marketing",
    description: "Content tools, caption generators, and analytics for creators",
    icon: Send,
    gradient: "from-purple-400 to-pink-500",
    count: 23,
  },
];

// Auto-sliding "Editor's Pick" card — sits in the top-left slot of the
// Latest Guides section. Cycles through the admin-flagged is_featured
// articles on a timer, pauses while the mouse is over it (desktop) or
// briefly after a finger swipe (mobile — auto-resumes after a few seconds
// rather than staying paused forever, which was the original bug: touch
// devices have no "mouse leave" to un-pause on).
const SWIPE_RESUME_DELAY = 6000; // ms of quiet after a touch swipe before auto-slide resumes

function EditorsPickCarousel({ picks }: { picks: FeaturedGuide[] }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [touchPausedUntil, setTouchPausedUntil] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const wasSwipe = useRef(false);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goTo = useCallback((i: number) => setIndex(((i % picks.length) + picks.length) % picks.length), [picks.length]);

  useEffect(() => {
    if (picks.length < 2 || hovered || Date.now() < touchPausedUntil) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % picks.length), 5500);
    return () => clearInterval(id);
  }, [picks.length, hovered, touchPausedUntil]);

  // Re-check the touch pause window on a slower tick so auto-slide actually
  // resumes SWIPE_RESUME_DELAY after the last swipe, instead of staying
  // paused until the next unrelated re-render.
  useEffect(() => {
    if (touchPausedUntil === 0) return;
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => setTouchPausedUntil(0), Math.max(0, touchPausedUntil - Date.now()));
    return () => { if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current); };
  }, [touchPausedUntil]);

  const handleTouchStart = (e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    const isSwipe = Math.abs(deltaX) > 40;
    wasSwipe.current = isSwipe;
    if (isSwipe) {
      // Swipe left = next, swipe right = previous.
      goTo(index + (deltaX < 0 ? 1 : -1));
    }
    setTouchPausedUntil(Date.now() + SWIPE_RESUME_DELAY);
  };
  // The browser fires a click right after touchend — if that touch was a
  // swipe (not a tap), suppress the Link navigation so swiping doesn't also
  // open the currently-shown article.
  const handleClick = (e: React.MouseEvent) => {
    if (wasSwipe.current) { e.preventDefault(); wasSwipe.current = false; }
  };

  const guide = picks[index];
  if (!guide) return null;

  return (
    <Link
      to={`/blog/${guide.slug}`}
      className="group relative rounded-2xl overflow-hidden bg-muted aspect-[16/10] block touch-pan-y select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={handleClick}
    >
      {picks.map((p, i) => (
        <img
          key={p.id}
          src={p.cover_image || ""}
          alt={p.title}
          className={cn(
            "absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out",
            i === index ? "opacity-100" : "opacity-0"
          )}
        />
      ))}
      {!guide.cover_image && (
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
          <BookOpen className="w-16 h-16 text-muted-foreground/30" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/95 text-amber-950 text-xs font-bold shadow-sm">
        <Star className="w-3.5 h-3.5 fill-current" /> Editor's Pick
      </span>

      <div className="absolute bottom-0 left-0 right-0 p-6">
        <div className="flex items-center gap-2 mb-3">
          <Badge className="bg-primary hover:bg-primary text-primary-foreground border-0 rounded-full px-3 py-1 text-xs">
            {categoryLabels[guide.category] || guide.category}
          </Badge>
          <span className="flex items-center gap-1 text-white/70 text-xs">
            <Clock className="w-3 h-3" />
            {guide.read_time_minutes || 5} Minutes
          </span>
          {/* Guides previously showed only reading time, so a reader could not
              tell whether the advice was current. */}
          {formatGuideDate(guide.updated_at || guide.created_at) && (
            <span className="flex items-center gap-1 text-white/70 text-xs">
              <Calendar className="w-3 h-3" />
              {formatGuideDate(guide.updated_at || guide.created_at)}
            </span>
          )}
        </div>
        <h2 className="text-lg md:text-xl font-bold text-white group-hover:text-primary/90 transition-colors line-clamp-2">
          {guide.title}
        </h2>

        {picks.length > 1 && (
          <div className="flex items-center gap-1.5 mt-4" onClick={(e) => e.preventDefault()}>
            {picks.map((p, i) => (
              <button
                key={p.id}
                aria-label={`Show ${p.title}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIndex(i); }}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-5 bg-amber-400" : "w-1.5 bg-white/40 hover:bg-white/60"
                )}
              />
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

export default function Index() {
  const { subscription } = useAuth();
  // SessionStorage cache for instant repeat visits, API fetch for fresh data
  const [trendingArticles, setTrendingArticles] = useState<TrendingArticle[]>(() => {
    try { const c = sessionStorage.getItem("home:trending"); if (c) return JSON.parse(c); } catch {} return [];
  });
  const [loadingTrending, setLoadingTrending] = useState(trendingArticles.length === 0);
  const [featuredGuides, setFeaturedGuides] = useState<FeaturedGuide[]>(
    staticFeaturedGuides as FeaturedGuide[]
  );
  const [loadingGuides, setLoadingGuides] = useState(false);
  // Separate from featuredGuides (which is now "newest published," see
  // fetchFeaturedGuides) — this is specifically the admin-flagged
  // is_featured=true articles, used only for the auto-sliding Editor's Pick
  // card so a hand-picked article always has a guaranteed spot.
  const [editorsPicks, setEditorsPicks] = useState<FeaturedGuide[]>([]);
  const [latestNews, setLatestNews] = useState<NewsItem[]>([]);
  const [loadingNews, setLoadingNews] = useState(true);
  // Distinguish "the fetch failed" from "there genuinely is no news". Both
  // used to show "No news yet. Check back soon!", which is actively
  // misleading when 477 articles are published — it sent two separate
  // investigations hunting for a database outage that never happened.
  const [newsError, setNewsError] = useState(false);
  const [internationalNews, setInternationalNews] = useState<NewsItem[]>([]);
  const [loadingIntlNews, setLoadingIntlNews] = useState(true);
  const [tickerItems, setTickerItems] = useState<TickerItem[]>([]);
  const [tickerSettings, setTickerSettings] = useState<TickerSettings | null>(null);
  // Hero: crossfade between two images (keeps the breathing-zoom effect).
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(BAKED_HERO_SLIDES);

  useEffect(() => {
    // Removed fetchTrendingArticles — was fetched but never rendered (dead code)
    fetchFeaturedGuides();
    fetchEditorsPicks();
    fetchLatestNews();
    fetchInternationalNews();
    fetchTicker();
    fetchHeroSlides();
  }, []);

  // Rotate the hero pictures every 7s (crossfade via CSS). Respects
  // reduced-motion: if set, stay on the first picture (no rotation).
  useEffect(() => {
    if (heroSlides.length < 2) return;
    if (typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setHeroIndex((i) => (i + 1) % heroSlides.length), 7000);
    return () => clearInterval(id);
  }, [heroSlides.length]);

  // Newest list from admin; only swaps if it differs from the baked one.
  const fetchHeroSlides = async () => {
    try {
      const { data } = await supabase.from("hero_slides").select(HERO_SELECT)
        .eq("is_active", true).order("sort_order", { ascending: true });
      const fresh = cleanHeroSlides(data);
      if (!fresh.length || sameHeroSlides(fresh, BAKED_HERO_SLIDES)) return;
      setHeroIndex(0);
      setHeroSlides(fresh);
    } catch { /* silent — the baked pictures stay */ }
  };

  const fetchTicker = async () => {
    try {
      const [{ data: its }, { data: st }] = await Promise.all([
        supabase.from("ticker_items").select("text,link,emoji,sort_order")
          .eq("is_active", true).order("sort_order", { ascending: true }),
        supabase.from("ticker_settings").select("enabled,position,speed_secs").eq("id", 1).single(),
      ]);
      if (its) setTickerItems(its as TickerItem[]);
      if (st) setTickerSettings(st as TickerSettings);
    } catch { /* silent — ticker just won't render */ }
  };

  const fetchTrendingArticles = async () => {
    try {
      const { data, error } = await supabase
        .from("articles")
        .select("id, title, slug, excerpt, category, cover_image, read_time_minutes, views")
        .eq("is_published", true)
        .order("views", { ascending: false, nullsFirst: false })
        .limit(4);

      if (!error && data && data.length > 0) {
        setTrendingArticles(data);
        try { sessionStorage.setItem("home:trending", JSON.stringify(data)); } catch {}
      }
    } catch (error) {
      // Silent fail — cached data showing if available
    } finally {
      setLoadingTrending(false);
    }
  };

  const fetchFeaturedGuides = async () => {
    try {
      // Newest published articles, not gated on a manual is_featured flag —
      // scheduled/automated posts set is_published but never is_featured, so
      // they were invisible here until someone opened the admin and flagged
      // them by hand. Same live "newest first" pattern as the news sections.
      const { data, error } = await supabase
        .from("articles")
        .select("id, title, slug, excerpt, category, cover_image, read_time_minutes, updated_at, created_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(8);

      if (!error && data && data.length > 0) {
        setFeaturedGuides(data);
      }
    } catch (error) {
      // Silent fail — static data already showing
    } finally {
      setLoadingGuides(false);
    }
  };

  const fetchEditorsPicks = async () => {
    try {
      const { data, error } = await supabase
        .from("articles")
        .select("id, title, slug, excerpt, category, cover_image, read_time_minutes, updated_at, created_at")
        .match({ is_published: true, is_featured: true })
        .order("created_at", { ascending: false })
        .limit(8);

      if (!error && data && data.length > 0) {
        setEditorsPicks(data);
      }
    } catch (error) {
      // Silent fail — the top-left slot just won't render the carousel
    }
  };

  const fetchLatestNews = async () => {
    try {
      const { data, error } = await supabase
        .from("news")
        .select("id, title, slug, excerpt, category, topic, cover_image, read_time_minutes, created_at")
        .eq("is_published", true)
        .eq("category", "Africa Tech")
        // The Rundown has its own box beside this grid — keep it out.
        .not("slug", "like", "the-rundown-%")
        .order("created_at", { ascending: false })
        .limit(9);

      if (error) {
        // Reached the API but it refused — rate limit, auth, network blip.
        setNewsError(true);
        setLatestNews([]);
      } else {
        setNewsError(false);
        setLatestNews(data ?? []);
      }
    } catch {
      // Never reached the API at all: offline, DNS, VPN interception, CORS.
      setNewsError(true);
      setLatestNews([]);
    } finally {
      setLoadingNews(false);
    }
  };

  const fetchInternationalNews = async () => {
    try {
      // "The Rundown" — our original daily world-tech briefing (slug the-rundown-*):
      // today's edition plus the four before it (RundownLive).
      const { data, error } = await supabase
        .from("news")
        .select("id, title, slug, excerpt, category, cover_image, read_time_minutes, created_at")
        .eq("is_published", true)
        .like("slug", "the-rundown-%")
        .order("created_at", { ascending: false })
        .limit(5);

      if (!error && data && data.length > 0) {
        setInternationalNews(data);
      }
    } catch {
      // Silent fail
    } finally {
      setLoadingIntlNews(false);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  // Badge colour per news topic (27 Nov 2026), same colours as the /news topic picker.
  const newsCategoryColors: Record<string, string> = {
    "Money & Fintech": "bg-green-600",
    "Government & Policy": "bg-slate-600",
    AI: "bg-purple-500",
    "Telecoms & Internet": "bg-sky-600",
    "Startups & Funding": "bg-teal-600",
    Crypto: "bg-amber-500",
    "Energy & Mobility": "bg-lime-600",
    "Cybersecurity & Scams": "bg-red-500",
    "Skills & Education": "bg-orange-500",
    "Economy & Business": "bg-indigo-500",
    "Africa Tech Weekly": "bg-yellow-600",
    "The Rundown": "bg-pink-600",
  };

  // Admin-managed ticker (see /admin/ticker). Rendered either pinned to the
  // viewport bottom (fixed) or in-flow right under the hero (static). One
  // renderer, placed in the right spot below based on the setting.
  const renderTicker = () => {
    if (!tickerSettings?.enabled || tickerItems.length === 0) return null;
    const isFixed = tickerSettings.position === "fixed";
    const dur = `${Math.max(10, tickerSettings.speed_secs || 40)}s`;
    return (
      <>
        {isFixed && <div aria-hidden="true" className="h-10" />}
        <div className={`ticker-wrap z-40 bg-slate-950/95 backdrop-blur-sm border-y border-white/10 overflow-hidden ${isFixed ? "fixed bottom-0 inset-x-0" : "relative w-full"}`}>
          <div className="h-0.5 bg-gradient-to-r from-[#ce1126] via-[#fcd116] to-[#006b3f] animate-flag-flow" />
          <div className="overflow-hidden py-2">
            <div className="flex w-max animate-ticker-scroll" style={{ animationDuration: dur }}>
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  className="flex items-center shrink-0 text-sm text-white/55"
                  aria-hidden={dup === 1 ? true : undefined}
                >
                  {tickerItems.map((it, idx) => {
                    const content = (
                      <span className="inline-flex items-center gap-1.5">
                        {it.emoji && <span>{it.emoji}</span>}
                        {it.text}
                      </span>
                    );
                    const inner = it.link
                      ? (it.link.startsWith("/")
                          ? <Link to={it.link} className="text-white/85 hover:text-white transition-colors underline-offset-2 hover:underline">{content}</Link>
                          : <a href={it.link} target="_blank" rel="noopener noreferrer" className="text-white/85 hover:text-white transition-colors underline-offset-2 hover:underline">{content}</a>)
                      : <span className="text-white/70">{content}</span>;
                    return (
                      <span key={idx} className="flex items-center">
                        <span className="px-6">{inner}</span>
                        <span className="text-white/15">•</span>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  };
  const isTickerStatic = tickerSettings?.enabled && tickerSettings.position === "static" && tickerItems.length > 0;

  return (
    <Layout>
      <SEOHead
        title="Ghana's Tech News, Tools & Digital Insights"
        description="Daily tech news from Ghana and Africa, 130+ free tools including a Ghana tax calculator and scam checker, and practical guides on online safety and AI."
        canonical="/"
        imageAlt="The TechTrendi logo over a laptop and the Accra skyline at dusk"
        keywords={["Ghana tech news", "Africa technology", "Ghana technology blog", "Ghana tax calculator", "Ghana cybersecurity", "online safety Ghana", "Ghana digital tools"]}
      />
      {/* WebSite + Organization Schema */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": "https://techtrendi.com/#website",
            "url": "https://techtrendi.com",
            "name": "TechTrendi",
            "description": "Tech News, Expert Guides & Free Tools for Africa",
            "publisher": { "@id": "https://techtrendi.com/#organization" },
            "potentialAction": {
              "@type": "SearchAction",
              "target": { "@type": "EntryPoint", "urlTemplate": "https://techtrendi.com/blog?q={search_term_string}" },
              "query-input": "required name=search_term_string"
            }
          },
          {
            "@type": "Organization",
            "@id": "https://techtrendi.com/#organization",
            "name": "TechTrendi",
            "url": "https://techtrendi.com",
            "logo": { "@type": "ImageObject", "url": "https://techtrendi.com/og-image.jpg" },
            "founder": { "@type": "Person", "name": "Edmund A.", "url": "https://techtrendi.com/about" },
            "sameAs": [
              "https://twitter.com/techtrendi",
              "https://facebook.com/techtrendi",
              "https://instagram.com/techtrendi",
              "https://tiktok.com/@tech.trendi"
            ],
            "contactPoint": { "@type": "ContactPoint", "contactType": "editorial", "url": "https://techtrendi.com/contact" }
          }
        ]
      })}} />
      {/* Hero — full-bleed dark image; fills the viewport so it meets the bottom ticker */}
      <section className="relative overflow-hidden min-h-[100svh] flex items-center border-b border-border/50">
        {/* Rotating background images — each crossfades in/out and keeps the
            slow breathing zoom (animate-hero-zoom). */}
        {heroSlides.map((s, i) => (
          <div
            key={`${s.image_url}-${i}`}
            {...(i === heroIndex && s.alt ? { role: "img", "aria-label": s.alt } : { "aria-hidden": true })}
            className={`hero-layer animate-hero-zoom absolute inset-0 bg-cover bg-no-repeat ${i === heroIndex ? "is-active" : ""}`}
            // The phone copy below 768px, the big copy above (index.css .hero-layer);
            // the position keeps the face the admin tapped in view.
            style={{
              "--hero-img": `url('${s.image_url}')`,
              "--hero-img-phone": `url('${s.phone_image_url ?? s.image_url}')`,
              backgroundPosition: `${s.focus_x}% ${s.focus_y}%`,
            } as React.CSSProperties}
          />
        ))}
        {/* Soft, slow-pulsing accent glow over the dark-left area — subtle life
            without busy particles. Behind the overlay so text stays crisp. */}
        <div
          aria-hidden="true"
          className="animate-hero-glow absolute -left-20 top-1/2 -translate-y-1/2 w-[42rem] h-[42rem] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(245,158,11,0.18) 0%, rgba(245,158,11,0) 65%)" }}
        />
        {/* Overlay — dark on the left for the headline, fading to clear on the
            right so the subject stays visible. */}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to right, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.6) 30%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 80%)" }}
        />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to top, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 50%)" }}
        />

        <div className="container relative z-10 py-16 md:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-sm font-medium text-white mb-5 backdrop-blur-sm">
              {/* Was a 🇬🇭 emoji, which Windows cannot render — it showed as
                  the letters "GH". The SVG renders everywhere. */}
              <GhanaFlag className="w-4 h-3 rounded-[2px] shrink-0" /> News · Tools · Online Safety
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1] mb-5 drop-shadow-lg">
              {/* Was "Tech made simple, built for Ghana", which promised
                  beginner explainers. The site is a daily news and utility
                  site: 574 news posts, 341 articles, 147 tools. Coverage is
                  pan-African with Ghana as the base (Ghana 181, Nigeria 93,
                  Kenya 47, South Africa 30) plus 97 Rundown world-tech
                  briefings — so "Ghana's tech news" undersold it.

                  Line one wraps naturally. At text-4xl it needs ~397px against
                  ~328px available on a 360px phone, so forcing it onto one
                  line would overflow; wrapping gives "Tech news for / Ghana /
                  and Africa" on mobile and two lines on desktop. */}
              <span className="block">Tech news for Ghana</span>
              {/* nowrap only here: ~209px of ~328px at 360px, so it holds. */}
              <span className="block text-amber-400 whitespace-nowrap">and Africa</span>
            </h1>
            <p className="text-lg text-white/80 max-w-xl mb-8">
              {/* Does not name the tools — the quick-tag chips directly below
                  already say Scam check, Tax calculator and ECG bill, so
                  listing them here repeats the same thing in one eyeful. */}
              Daily reporting from across the continent, a morning briefing on
              what's moving in world tech, and free tools that actually solve
              local problems.
            </p>
            {/* Buttons: a touch smaller on mobile so the lower hero isn't cloggy;
                full size from sm: up. */}
            <div className="flex flex-wrap gap-2.5 sm:gap-3">
              <Button size="lg" asChild className="order-1 sm:order-none rounded-xl h-10 px-4 text-sm sm:h-11 sm:px-6 sm:text-base">
                <Link to="/news" className="flex items-center gap-2">
                  <Globe className="w-4 h-4 sm:w-5 sm:h-5" /> Read the News
                </Link>
              </Button>
              {/* On mobile, Free Tools shows above Stay Safe Online (order-2 vs order-3);
                  desktop keeps the natural News / Safety / Tools order. */}
              <Button size="lg" variant="outline" asChild className="order-3 sm:order-none rounded-xl h-10 px-4 text-sm sm:h-11 sm:px-6 sm:text-base border-white/40 bg-white/5 text-white hover:bg-white/15 hover:text-white">
                <Link to="/security" className="flex items-center gap-2">
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5" /> Stay Safe Online
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="order-2 sm:order-none rounded-xl h-10 px-4 text-sm sm:h-11 sm:px-6 sm:text-base border-white/40 bg-white/5 text-white hover:bg-white/15 hover:text-white">
                <Link to="/tools" className="flex items-center gap-2">
                  <Zap className="w-4 h-4 sm:w-5 sm:h-5" /> Free Tools
                </Link>
              </Button>
            </div>

            {/* Real, live search — fills the lower-hero space and gives visitors
                an instant way into the site's actual content + flagship tools. */}
            <div className="mt-10 sm:mt-12">
              <HeroSearch />
            </div>
          </div>
        </div>
      </section>

      {/* Ticker in "scrolls away" (static) mode renders here, right under the
          hero, so visitors see it on arrival. In "pinned" mode it renders fixed
          at the end of the page instead. */}
      {isTickerStatic && renderTicker()}

      {/* Africa Tech News — the lead pillar (tightened top so it flows from the dark bar) */}
      <section className="relative pt-10 md:pt-14 pb-16 md:pb-20 bg-gradient-to-b from-slate-50 to-white dark:from-background dark:to-background">
        <div className="container">
          {/* Section Header — premium eyebrow + gradient headline */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-px w-8 bg-gradient-to-r from-blue-500 to-cyan-400" />
                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-blue-600 dark:text-blue-400">
                  Africa Tech · Updated daily
                </span>
              </div>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                Fresh from{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-cyan-500">
                  Ghana &amp; Africa
                </span>
              </h2>
            </div>
            <Button variant="ghost" size="sm" asChild className="self-start sm:self-auto text-blue-600 hover:text-blue-700 dark:text-blue-400">
              <Link to="/news" className="flex items-center gap-1 font-medium">
                View All News
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          </div>

          {/* Owner's pick, 11 Nov 2026 (redesign canvas): news on the left —
              1 big, 2 medium, 6 headlines in two even columns — and The Rundown
              beside it on the right. Phones stack: news first, then the Rundown. */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="lg:col-span-2 min-w-0">
          {loadingNews ? (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr] gap-4 md:gap-5">
                <div className="rounded-2xl animate-pulse bg-muted aspect-[16/10] sm:aspect-auto sm:min-h-[360px]" />
                <div className="grid grid-cols-1 gap-4 md:gap-5">
                  <div className="rounded-2xl animate-pulse bg-muted aspect-[16/9]" />
                  <div className="rounded-2xl animate-pulse bg-muted aspect-[16/9]" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-x-7 gap-y-3">
                {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-12 rounded-lg animate-pulse bg-muted" />)}
              </div>
            </div>
          ) : latestNews.length > 0 ? (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-[1.3fr_1fr] gap-4 md:gap-5">
                {latestNews.slice(0, 3).map((news, index) => {
                  const isLarge = index === 0;
                  return (
                    <Link
                      key={news.id}
                      to={`/news/${news.slug}`}
                      className={cn(
                        "group relative rounded-2xl overflow-hidden bg-muted",
                        isLarge ? "sm:row-span-2 aspect-[16/10] sm:aspect-auto sm:min-h-[360px]" : "aspect-[16/9]"
                      )}
                    >
                      {news.cover_image ? (
                        <img
                          src={news.cover_image}
                          alt={news.title}
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-slate-700 to-slate-900" />
                      )}

                      {/* Dark gradient overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                      {/* Category badge */}
                      <div className="absolute top-3 left-3 md:top-4 md:left-4">
                        <span className={cn(
                          "px-3 py-1 rounded-lg text-xs font-semibold text-white",
                          newsCategoryColors[newsLabel(news)] || "bg-blue-500"
                        )}>
                          {newsLabel(news)}
                        </span>
                      </div>

                      {/* Content at bottom */}
                      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
                        <h3 className={cn(
                          "font-bold text-white line-clamp-3 group-hover:text-blue-300 transition-colors duration-300",
                          isLarge ? "text-xl md:text-2xl mb-2" : "text-base mb-1"
                        )}>
                          {news.title}
                        </h3>
                        <div className="flex items-center gap-3 text-white/70 text-xs">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatTimeAgo(news.created_at)}
                          </span>
                          {isLarge && (
                            <>
                              <span>·</span>
                              <span>{news.read_time_minutes || 3} min read</span>
                            </>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
              {latestNews.length > 3 && (
                <div className="grid sm:grid-cols-2 gap-x-7 border-t-[3px] border-blue-600">
                  {latestNews.slice(3, 9).map((news) => (
                    <Link
                      key={news.id}
                      to={`/news/${news.slug}`}
                      className="group flex items-baseline gap-3 py-3.5 border-b border-border"
                    >
                      <span aria-hidden="true" className="w-2 h-2 rounded-[2px] bg-blue-600 shrink-0 -translate-y-0.5" />
                      <span className="flex-1 text-[15px] font-semibold leading-snug text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                        {news.title}
                      </span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{formatTimeAgo(news.created_at)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-30" />
              {newsError ? (
                <>
                  <p className="font-medium text-foreground">
                    Couldn't load the latest news
                  </p>
                  <p className="text-sm mt-1">
                    Check your connection and try again.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadingNews(true);
                      setNewsError(false);
                      fetchLatestNews();
                    }}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors"
                  >
                    Try again
                  </button>
                </>
              ) : (
                <p>No news yet. Check back soon!</p>
              )}
            </div>
          )}
          </div>

          {/* The Rundown — today's topics + the four days before.
              On computers the box is pinned to the news column's height
              (absolute fill), so both sides end level every day; the topics
              scroll inside it like a ticker (owner's choice, 12 Nov 2026).
              Phones stack normally and show everything. */}
          <div className="min-w-0 relative lg:min-h-[540px]">
            <div className="lg:absolute lg:inset-0">
            {internationalNews.length > 0 ? (
              <RundownLive editions={internationalNews} />
            ) : loadingIntlNews ? (
              <div className="h-full min-h-[480px] rounded-3xl animate-pulse bg-muted" />
            ) : null}
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Paid "Sponsored" card (src/data/sponsors.ts) — after the news, before Online Safety */}
      <SponsoredCard className="py-8" />




      {/* 5. Online Safety — Cyber Awareness (Creepy Tech now has its own section lower down) */}
      <CreepyTechHomeSection variant="safety" />

      {/* 6. Free Tools — Comic Strip layout */}
      <section className="comic-tools py-16 bg-gradient-to-b from-blue-50/50 to-purple-50/50 dark:from-blue-950/20 dark:to-purple-950/20">
        <div className="container">
          <div className="text-center mb-10">
            <span className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-sm font-medium text-primary mb-4">Free Utilities</span>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
              Free Tools That <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">Actually Help</span>
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              130+ free tools for everyday life and work — no signup, no catch.
            </p>
          </div>

          {/* Flagship local tools (our differentiation) */}
          <div className="mb-6 flex items-center gap-3">
            <GhanaFlag className="w-7 h-5 rounded shadow ring-1 ring-black/5 shrink-0" />
            <h3 className="text-lg font-bold text-foreground">Only on TechTrendi</h3>
            <span className="hidden sm:inline text-sm text-muted-foreground">— tools you won't find on any global site</span>
            <span className="flex-1 h-px bg-gradient-to-r from-border to-transparent" />
          </div>
          <div className="comic-cat-rail flex lg:grid lg:grid-cols-4 gap-4 md:gap-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pt-3 pb-2 lg:pt-0 lg:pb-0 -mx-4 px-4 lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {flagshipTools.map((tool, i) => {
              const Icon = tool.icon;
              const tilt = ["-rotate-1", "rotate-1", "rotate-1", "-rotate-1"][i % 4];
              return (
                <Link key={tool.href} to={tool.href} className={cn("comic-panel group snap-start shrink-0 w-[72%] sm:w-[46%] lg:w-auto", tilt)}>
                  <span className="comic-burst" aria-hidden="true">{tool.burst}</span>
                  <span className={cn("comic-icon bg-gradient-to-br", tool.gradient)}>
                    <Icon className="w-6 h-6 text-white" />
                  </span>
                  <h4 className="comic-title">{tool.title}</h4>
                  <p className="text-sm text-muted-foreground flex-1">{tool.description}</p>
                  <span className="comic-cta">
                    Open tool <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="text-center text-[11px] text-muted-foreground/60 mt-2 mb-12 lg:hidden">← swipe for more tools →</p>
          <div className="hidden lg:block mb-14" />

          {/* Browse by category — horizontal swipe-rail on mobile, grid on desktop */}
          <h3 className="text-lg font-bold text-foreground mb-6">Browse by category</h3>
          <div className="comic-cat-rail flex lg:grid lg:grid-cols-4 gap-4 md:gap-5 overflow-x-auto lg:overflow-visible snap-x snap-mandatory pt-3 pb-2 lg:pt-0 lg:pb-0 -mx-4 px-4 lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {toolCategories.map((cat, i) => {
              const Icon = cat.icon;
              const tilt = ["rotate-1", "-rotate-1", "-rotate-1", "rotate-1"][i % 4];
              return (
                <Link key={cat.id} to={`/tools/${cat.id}`} className={cn("comic-panel comic-panel--cat group snap-start shrink-0 w-[72%] sm:w-[46%] lg:w-auto", tilt)}>
                  <span className="comic-count" aria-hidden="true">{cat.count}</span>
                  <span className={cn("comic-icon bg-gradient-to-br", cat.gradient)}>
                    <Icon className="w-6 h-6 text-white" />
                  </span>
                  <h4 className="comic-title">{cat.title}</h4>
                  <p className="text-sm text-muted-foreground flex-1">{cat.description}</p>
                  <span className="comic-cta">
                    Explore <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="text-center text-[11px] text-muted-foreground/60 mt-2 lg:hidden">← swipe for more categories →</p>

          <div className="mt-12 text-center">
            <Link to="/tools" className="comic-allbtn group">
              <Zap className="w-5 h-5" />
              View All Tools
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Comic styles (scoped to .comic-tools). Uses dangerouslySetInnerHTML
            instead of a JSX text child: React HTML-escapes text children
            (e.g. the quotes in `content: ""` become `&quot;&quot;`) when
            server-rendering, but browsers parse <style> content as raw CSS
            and never un-escape it -- so the client's un-escaped re-render
            never matched the static HTML, causing a hydration mismatch
            (React errors #418/#423/#425) on every homepage load, site-wide.
            dangerouslySetInnerHTML sets the same raw string on both sides;
            this content is a static, hardcoded CSS literal, not user input. */}
        <style dangerouslySetInnerHTML={{ __html: `
          .comic-tools .comic-panel {
            position: relative;
            display: flex;
            flex-direction: column;
            padding: 1.25rem;
            border-radius: 0.85rem;
            background: hsl(var(--card));
            border: 3px solid hsl(var(--foreground));
            box-shadow: 5px 5px 0 hsl(var(--foreground));
            transition: transform .18s ease, box-shadow .18s ease;
            height: 100%;
          }
          .comic-tools .comic-panel:hover {
            transform: translate(-2px,-2px) rotate(0deg) !important;
            box-shadow: 8px 8px 0 hsl(var(--foreground));
          }
          /* faint halftone dots inside each panel */
          .comic-tools .comic-panel::after {
            content: "";
            position: absolute; inset: 0;
            border-radius: 0.6rem;
            background-image: radial-gradient(hsl(var(--foreground)/0.08) 1px, transparent 1px);
            background-size: 9px 9px;
            pointer-events: none;
            opacity: .5;
          }
          .comic-tools .comic-icon {
            position: relative; z-index: 1;
            width: 3rem; height: 3rem;
            border-radius: 0.7rem;
            border: 2.5px solid hsl(var(--foreground));
            display: flex; align-items: center; justify-content: center;
            margin-bottom: 0.75rem;
            transition: transform .2s ease;
          }
          .comic-tools .comic-panel:hover .comic-icon { transform: rotate(-6deg) scale(1.08); }
          .comic-tools .comic-title {
            position: relative; z-index: 1;
            font-weight: 800;
            color: hsl(var(--foreground));
            line-height: 1.15;
            margin-bottom: 0.35rem;
          }
          .comic-tools .comic-cta {
            position: relative; z-index: 1;
            margin-top: 0.85rem;
            display: inline-flex; align-items: center; gap: 0.3rem;
            font-size: 0.8rem; font-weight: 800;
            text-transform: uppercase; letter-spacing: 0.03em;
            color: hsl(var(--primary));
          }
          /* speech-burst badge (flagship) */
          .comic-tools .comic-burst {
            position: absolute; top: -0.85rem; right: -0.55rem; z-index: 2;
            background: #fde047; color: #000;
            font-weight: 900; font-size: 0.7rem;
            padding: 0.2rem 0.55rem;
            border: 2.5px solid #000;
            border-radius: 0.4rem;
            transform: rotate(8deg);
            box-shadow: 2px 2px 0 #000;
          }
          /* count badge (category) */
          .comic-tools .comic-count {
            position: absolute; top: -0.8rem; right: -0.6rem; z-index: 2;
            min-width: 2rem; height: 2rem; padding: 0 0.35rem;
            display: inline-flex; align-items: center; justify-content: center;
            background: hsl(var(--primary)); color: hsl(var(--primary-foreground));
            font-weight: 900; font-size: 0.8rem;
            border: 2.5px solid hsl(var(--foreground));
            border-radius: 9999px;
            box-shadow: 2px 2px 0 hsl(var(--foreground));
          }
          .comic-tools .comic-allbtn {
            display: inline-flex; align-items: center; gap: 0.5rem;
            padding: 0.8rem 1.75rem;
            font-weight: 900; text-transform: uppercase; letter-spacing: 0.04em;
            color: hsl(var(--primary-foreground));
            background: hsl(var(--primary));
            border: 3px solid hsl(var(--foreground));
            border-radius: 0.7rem;
            box-shadow: 5px 5px 0 hsl(var(--foreground));
            transition: transform .15s ease, box-shadow .15s ease;
          }
          .comic-tools .comic-allbtn:hover {
            transform: translate(-2px,-2px);
            box-shadow: 8px 8px 0 hsl(var(--foreground));
          }
          @media (prefers-reduced-motion: reduce) {
            .comic-tools .comic-panel,
            .comic-tools .comic-icon,
            .comic-tools .comic-allbtn { transition: none; }
          }
        ` }} />
      </section>

      {/* 6b. Creepy Tech — standalone curiosity section (moved out of Online Safety) */}
      <CreepyTechHomeSection variant="creepy" />

      {/* 6c. Ei Tech! moved off the homepage (owner, 12 Nov 2026): it is now the
          floating neon "Ei Tech!" button on every page — components/ei-tech/EiTechFloat.tsx */}

      {/* 7. Featured Articles Section - Magazine Layout */}
      <section className="py-16 bg-background">
        <div className="container">
          {/* Section Header — premium eyebrow + gradient */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="h-px w-8 bg-gradient-to-r from-primary to-purple-400" />
                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-primary">Fresh guides</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground mb-2">
                Latest <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-500">Guides</span>
              </h2>
              <p className="text-muted-foreground">The newest guides on local tech, online safety, and the tools worth your time.</p>
            </div>
            <Button variant="outline" asChild className="self-start sm:self-auto hidden md:inline-flex rounded-xl">
              <Link to="/blog" className="flex items-center gap-2">
                View All Articles
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          </div>

          {loadingGuides ? (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-muted rounded-2xl aspect-[4/5] animate-pulse" />
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-4 animate-pulse">
                    <div className="w-32 h-24 bg-muted rounded-xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-muted rounded w-3/4" />
                      <div className="h-4 bg-muted rounded w-full" />
                      <div className="h-3 bg-muted rounded w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : featuredGuides.length > 0 ? (() => {
            const pickIds = new Set(editorsPicks.map((p) => p.id));
            const deduped = featuredGuides.filter((g) => !pickIds.has(g.id));
            const guidesList = deduped.length >= 7 ? deduped : featuredGuides;
            const topCardsCount = editorsPicks.length > 0 ? 1 : 2;
            return (
            <div className="space-y-6">
              {/* Top Row: Editor's Pick carousel + 1 big "newest" card */}
              <div className="grid md:grid-cols-2 gap-6">
                {editorsPicks.length > 0 && <EditorsPickCarousel picks={editorsPicks} />}
                {guidesList.slice(0, topCardsCount).map((guide) => (
                  <Link
                    key={guide.id}
                    to={`/blog/${guide.slug}`}
                    className="group relative rounded-2xl overflow-hidden bg-muted aspect-[16/10]"
                  >
                    {guide.cover_image ? (
                      <img
                        src={guide.cover_image}
                        alt={guide.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                        <BookOpen className="w-16 h-16 text-muted-foreground/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-6">
                      <div className="flex items-center gap-2 mb-3">
                        <Badge className="bg-primary hover:bg-primary text-primary-foreground border-0 rounded-full px-3 py-1 text-xs">
                          {categoryLabels[guide.category] || guide.category}
                        </Badge>
                        <span className="flex items-center gap-1 text-white/70 text-xs">
                          <Clock className="w-3 h-3" />
                          {guide.read_time_minutes || 5} Minutes
                        </span>
                        {formatGuideDate(guide.updated_at || guide.created_at) && (
                          <span className="flex items-center gap-1 text-white/70 text-xs">
                            <Calendar className="w-3 h-3" />
                            {formatGuideDate(guide.updated_at || guide.created_at)}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg md:text-xl font-bold text-white group-hover:text-primary/90 transition-colors line-clamp-2">
                        {guide.title}
                      </h2>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Bottom Row: 6 Small Cards in 3x2 Grid — starts right after
                  whichever guides were used as the second big card above. */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {guidesList
                  .slice(topCardsCount, topCardsCount + 6).map((guide) => (
                  <Link
                    key={guide.id}
                    to={`/blog/${guide.slug}`}
                    className="group flex gap-4 p-3 rounded-xl bg-card border border-border hover:border-primary/20 hover:shadow-md transition-all"
                  >
                    <div className="w-24 h-20 rounded-xl overflow-hidden flex-shrink-0 bg-muted">
                      {guide.cover_image ? (
                        <img
                          src={guide.cover_image}
                          alt={guide.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                          <BookOpen className="w-5 h-5 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-foreground text-sm group-hover:text-primary transition-colors line-clamp-2 mb-1">
                        {guide.title}
                      </h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-xs px-2 py-0.5">
                          {categoryLabels[guide.category] || guide.category}
                        </Badge>
                        <span className="flex items-center gap-1 text-muted-foreground text-xs">
                          <Clock className="w-3 h-3" />
                          {guide.read_time_minutes || 5} min
                        </span>
                        {formatGuideDate(guide.updated_at || guide.created_at) && (
                          <span className="flex items-center gap-1 text-muted-foreground text-xs">
                            <Calendar className="w-3 h-3" />
                            {formatGuideDate(guide.updated_at || guide.created_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Phones: the header's "View All Articles" button is desktop-only, so the
                  same link sits under the cards, where a phone reader finishes the list (owner, 30 Oct 2026). */}
              <Button variant="outline" asChild className="md:hidden w-full rounded-xl h-12">
                <Link to="/blog" className="flex items-center justify-center gap-2 font-semibold">
                  View All Articles
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </div>
            );
          })() : (
            <div className="text-center py-12">
              <BookOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No featured articles yet</h3>
              <p className="text-muted-foreground mb-4 text-sm">
                Featured articles will appear here once you mark them as featured in the admin panel.
              </p>
              <Button variant="outline" size="sm" asChild>
                <Link to="/blog">Browse All Articles</Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* CTA Section - Premium Glass Panel with Living Background */}
      <section className="py-12 relative overflow-hidden">
        <div className="absolute inset-0 animated-gradient-bg" />
        <div className="absolute inset-0 bg-gradient-mesh opacity-20" />

        {/* Glowing breathing orbs */}
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full blur-[120px] animate-breathe opacity-50 bg-[radial-gradient(circle,rgba(255,255,255,0.3)_0%,transparent_70%)]" style={{ boxShadow: '0 0 100px 50px rgba(255, 255, 255, 0.15)' }} />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full blur-[120px] animate-breathe-slow opacity-45 bg-[radial-gradient(circle,rgba(255,255,255,0.25)_0%,transparent_70%)]" style={{ animationDelay: '-4s', boxShadow: '0 0 100px 50px rgba(255, 255, 255, 0.12)' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[180px] animate-breathe opacity-30 bg-[radial-gradient(circle,rgba(255,255,255,0.2)_0%,transparent_70%)]" />

        {/* Glowing floating particles */}
        <div className="absolute top-[20%] left-[20%] w-2 h-2 bg-white rounded-full animate-float opacity-60" style={{ boxShadow: '0 0 15px 8px rgba(255, 255, 255, 0.4)' }} />
        <div className="absolute top-[30%] right-[30%] w-3 h-3 bg-white rounded-full animate-float opacity-50" style={{ animationDelay: '-5s', boxShadow: '0 0 20px 10px rgba(255, 255, 255, 0.35)' }} />
        <div className="absolute bottom-[25%] left-[40%] w-2 h-2 bg-white rounded-full animate-float opacity-55" style={{ animationDelay: '-3s', boxShadow: '0 0 15px 8px rgba(255, 255, 255, 0.4)' }} />
        <div className="container relative">
          <div className="text-center mb-10">
            <div className="inline-flex p-4 rounded-3xl bg-white/10 backdrop-blur-sm mb-6 animate-float">
              <Gamepad2 className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl md:text-5xl font-bold text-white mb-4">
              Take a Break, Try Something <span className="text-gradient-accent">Fun</span>
            </h2>
            <p className="text-white/80 text-lg md:text-xl max-w-2xl mx-auto">
              Quick interactive tools that are actually entertaining
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {[
              { title: "Phishing Quiz", hook: "Can you spot the scam?", icon: "🎣", path: "/tools/phishing-quiz" },
              { title: "This Day in History", hook: "What happened today?", icon: "📅", path: "/tools/this-day-in-history" },
              { title: "Life Progress Bar", hook: "How far along are you?", icon: "⏳", path: "/tools/life-progress-bar" },
              { title: "Job Tracker", hook: "Track your applications", icon: "💼", path: "/tools/job-tracker" },
            ].map((tool) => (
              <Link
                key={tool.title}
                to={tool.path}
                className="group p-6 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/20 hover:border-white/40 transition-all duration-300 hover:scale-105 text-center"
              >
                <div className="text-4xl mb-3">{tool.icon}</div>
                <h3 className="font-bold text-white text-base md:text-lg mb-2">{tool.title}</h3>
                <p className="text-white/70 text-xs md:text-sm mb-4">{tool.hook}</p>
                <span className="inline-flex items-center gap-1 text-white text-sm font-medium group-hover:gap-2 transition-all">
                  Try It <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Ticker in "pinned to bottom" (fixed) mode renders here at the end of
          the page (it's position:fixed so DOM order doesn't matter). The static
          mode is rendered under the hero above instead. */}
      {!isTickerStatic && renderTicker()}
    </Layout>
  );
}
