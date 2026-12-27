import { AlertTriangle, BookOpen, Check, MessageCircle, Newspaper, type LucideIcon } from "lucide-react";
import { WHATSAPP_CHANNEL_URL } from "@/components/article/WhatsAppChannelCTA";
import { cn } from "@/lib/utils";

/**
 * Homepage section 6 (Creepy Tech follows it, then the footer): follow TechTrendi on WhatsApp.
 * Light mode = design Z01 "Phone in the hand"; dark mode = Z17 "WhatsApp dark" (owner's pick 10 Dec 2026).
 *
 * Honesty rules for this section (do not loosen):
 *  - Describe the channel only in its own words (WHAT below).
 *  - The three promises are things WhatsApp channels guarantee: followers' numbers are hidden,
 *    a channel is one-way (not a group), and anyone can leave at any time.
 *  - No "daily"/"weekly"/"every Friday" promises: the channel is posted by hand.
 *  - No follower count. No email box (the newsletter has never sent anything).
 * The phone shows TechTrendi's latest real items (passed in by the page); the fallbacks are real 9 Dec items.
 */

const WHAT = "Breaking tech news, expert guides and free tools.";
const PROMISES = ["Your phone number stays hidden", "Not a group: nobody can message you", "Leave any time, in one tap"];

type Kind = "rundown" | "guide" | "alert";
export interface ChannelPost {
  kind: Kind;
  title: string;
  date?: string | null;
}

const KINDS: Record<Kind, { label: string; colour: string; ink: string; icon: LucideIcon }> = {
  // ink: the label colour on the white (light mode) bubble, deep enough to read (WCAG AA, 10 Dec 2026).
  rundown: { label: "The Rundown", colour: "#ea580c", ink: "#c2410c", icon: Newspaper },
  guide: { label: "Guide", colour: "#16a34a", ink: "#15803d", icon: BookOpen },
  alert: { label: "Scam alert", colour: "#dc2626", ink: "#dc2626", icon: AlertTriangle },
};

const FALLBACK: Record<Kind, ChannelPost> = {
  rundown: { kind: "rundown", title: "The Rundown: Ghana & Africa · 9 Dec: Networks, AI & Cyber", date: "2026-12-09T18:00:00Z" },
  guide: { kind: "guide", title: "Solar for Your Home in Ghana: How to Size a System Before You Buy", date: "2026-12-09T09:00:00Z" },
  alert: { kind: "alert", title: "Fake “DataMart Ghana” cheap data site, then a call asking for your SMS code" },
};

function dayLabel(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Accra" });
}

const WALL_LIGHT = {
  backgroundColor: "#efeae2",
  backgroundImage: "radial-gradient(rgba(0,0,0,.035) 1px, transparent 1.5px)",
  backgroundSize: "14px 14px",
};
const WALL_DARK = {
  backgroundColor: "#0b141a",
  backgroundImage: "radial-gradient(rgba(255,255,255,.035) 1px, transparent 1.5px)",
  backgroundSize: "14px 14px",
};

function Avatar({ size }: { size: number }) {
  return (
    <span
      className="flex-none flex items-center justify-center rounded-full font-black text-white bg-[linear-gradient(135deg,#1d4ed8,#0ea5e9)]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      TT
    </span>
  );
}

function ChannelHead({ dark, small }: { dark: boolean; small?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 border-b",
        small ? "px-2.5 py-2" : "px-3 py-2.5",
        dark ? "bg-[#1f2c34] border-[#2a3942]" : "bg-white border-[#e9edef]"
      )}
    >
      <Avatar size={small ? 30 : 34} />
      <span className="flex-1 min-w-0">
        <span className={cn("block font-extrabold", small ? "text-[13px]" : "text-sm", dark ? "text-[#e9edef]" : "text-[#111b21]")}>
          TechTrendi
        </span>
        <span className={cn("block text-[10.5px]", dark ? "text-[#8696a0]" : "text-[#667781]")}>Channel</span>
      </span>
      <span className={cn("text-[11.5px] font-extrabold border-[1.5px] rounded-full px-2.5 py-[3px]", dark ? "text-[#00a884] border-[#00a884]" : "text-[#008069] border-[#008069]")}>
        Follow
      </span>
    </div>
  );
}

