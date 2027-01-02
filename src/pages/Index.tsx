// TechTrendi homepage (new design, owner's go 10 Dec 2026; built and checked on /home-preview first).
// Sections, top to bottom:
//   1. Hero: Digital Ghana 07 (DigitalGhanaHero.tsx) when VITE_DIGITAL_GHANA=1, else the earlier one: "What's
//      trending in tech", the tool search and the scam-alert radar. Both end with the gold strip of live facts.
//   2. Guides + The Rundown (World / Ghana & Africa).
//   Sponsored card (src/data/sponsors.ts), same place as before: after the stories, before Online Safety.
//   3. Online Safety.  4. Free tools (X15 light / X04 dark).  5. Jobs (connected map).
//   6. WhatsApp channel (Z01 / Z17).  7. Creepy Tech, the last section before the footer.
// The old homepage (news blocks, admin ticker, comic tools) is in git history: reverting the
// "Homepage: switch to the new design" commit brings it back in one step.
import { Suspense, useCallback, useEffect, useState } from "react";
import { Link, useLoaderData } from "react-router-dom";
import { ArrowRight, ChevronRight, ShieldAlert } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { SponsoredCard } from "@/components/sponsored/SponsoredCard";
import { HeroToolSearch } from "@/components/home/HeroToolSearch";
import { CreepyTechHomeSection } from "@/components/home/CreepyTechCarousel";
import { ToolsSlot } from "@/components/home/tools-machine/ToolsSlot";
import { JobsStrip } from "@/components/home/JobsStrip";
import { GuidesSection } from "@/components/home/GuidesSection";
import { ReadingRoomSlot } from "@/components/home/reading-room/ReadingRoomSlot";
import { useReadingRoom } from "@/components/home/reading-room/useReadingRoom";
import { READING_ROOM_ON } from "@/config/readingRoom";
import { latestEdition } from "@/lib/readingRoom";
import type { RundownEdition } from "@/components/home/RundownLive";
import { WhatsAppSection } from "@/components/home/WhatsAppSection";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { quietLazy } from "@/lib/quietLazy";
import { cleanHeroSlides, FALLBACK_HERO_SLIDES, HERO_SELECT, sameHeroSlides, type HeroSlide } from "@/lib/heroSlides";
import bakedHeroSlides from "@/data/heroSlides.json";
import exchangeRates from "@/data/exchangeRates.json";
import staticFeaturedGuides from "@/data/featured-guides.json";
import { arrangeHomeGuides } from "@/lib/homeGuides";
import { allTools } from "@/data/tools";
import type { HomeData } from "@/ssg/news-data";
import type { TapeFacts } from "@/components/home/HeroTapeFacts";
import HeroTape from "@/components/home/HeroTape";
import { lessMotion } from "@/lib/motionPolicy";
import { DigitalGhanaHero } from "@/components/home/DigitalGhanaHero";
import { DIGITAL_GHANA_ON } from "@/config/digitalGhana";

// The gold strip's data-price and tech-event facts need large code (the data prices toolkit and the
// events list), so they load just after the page opens; see HeroTapeFacts.tsx.
// quietLazy: if that code cannot be fetched, the strip keeps its other facts and the page stays up.
const HeroTapeFacts = quietLazy(() => import("@/components/home/HeroTapeFacts"));

interface ScamAlertPreview {
  slug: string;
  title: string;
}

interface FeaturedGuide {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  cover_image: string | null;
  read_time_minutes: number | null;
  updated_at?: string | null;
  created_at?: string | null;
  tags?: string[] | null;
  /** Place in the Guides section: 1-3 pictures, 4-9 headlines (src/lib/homeGuides.js). */
  spot?: number;
}