function Bubble({ post, dark }: { post: ChannelPost; dark: boolean }) {
  const k = KINDS[post.kind];
  const Icon = k.icon;
  const day = dayLabel(post.date);
  // The label already says "The Rundown", so drop it from the start of the title ("The Rundown - December 10: …").
  const title = post.kind === "rundown" ? post.title.replace(/^The Rundown\s*[-–—:·]\s*/i, "") : post.title;
  return (
    <div
      className={cn(
        "rounded-[0_10px_10px_10px] p-1.5 pb-[5px] shadow-[0_1px_1px_rgba(0,0,0,.12)] max-w-full",
        dark ? "bg-[#1f2c34]" : "bg-white"
      )}
    >
      <div
        className="h-11 rounded-[7px] mb-[7px] flex items-center justify-center text-white"
        style={{ background: `linear-gradient(135deg, ${k.colour}, ${k.colour}99)` }}
      >
        <Icon className="w-6 h-6" strokeWidth={2} />
      </div>
      <div className="px-1">
        <span className="block text-[10.5px] font-extrabold tracking-[.06em] uppercase" style={{ color: dark ? k.colour : k.ink }}>
          {k.label}
        </span>
        <span className={cn("block text-xs font-bold leading-[1.3] mt-0.5 line-clamp-3", dark ? "text-[#e9edef]" : "text-[#111b21]")}>
          {title}
        </span>
        <span className={cn("flex justify-between text-[10.5px] mt-[3px]", dark ? "text-[#8696a0]" : "text-[#667781]")}>
          <span className={dark ? "text-[#53bdeb]" : "text-[#027eb5]"}>techtrendi.com</span>
          {day}
        </span>
      </div>
    </div>
  );
}