// Homepage only (owner's choice, 5 Dec 2026): scams that use a politician's name stay on the
// radar, but the short label leaves the name out, so the hero never looks like it is taking sides.
// Tapping still opens the full alert with the real name.
const NEUTRAL_ALERT_LABELS: Record<string, string> = {
  "fake-bawumia-birthday-gh-850-cash-transfer": "Fake politician “birthday” GH₵850 cash transfer",
  "fake-mahama-birthday-free-data-airtime-offer": "Fake politician “birthday” free data & airtime offer",
};
// Safety net for future alerts without a hand-written label above.
const POLITICIAN_NAMES =
  /\b(Akufo[- ]Addo|Nana Addo|Bawumia|Mahama|Opoku[- ]Agyemang|Kennedy Agyapong|Agyapong|Kyerematen|Asiedu Nketia|Sammy Gyamfi)\b/gi;

// Phones only (owner, 26 Dec 2026): short names that fit the radar's 2-line boxes without "…". The
// full title stays on the alert's own page. An alert not listed here shows its normal title.
const PHONE_ALERT_LABELS: Record<string, string> = {
  "fake-opay-n15000-christmas-bonus": "Fake OPay ₦15,000 Christmas bonus",
  "fake-kfc-ghana-momo-checkout-jotform": "Fake KFC Ghana Christmas MoMo pages",
  "fake-mahama-christmas-gh500-cash-reward": "Fake politician GH₵500 Christmas cash",
  "fake-december-show-tickets-and-short-let-deposits": "Fake December tickets and short-let deposits",
  "fake-usa-dv-2027-visa-lottery-link": "Fake “USA DV 2027” visa lottery link",
  "fake-avast-junk-files-pop-up": "Fake “Avast” junk files pop-up",
  "fake-datamart-ghana-cheap-data-site": "Fake “DataMart Ghana” cheap data site",
};

function homeAlert(a: ScamAlertPreview): ScamAlertPreview {
  const label = NEUTRAL_ALERT_LABELS[a.slug] ?? a.title.replace(POLITICIAN_NAMES, "politician");
  return { slug: a.slug, title: label };
}

// Same list as far as the visitor can see: same links, same titles, same dates. A title corrected
// after the build (same slug) must still reach the page (Codex, PR #95).
type Shown = { slug: string; title: string; created_at?: string };
const sameShown = (a: Shown[], b: Shown[]) =>
  a.length === b.length &&
  a.every((x, i) => x.slug === b[i].slug && x.title === b[i].title && x.created_at === b[i].created_at);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-11-28" → "28 Nov". */
function shortDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m && +m[2] >= 1 && +m[2] <= 12 ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : "";
}

// Hero background pictures (rotate with a crossfade). Managed in /admin/hero-images
// (owner, 31 Oct 2026); the build bakes the list in, the page re-reads it on load.
const BAKED_HERO_SLIDES = (() => {
  const s = cleanHeroSlides(bakedHeroSlides);
  return s.length ? s : FALLBACK_HERO_SLIDES;
})();

const FALLBACK_CARD_IMAGE =
  "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&h=675&fit=crop";

function resolveCoverImage(url: string | null | undefined): string {
  if (!url) return FALLBACK_CARD_IMAGE;
  // Uploaded pictures live on the server, not in the local repo, so local runs borrow them from the live site.
  if (import.meta.env.DEV && url.startsWith("/images/")) return `https://techtrendi.com${url}`;
  return url;
}