// The small phone beside the words on laptops (hidden on phones, where a single post card is shown instead).
function MiniPhone({ posts, dark }: { posts: ChannelPost[]; dark: boolean }) {
  return (
    <div aria-hidden="true" className="hidden md:block w-[230px] h-[330px] flex-none p-[7px] rounded-[30px] bg-[#111827] shadow-[0_18px_36px_rgba(15,23,42,.28)]">
      <div className="w-full h-full rounded-[24px] overflow-hidden flex flex-col" style={dark ? WALL_DARK : WALL_LIGHT}>
        <ChannelHead dark={dark} />
        <div className="flex flex-col gap-2 p-2.5">
          {posts.map((p) => (
            <Bubble key={p.kind + p.title} post={p} dark={dark} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Phone-only: one channel card with the latest post.
function PhoneCard({ post, dark }: { post: ChannelPost; dark: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn("md:hidden rounded-[14px] overflow-hidden border", dark ? "border-[#2a3942]" : "border-[#e2e8f0]")}
      style={dark ? WALL_DARK : WALL_LIGHT}
    >
      <ChannelHead dark={dark} small />
      <div className="p-2">
        <Bubble post={post} dark={dark} />
      </div>
    </div>
  );
}

function FollowButton({ className }: { className?: string }) {
  return (
    <a
      href={WHATSAPP_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 h-12 px-[22px] rounded-full whitespace-nowrap",
        "bg-[#25D366] text-[#052e16] text-[15px] font-black shadow-[0_6px_16px_rgba(37,211,102,.28)]",
        "hover:bg-[#1ebe5a] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2",
        className
      )}
    >
      <MessageCircle className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
      Follow on WhatsApp
    </a>
  );
}

function Promises({ dark }: { dark: boolean }) {
  return (
    <ul className="hidden md:flex flex-col gap-[7px] mt-1">
      {PROMISES.map((t) => (
        <li key={t} className={cn("flex items-start gap-2 text-[13.5px] font-bold leading-[1.35]", dark ? "text-[#d1d7db]" : "text-slate-700")}>
          <Check className={cn("flex-none w-4 h-4 mt-px", dark ? "text-[#25D366]" : "text-green-700")} strokeWidth={3} aria-hidden="true" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function PhoneNote({ dark }: { dark: boolean }) {
  return (
    <p className={cn("md:hidden text-center text-[11.5px] font-bold", dark ? "text-[#8696a0]" : "text-slate-500")}>
      Your number stays hidden · Leave any time
    </p>
  );
}

// Z01: light mode.
function LightLook({ rundown, guide }: { rundown: ChannelPost; guide: ChannelPost }) {
  return (
    <div className="dark:hidden bg-[linear-gradient(180deg,#f0fdf4,#fff)] md:bg-[linear-gradient(135deg,#f0fdf4,#fff_55%)]">
      <div className="container py-4 md:py-7">
        <div className="max-w-5xl mx-auto grid gap-2.5 md:gap-10 md:grid-cols-[minmax(0,1fr)_240px] md:items-center">
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-extrabold tracking-[.14em] text-green-700">STAY IN TOUCH</span>
            <h2 className="m-0 text-[21px] md:text-[30px] leading-[1.15] font-black tracking-[-.02em] text-slate-900">
              Get TechTrendi on your WhatsApp
            </h2>
            <p className="m-0 text-[13.5px] md:text-[15.5px] leading-[1.45] text-slate-600">{WHAT}</p>
            <Promises dark={false} />
            <PhoneCard post={rundown} dark={false} />
            <div className="md:mt-1.5">
              <FollowButton className="w-full md:w-auto" />
            </div>
            <PhoneNote dark={false} />
          </div>
          <MiniPhone posts={[rundown, guide]} dark={false} />
        </div>
      </div>
    </div>
  );
}

// Z17: dark mode. The section uses the site's normal dark; only the phone keeps WhatsApp's own dark colours (27 Dec 2026).
function DarkLook({ rundown, alert }: { rundown: ChannelPost; alert: ChannelPost }) {
  return (
    <div className="hidden dark:block bg-background">
      <div className="container py-4 md:py-7">
        <div className="max-w-5xl mx-auto grid gap-2.5 md:gap-10 md:grid-cols-[minmax(0,1fr)_240px] md:items-center">
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-extrabold tracking-[.14em] text-[#25D366]">STAY IN TOUCH</span>
            <h2 className="m-0 text-[21px] md:text-[30px] leading-[1.15] font-black tracking-[-.02em] text-[#e9edef]">
              TechTrendi, in your WhatsApp
            </h2>
            <p className="hidden md:block m-0 text-[15.5px] leading-[1.45] text-[#8696a0]">{WHAT}</p>
            <Promises dark />
            <PhoneCard post={alert} dark />
            <div className="md:mt-1.5">
              <FollowButton className="w-full md:w-auto" />
            </div>
            <PhoneNote dark />
          </div>
          <MiniPhone posts={[rundown, alert]} dark />
        </div>
      </div>
    </div>
  );
}

export function WhatsAppSection({ rundown, guide, alert }: { rundown?: ChannelPost; guide?: ChannelPost; alert?: ChannelPost }) {
  const r = rundown ?? FALLBACK.rundown;
  const g = guide ?? FALLBACK.guide;
  const a = alert ?? FALLBACK.alert;
  return (
    <section
      id="whatsapp"
      aria-label="Follow TechTrendi on WhatsApp"
      className="border-t border-slate-200 dark:border-border"
    >
      <LightLook rundown={r} guide={g} />
      <DarkLook rundown={r} alert={a} />
    </section>
  );
}

export default WhatsAppSection;