// Phones: the two floating buttons, the round AI chat button (bottom-right) and LOL.exe (bottom-left),
// step aside while, at rest, they would sit on a link or button, and come back once the reader scrolls
// that control away (audit, 10 Dec 2026: they covered scam alerts, guide rows and tool cards). Same idea
// as the data prices pages (COVERING_CLASS in data-bundles/shared.tsx), on this page only: the style is
// added while the homepage is open and removed when it closes.
// The AI chat button's own name (AIChatInterface.tsx); the same as ASSISTANT_SELECTOR in
// data-bundles/shared.tsx, written out so the homepage does not load that large file.
const ASSISTANT_SELECTOR = 'button[aria-label="Open AI Chat"]';
const TAPPABLE = "a[href],button,input,select,textarea,summary,label,[role=button],[role=tab]";
const LOL_FLOAT = ".eit-float"; // EiTechFloat.tsx
type Box = { left: number; top: number; right: number; bottom: number };
const FLOATS: { cls: string; own: string; css: string; away?: () => boolean; rest: () => Box | null }[] = [
  {
    cls: "home-chat-covering",
    own: ASSISTANT_SELECTOR,
    css: `${ASSISTANT_SELECTOR}:not(:focus-visible):not([aria-expanded="true"]) { opacity: 0 !important; transform: translateY(24px) scale(0.9) !important; pointer-events: none !important; }`,
    // AIChatInterface: a 56px circle, 24px from the right and from the bottom (above the cookie bar).
    // Its resting place, so the check also works while it is hidden, and before it has loaded: on a slow
    // page it used to arrive after the check and sit on a scam alert (owner, 26 Dec 2026).
    rest: () => {
      const root = document.documentElement;
      const lift = parseFloat(getComputedStyle(root).getPropertyValue("--cookie-bar-h")) || 0;
      const right = root.clientWidth - 24;
      const bottom = window.innerHeight - 24 - lift;
      return { left: right - 56, top: bottom - 56, right, bottom };
    },
  },
  {
    cls: "home-lol-covering",
    own: LOL_FLOAT,
    css: `${LOL_FLOAT}:not(:focus-within) { opacity: 0 !important; pointer-events: none !important; }`,
    // Owner, 25 Dec 2026: not on the first screen at all; it arrives once the hero is mostly scrolled away.
    away: () => {
      const hero = document.getElementById("home-hero");
      return !!hero && hero.getBoundingClientRect().bottom > window.innerHeight / 2 &&
        !document.querySelector(`${LOL_FLOAT} [aria-label="LOL.exe newest meme"]`);
    },
    rest: () => {
      const wrap = document.querySelector<HTMLElement>(LOL_FLOAT);
      const btn = wrap?.querySelector<HTMLElement>(".eit-neon");
      // The meme card is open: leave it alone.
      if (!wrap || !btn || wrap.querySelector('[aria-label="LOL.exe newest meme"]')) return null;
      const r = btn.getBoundingClientRect();
      const slid = wrap.dataset.scrollHidden ? 64 : 0; // translate-y-16 while it slides away on scroll
      return { left: r.left, top: r.top - slid, right: r.right, bottom: r.bottom - slid };
    },
  },
];
function useFloatsOutOfTheWay() {
  useEffect(() => {
    const root = document.documentElement;
    const style = document.createElement("style");
    style.textContent = FLOATS.map((f) => `@media (max-width: 767px) { html.${f.cls} ${f.css} }`).join(" ");
    document.head.appendChild(style);
    const check = () => {
      for (const f of FLOATS) {
        const phone = root.clientWidth < 768;
        const b = phone ? f.rest() : null;
        const pts: [number, number][] = b
          ? [[(b.left + b.right) / 2, (b.top + b.bottom) / 2], [b.left + 6, b.top + 6], [b.right - 6, b.top + 6], [b.left + 6, b.bottom - 6], [b.right - 6, b.bottom - 6]]
          : [];
        const covering = pts.some(([x, y]) => {
          let under = document.elementsFromPoint(x, y).find((e) => !e.closest(f.own));
          // The Digital Ghana hero keeps its buttons inside its own box: look in there too.
          if (under?.shadowRoot) under = under.shadowRoot.elementFromPoint(x, y) ?? under;
          return !!under?.closest(TAPPABLE);
        });
        root.classList.toggle(f.cls, covering || (phone && !!f.away?.()));
      }
    };
    let t: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(t);
      t = setTimeout(check, 150);
    };
    // Checked again a little later: lists that load after the page opens can move things under the buttons.
    const first = [setTimeout(check, 100), setTimeout(check, 800), setTimeout(check, 3000)];
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    // Closing the cookie notice drops the chat button to the bottom (--cookie-bar-h on <html>): check again.
    const cookieBar = new MutationObserver(soon);
    cookieBar.observe(root, { attributes: true, attributeFilter: ["style"] });
    return () => {
      cookieBar.disconnect();
      style.remove();
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      clearTimeout(t);
      first.forEach(clearTimeout);
      for (const f of FLOATS) root.classList.remove(f.cls);
    };
  }, []);
}

// Scam radar (design 25): rings + slow sweep + up to 4 live alerts, each a link.
function ScamRadar({ alerts, className }: { alerts: ScamAlertPreview[]; className?: string }) {
  // Spread round the whole circle like design 25: upper-left, right of centre, lower-left,
  // bottom-middle. Numbers are % of the radar box. Every dot sits inside the outer ring
  // (the first one used to be at left 2%, just outside it; owner, 12 Dec 2026).
  const spots = [
    { left: 14, top: 24 },
    { left: 44, top: 43 },
    { left: 7, top: 65 },
    { left: 33, top: 86 },
  ];
  return (
    <div className={cn("relative mx-auto aspect-square w-full", className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full"
        style={{ background: "repeating-radial-gradient(circle closest-side, transparent 0 24.4%, rgba(248,113,113,0.3) 24.4% 25%)" }}
      />
      <div
        aria-hidden="true"
        className="hp-sweep absolute inset-0 rounded-full"
        style={{ background: "conic-gradient(from 0deg, rgba(248,113,113,0.42), rgba(248,113,113,0) 70deg)" }}
      />
      {alerts.slice(0, 4).map((a, i) => {
        const spot = spots[i];
        return (
          <Link
            key={a.slug}
            to={`/scam-alerts/${a.slug}`}
            title={a.title}
            className="absolute flex items-center gap-2 -translate-y-1/2"
            style={{ left: `${spot.left}%`, top: `${spot.top}%`, maxWidth: `calc(${100 - spot.left}% + 24px)` }}
          >
            <span className="hp-ping w-3 h-3 rounded-full bg-rose-400 flex-none" style={{ animationDelay: `${-i * 0.5}s` }} />
            <span className="min-w-0 max-w-[14rem] md:max-w-[16rem] rounded-lg border border-white/15 bg-slate-900/60 px-2.5 py-1.5 text-xs md:text-sm font-semibold leading-snug text-white hover:bg-slate-800/80">
              {/* Up to 3 short lines so long alerts aren't cut. */}
              <span className="line-clamp-3">{a.title}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

// Phones only (owner's pick "R01", 12 Dec 2026): the same radar, centred and 260px wide, with the
// 3 newest alerts. Each dot sits well inside the rings and its box opens away from the edge
// (right, left, right). Spots are px from the radar's centre, so the dots stay inside on any phone width.
const PHONE_SPOTS = [
  { dx: -82, dy: -76, side: "right" },
  { dx: 95, dy: 0, side: "left" },
  { dx: -75, dy: 82, side: "right" },
] as const;

function PhoneScamRadar({ alerts, className }: { alerts: ScamAlertPreview[]; className?: string }) {
  return (
    // The 260px circle shows whole (owner, 25 Dec 2026): it reaches 8px past this 244px box at the top
    // and bottom, into empty space, so only the sides are clipped.
    <div className={cn("relative h-[244px] -mx-6 overflow-x-clip", className)}>
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 w-[260px] h-[260px] -ml-[130px] -mt-[130px] rounded-full"
        style={{ background: "repeating-radial-gradient(circle closest-side, transparent 0 24.2%, rgba(248,113,113,0.3) 24.2% 25%)" }}
      />
      <div
        aria-hidden="true"
        className="hp-sweep absolute left-1/2 top-1/2 w-[260px] h-[260px] -ml-[130px] -mt-[130px] rounded-full"
        // Half as strong as the computer radar's sweep, so the alerts stay easy to read (owner, 26 Dec 2026).
        style={{ background: "conic-gradient(from 0deg, rgba(248,113,113,0.21), rgba(248,113,113,0) 70deg)" }}
      />
      {alerts.slice(0, 3).map((a, i) => {
        const spot = PHONE_SPOTS[i];
        // The dot's centre is at (50% + dx, 50% + dy); the dot is 12px, so its edge is 6px from the centre.
        const pos: React.CSSProperties =
          spot.side === "right"
            ? { left: `calc(50% + ${spot.dx - 6}px)` }
            : { right: `calc(50% - ${spot.dx + 6}px)`, flexDirection: "row-reverse" };
        return (
          <Link
            key={a.slug}
            to={`/scam-alerts/${a.slug}`}
            title={a.title}
            className="absolute flex items-center gap-2 -translate-y-1/2"
            style={{ ...pos, top: `calc(50% + ${spot.dy}px)` }}
          >
            <span className="hp-ping w-3 h-3 rounded-full bg-rose-400 flex-none" style={{ animationDelay: `${-i * 0.5}s` }} />
            {/* Two lines at most, and an arrow to show it opens (owner, 25 Dec 2026). The width keeps the
                lowest box 8px off the screen's edge on the narrowest phones. */}
            <span className="flex items-center gap-1.5 w-[min(224px,calc(50vw+53px))] rounded-lg border border-white/15 bg-slate-900/70 pl-2.5 pr-1.5 py-1.5 text-[12.5px] font-bold leading-snug text-white">
              <span className="line-clamp-2 flex-1 min-w-0">{PHONE_ALERT_LABELS[a.slug] ?? a.title}</span>
              <ChevronRight className="w-4 h-4 flex-none text-amber-300" aria-hidden="true" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export default function Index() {
  // Baked into the page at build time (homeLoader in src/ssg/news-data.ts), so the newest scam
  // alerts and Rundown editions are in the first HTML; the browser then re-reads them and only
  // swaps when something changed (no flicker from placeholder alerts).
  const baked = (useLoaderData() as HomeData | null) ?? null;
  const [radarAlerts, setRadarAlerts] = useState<ScamAlertPreview[]>(() => (baked?.alerts ?? []).map(homeAlert));
  const [rundownEditions, setRundownEditions] = useState<RundownEdition[]>(() => baked?.world ?? []);
  const [africaEditions, setAfricaEditions] = useState<RundownEdition[]>(() => baked?.africa ?? []);
  const [loadingRundown, setLoadingRundown] = useState(() => !baked?.world?.length && !baked?.africa?.length);
  const [featuredGuides, setFeaturedGuides] = useState<FeaturedGuide[]>(() => staticFeaturedGuides as FeaturedGuide[]);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(BAKED_HERO_SLIDES);
  const [heroIndex, setHeroIndex] = useState(0);
  // The Reading Room (magazine + radio) reads its own guides and Rundowns; off, the queries below do.
  const reading = useReadingRoom(baked?.room ?? null, READING_ROOM_ON);
  const newestEdition = READING_ROOM_ON ? (reading.room ? latestEdition(reading.room)?.edition : undefined) : rundownEditions[0];
  useFloatsOutOfTheWay();

  // Rotate the hero pictures every 7s (crossfade via .hero-layer in index.css). With reduced
  // motion, stay on the first picture.
  useEffect(() => {
    if (DIGITAL_GHANA_ON || heroSlides.length < 2) return;
    if (lessMotion()) return;
    const id = setInterval(() => setHeroIndex((i) => (i + 1) % heroSlides.length), 7000);
    return () => clearInterval(id);
  }, [heroSlides.length]);

  // ---- Gold strip facts (owner's go, 5 Dec 2026) ----
  // Data deal, price-check schedule and next tech event arrive from HeroTapeFacts after the page opens.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [facts, setFacts] = useState<TapeFacts>({ deal: null, schedule: null, event: null });
  const onFacts = useCallback((f: TapeFacts) => setFacts(f), []);

  // Dollar rate: fetched when the site is built (daily), so it carries its date.
  const usdToGhs = exchangeRates.rates?.GHS ? exchangeRates.rates.GHS.toFixed(2) : null;
  const rateDay = exchangeRates.updated ? shortDay(exchangeRates.updated) : "";

  const tapeItems = [
    { to: "/data-bundles/ghana", text: facts.deal ?? "Compare MTN · Telecel · AT data" },
    ...(usdToGhs ? [{ to: "/tools/currency-converter", text: `1 USD = GH₵${usdToGhs}${rateDay ? ` (${rateDay})` : ""}` }] : []),
    ...(facts.event ? [facts.event] : []),
    { to: "/tools", text: `${allTools.length} free tools · no sign-up` },
    ...(facts.schedule ? [{ to: "/data-bundles/ghana", text: facts.schedule }] : []),
  ];

  useEffect(() => {
    // Newest hero list from admin; only swaps if it differs from the baked one.
    if (!DIGITAL_GHANA_ON) supabase
      .from("hero_slides")
      .select(HERO_SELECT)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .then(
        ({ data }) => {
          const fresh = cleanHeroSlides(data);
          if (!fresh.length || sameHeroSlides(fresh, BAKED_HERO_SLIDES)) return;
          setHeroIndex(0);
          setHeroSlides(fresh);
        },
        () => {} // the baked pictures stay
      );

    // The Rundown box beside the guides: today's edition + the four before.
    if (!READING_ROOM_ON) supabase
      .from("news")
      .select("id,title,slug,created_at")
      .eq("is_published", true)
      .like("slug", "the-rundown-%")
      .order("created_at", { ascending: false })
      .limit(5)
      .then(
        ({ data, error }) => {
          // A successful answer is the truth, even an empty one (an edition taken down after the
          // build must go); only a failed request keeps the baked list (Codex, PR #95).
          if (!error && data) setRundownEditions((old) => (sameShown(old, data) ? old : (data as RundownEdition[])));
          setLoadingRundown(false);
        },
        () => setLoadingRundown(false)
      );

    // "The Rundown: Ghana & Africa" (6pm) editions for the box's second tab (owner's pick 9 Dec 2026).
    if (!READING_ROOM_ON) supabase
      .from("news")
      .select("id,title,slug,created_at")
      .eq("is_published", true)
      .like("slug", "africa-rundown-%")
      .order("created_at", { ascending: false })
      .limit(5)
      .then(
        ({ data, error }) => {
          if (!error && data) setAfricaEditions((old) => (sameShown(old, data) ? old : (data as RundownEdition[])));
        },
        () => {}
      );

    // The Guides section (the build copy shows first): this week's 3 starred guides as pictures, then
    // the 2 newest and 4 well-read ones as headlines (owner, 25 Dec 2026; rules in homeGuides.js).
    // The list stays newest-first, so featuredGuides[0] is still the newest guide (the WhatsApp phone
    // picture uses it).
    const GUIDE_COLS = "id,title,slug,excerpt,category,cover_image,read_time_minutes,updated_at,created_at,tags";
    if (!READING_ROOM_ON) Promise.all([
      supabase.from("articles").select(GUIDE_COLS).eq("is_published", true).order("created_at", { ascending: false }).limit(12),
      supabase.from("articles").select(GUIDE_COLS).eq("is_published", true).eq("is_featured", true).order("created_at", { ascending: false }).limit(60),
      supabase.from("articles").select(GUIDE_COLS).eq("is_published", true).order("views", { ascending: false, nullsFirst: false }).limit(24),
    ]).then(
      ([newest, starred, popular]) => {
        const list = (newest.data ?? []) as FeaturedGuide[];
        if (list.length === 0) return;
        // If the stars or the well-read list can't be read, keep the build's picks (at most a day old).
        if (starred.error || popular.error) return;
        setFeaturedGuides(arrangeHomeGuides({
          newest: list,
          stars: (starred.data ?? []) as FeaturedGuide[],
          popular: (popular.data ?? []) as FeaturedGuide[],
          now: Date.now(),
        }));
      },
      () => {}
    );

    // Newest scam alerts (the same filter as /security: published and still active).
    if (!DIGITAL_GHANA_ON) supabase
      .from("security_scam_alerts")
      .select("slug,title")
      .eq("is_published", true)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(4)
      .then(
        ({ data, error }) => {
          // An alert switched off or unpublished after the build must leave the radar, so an empty
          // successful answer clears it; only a failed request keeps the baked alerts (Codex, PR #95).
          if (error || !data) return;
          const fresh = (data as ScamAlertPreview[]).map(homeAlert);
          setRadarAlerts((old) => (sameShown(old, fresh) ? old : fresh));
        },
        () => {}
      );
  }, []);

  return (
    <Layout>
      <SEOHead
        title="Ghana's Tech News, Tools & Digital Insights"
        description="Daily tech news from Ghana and Africa, 130+ free tools including a Ghana tax calculator and scam checker, and practical guides on online safety and AI."
        canonical="/"
        imageAlt="The TechTrendi logo over a laptop and the Accra skyline at dusk"
        keywords={["Ghana tech news", "Africa technology", "Ghana technology blog", "Ghana tax calculator", "Ghana cybersecurity", "online safety Ghana", "Ghana digital tools"]}
      />
      {/* WebSite + Organization Schema (the same as the old homepage, without the SearchAction: Google retired
          the sitelinks search box in Nov 2024). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": "https://techtrendi.com/#website",
            "url": "https://techtrendi.com",
            "name": "TechTrendi",
            "description": "Tech News, Expert Guides & Free Tools for Africa",
            "publisher": { "@id": "https://techtrendi.com/#organization" }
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

      {/* 1. HERO over the admin's hero pictures. The site header floats over it (Header.tsx, homepage
          over-hero look), so the hero starts under the header's height. */}
      {/* No overflow-hidden on the section: the tool search's results list may hang below the hero on short
          laptop screens (it showed cut off at 1280x720). The pictures clip themselves in their own box. */}
      {/* Phones (owner, 12 Dec 2026): the hero fills the first screen and the gold strip sits on its bottom
          edge (max-md:min-h-[100svh] + the strip last in this flex column). On a very short phone the
          content is taller than the screen and the strip simply follows it, never covering it. */}
      {DIGITAL_GHANA_ON ? (
      <section id="home-hero" className="relative text-white pt-16 md:pt-20" style={{ background: "linear-gradient(90deg, #000919, #172945)" }}>
        <DigitalGhanaHero />
        {mounted && (
          <Suspense fallback={null}>
            <HeroTapeFacts onChange={onFacts} />
          </Suspense>
        )}
        {/* The same gold strip as below, once; it also waits while the visitor has paused the hero. */}
        <div className="relative z-10">
          <HeroTape items={tapeItems} />
        </div>
      </section>
      ) : (
      <section id="home-hero" className="relative bg-slate-950 text-white border-b border-white/10 flex flex-col pt-16 md:pt-20 max-md:min-h-[100svh] lg:min-h-[min(100svh,780px)]">
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden opacity-55">
          {heroSlides.map((s, i) => (
            <div
              key={`${s.image_url}-${i}`}
              className={cn("hero-layer absolute inset-0 bg-cover bg-no-repeat", i === heroIndex && "is-active")}
              // The phone copy below 768px, the big copy above (index.css .hero-layer);
              // the position keeps the face the admin tapped in view.
              style={{
                "--hero-img": `url('${resolveCoverImage(s.image_url)}')`,
                "--hero-img-phone": `url('${resolveCoverImage(s.phone_image_url ?? s.image_url)}')`,
                backgroundPosition: `${s.focus_x}% ${s.focus_y}%`,
              } as React.CSSProperties}
            />
          ))}
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(105deg, rgba(2,6,23,0.95) 0%, rgba(2,6,23,0.84) 48%, rgba(2,6,23,0.52) 100%)" }}
        />

        <div className="container relative z-20 flex-1 flex items-start md:items-center pt-4 pb-2 md:py-8 lg:py-10">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-7">
              <h1 className="text-[2.5rem] sm:text-6xl xl:text-[5rem] font-black tracking-[-0.03em] leading-[0.98] sm:leading-[0.95] mb-3 md:mb-4">
                What&apos;s trending <span className="block text-amber-400">in tech.</span>
              </h1>
              {/* Phones get one short line (owner's words, 25 Dec 2026), sized to stay on ONE line from 360px up;
                  bigger screens keep the long line. */}
              <p className="text-sm md:text-base text-white/80 max-w-xl mb-3 md:mb-5 leading-relaxed">
                <span className="md:hidden text-[13px] min-[390px]:text-sm">Guides, tools, online safety, daily news and jobs.</span>
                <span className="hidden md:inline">
                  Live Ghana data deals, instant scam checks, GRA tax &amp; ECG estimators, tech, AI &amp; fintech guides, and
                  remote jobs.
                </span>
              </p>
              <HeroToolSearch />
            </div>

            {/* Live scam radar (owner's choice 4 Dec 2026) */}
            <div className="lg:col-span-5">
              <div className="flex items-center justify-between gap-3 mb-2 px-1">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-400" aria-hidden="true" /> Latest scam alerts
                </span>
                {/* py-3/-my-3: a 44px tap area on phones without moving anything (audit, 10 Dec 2026). */}
                <Link
                  to="/scam-alerts"
                  className="py-3 -my-3 text-xs font-semibold text-white/80 hover:text-amber-300 inline-flex items-center gap-1"
                >
                  See all alerts <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
              <PhoneScamRadar alerts={radarAlerts} className="md:hidden" />
              <ScamRadar alerts={radarAlerts} className="hidden md:block max-w-[400px] xl:max-w-[440px]" />
            </div>
          </div>
        </div>

        {mounted && (
          <Suspense fallback={null}>
            <HeroTapeFacts onChange={onFacts} />
          </Suspense>
        )}
        {/* Gold strip at the foot of the hero: slides slowly by itself, can be pushed by finger or mouse,
            then slides on again 3 s later; every item is a normal link (HeroTape.tsx, CSS .hp-tape). */}
        <div className="relative z-10 mt-2 md:mt-4">
          <HeroTape items={tapeItems} />
        </div>
      </section>
      )}

      {/* 2. GUIDES + THE RUNDOWN (owner's decision 6 Dec 2026: reads as a tech site, not a finance site). */}
      {READING_ROOM_ON ? (
        <div className="hp-edge hp-edge-gold">
        <ReadingRoomSlot room={reading.room} onHold={reading.hold} cover={resolveCoverImage} fallbackImage={FALLBACK_CARD_IMAGE}>
          <GuidesSection
            guides={featuredGuides}
            editions={reading.room?.world ?? rundownEditions}
            africaEditions={reading.room?.africa ?? africaEditions}
            loadingRundown={READING_ROOM_ON ? !reading.room && !reading.failed : loadingRundown}
            cover={resolveCoverImage}
            fallbackImage={FALLBACK_CARD_IMAGE}
          />
        </ReadingRoomSlot>
        </div>
      ) : (
        <GuidesSection
          guides={featuredGuides}
          editions={rundownEditions}
          africaEditions={africaEditions}
          loadingRundown={loadingRundown}
          cover={resolveCoverImage}
          fallbackImage={FALLBACK_CARD_IMAGE}
        />
      )}

      {/* Paid "Sponsored" card (src/data/sponsors.ts): after the stories, before Online Safety, as before. */}
      <SponsoredCard className="py-8" />

      {/* Sections 3–7 sit below the first screens: each is drawn only when the reader scrolls near it
          (.home-lazy in index.css), so the page is ready sooner on phones. */}
      {/* 3. ONLINE SAFETY */}
      <div className="home-lazy hp-edge hp-edge-recess">
        <CreepyTechHomeSection variant="safety" />
      </div>

      {/* 4. FREE TOOLS: tool chest / vending machine when VITE_TOOLS_MACHINE=1, else X15 dial / X04 mixer */}
      <div className="home-lazy hp-edge hp-edge-champagne">
        <ToolsSlot />
      </div>

      {/* 5. JOBS: connected map (owner's pick 26 Dec 2026) */}
      <div className="home-lazy hp-edge hp-edge-blend">
        <JobsStrip />
      </div>

      {/* 6. WHATSAPP: the Pocket Printer (owner's pick 27 Dec 2026), with a link to the latest Rundown. */}
      <div className="home-lazy hp-edge hp-edge-warm">
        <WhatsAppSection latest={newestEdition ? { title: newestEdition.title, slug: newestEdition.slug } : undefined} />
      </div>

      {/* 7. CREEPY TECH, the last section before the footer (owner's decision 10 Dec 2026). */}
      <div className="home-lazy hp-edge hp-edge-raised">
        <CreepyTechHomeSection variant="creepy" />
      </div>
    </Layout>
  );
}
