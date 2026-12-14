import { Link } from "react-router-dom";
import {
  PlaneLanding, Smartphone, Wallet, Ticket, ShieldAlert, Siren, PhoneCall, ArrowRight, ExternalLink,
  ShieldCheck, Share2, CalendarCheck, ListChecks, MessageCircle, Home, Check,
} from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getCurrencyInfo, RATES_UPDATED } from "@/lib/currencies";
import { cn } from "@/lib/utils";
import {
  PAGE_PATH, ENTRY, PHONE, MONEY, TICKETS, SAFETY, EMERGENCY, EMERGENCY_CHECKED, SOURCES, FAQS,
  type KitSection,
} from "@/data/arrivalKit";

const SITE = "https://techtrendi.com";
const SHARE_TEXT = "Ghana Arrival Kit: entry papers, SIM, cedis, MoMo, scams and emergency numbers, checked by TechTrendi";
const CHECKLIST = "/blog/visiting-ghana-december-checklist";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-28" → "28 Nov 2026". Same text on the server and in the browser (no locale formatting). */
function niceDate(iso: string): string {
  const m = (iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/** Cedis for one unit of a currency, from the daily build file (rates are per 1 US dollar). */
function cedisPer(code: string): string {
  const ghs = getCurrencyInfo("GHS");
  const other = getCurrencyInfo(code);
  if (ghs.code !== "GHS" || other.code !== code || !other.rate) return "";
  return (ghs.rate / other.rate).toFixed(2);
}

const ICONS: Record<string, typeof Smartphone> = {
  entry: PlaneLanding, phone: Smartphone, money: Wallet, tickets: Ticket, scams: ShieldAlert,
};
const ACCENT: Record<string, string> = {
  entry: "from-emerald-500 to-teal-600",
  phone: "from-sky-500 to-blue-600",
  money: "from-amber-400 to-orange-500",
  tickets: "from-fuchsia-500 to-purple-600",
  scams: "from-red-500 to-rose-600",
};

function Checked({ date, className }: { date: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-xs font-bold", className)}>
      <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" /> Checked {date}
    </span>
  );
}

function KitLinkButton({ link, primary }: { link: KitSection["links"][number]; primary: boolean }) {
  const cls = cn(
    "inline-flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors w-full sm:w-auto",
    primary ? "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200" : "bg-muted text-foreground hover:bg-muted/70",
  );
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {link.label} <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
      </a>
    );
  }
  return (
    <Link to={link.href} className={cls}>
      {link.label} <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}

function SectionCard({ s, step, children }: { s: KitSection; step: number; children?: React.ReactNode }) {
  const Icon = ICONS[s.id] ?? ListChecks;
  return (
    <section id={s.id} className="scroll-mt-24 rounded-3xl border bg-card shadow-sm overflow-hidden">
      <div className="flex items-start gap-3 p-5 pb-0">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow", ACCENT[s.id])}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Step {step}</p>
          <h2 className="text-xl md:text-2xl font-extrabold leading-tight">{s.title}</h2>
        </div>
      </div>
      <div className="p-5 pt-3">
        <p className="text-[15px] text-muted-foreground">{s.lead}</p>
        <ul className="mt-4 space-y-2.5">
          {s.points.map((p) => (
            <li key={p} className="flex gap-2.5 text-[15px] leading-relaxed">
              <Check className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        {children}
        <div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap gap-2">
          {s.links.map((l, i) => <KitLinkButton key={l.href} link={l} primary={i === 0} />)}
        </div>
        <Checked date={s.checked} className="mt-4" />
      </div>
    </section>
  );
}

function RatesBox() {
  const rows = [
    { code: "USD", label: "US$1" },
    { code: "GBP", label: "£1" },
    { code: "EUR", label: "€1" },
  ].map((r) => ({ ...r, cedis: cedisPer(r.code) })).filter((r) => r.cedis);
  if (!rows.length) return null;
  return (
    <div className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-50 dark:bg-amber-950/20 p-4">
      <p className="font-extrabold flex items-center gap-2"><Wallet className="h-5 w-5 text-amber-600" aria-hidden="true" /> The cedi today</p>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {rows.map((r) => (
          <div key={r.code} className="rounded-xl bg-white dark:bg-slate-900 p-2.5 shadow-sm">
            <dt className="text-sm font-bold text-muted-foreground">{r.label}</dt>
            <dd className="text-base sm:text-lg font-black whitespace-nowrap">GH₵{r.cedis}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground mt-3">
        Market rate on {niceDate(RATES_UPDATED)}, from two public rate feeds that must agree. Banks and forex bureaus set their own rates, so ask for their rate before you change money.
      </p>
    </div>
  );
}

const JUMPS = [
  { href: "#entry", label: "Entry papers" },
  { href: "#phone", label: "SIM and data" },
  { href: "#money", label: "Money" },
  { href: "#tickets", label: "Tickets" },
  { href: "#scams", label: "Scams" },
  { href: "#emergency", label: "Emergency" },
];

export default function VisitGhana() {
  const url = `${SITE}${PAGE_PATH}`;
  const share = () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ title: SHARE_TEXT, url }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT}\n\n${url}`)}`, "_blank", "noopener");
    }
  };

  return (
    <Layout>
      <SEOHead
        title="Ghana Arrival Kit: Entry Papers, SIM, Money, Scams and Emergency Numbers"
        description="Visiting Ghana? One page with what to sort before and after you land: eVisa or ETA, a SIM and data, the cedi rate, MoMo, safe tickets, scams and emergency numbers. Each part shows the day it was checked."
        canonical={PAGE_PATH}
        image="/og/visit-ghana.jpg"
        imageAlt="Ghana Arrival Kit: entry papers, SIM and data, cedis and MoMo, scams and emergency numbers, checked by TechTrendi"
        keywords={["visit Ghana", "Ghana arrival", "Ghana eVisa", "Ghana ETA", "Ghana SIM card tourist", "Ghana emergency number", "cedi exchange rate", "December in Ghana"]}
        faqs={FAQS}
        webPage
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Ghana Arrival Kit", path: PAGE_PATH },
        ]}
      />

      <div className="bg-gradient-to-b from-emerald-50/70 via-background to-background dark:from-slate-950 dark:via-background">
        <div className="container mx-auto max-w-3xl px-4 py-6 md:py-10 space-y-6 md:space-y-8">
          {/* hero */}
          <header className="relative overflow-hidden rounded-3xl bg-slate-950 text-white p-6 md:p-9 shadow-xl">
            <div className="absolute -top-24 -right-20 h-64 w-64 rounded-full bg-amber-400/25 blur-3xl" aria-hidden="true" />
            <div className="absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-emerald-400/20 blur-3xl" aria-hidden="true" />
            <div className="relative">
              <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300 bg-amber-400/10 border border-amber-400/40 rounded-full px-3 py-1">
                <PlaneLanding className="h-4 w-4" aria-hidden="true" /> Ghana Arrival Kit
              </p>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight mt-4 leading-[1.05]">
                Coming to <span className="text-amber-400">Ghana</span>? Start here.
              </h1>
              <p className="text-lg text-slate-300 mt-3">
                Your papers, your phone, your money and your safety, in five short steps. Every part shows the day we checked it.
              </p>
              <div className="flex flex-wrap gap-2 mt-5">
                <a href="#entry" className="inline-flex items-center gap-2 rounded-xl bg-amber-400 text-slate-900 font-extrabold px-4 py-3 hover:bg-amber-300">
                  Start with step 1 <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </a>
                <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 font-bold px-4 py-3 hover:bg-white/15">
                  <Share2 className="h-5 w-5" aria-hidden="true" /> Share
                </button>
              </div>
            </div>
          </header>

          <nav aria-label="On this page" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {JUMPS.map((j) => (
              <a key={j.href} href={j.href} className="shrink-0 rounded-full border bg-card px-3.5 py-1.5 text-sm font-semibold hover:border-emerald-400">{j.label}</a>
            ))}
          </nav>

          <SectionCard s={ENTRY} step={1} />
          <SectionCard s={PHONE} step={2} />
          <SectionCard s={MONEY} step={3}><RatesBox /></SectionCard>
          <SectionCard s={TICKETS} step={4} />
          <SectionCard s={SAFETY} step={5} />

          {/* emergency */}
          <section id="emergency" className="scroll-mt-24 rounded-3xl bg-red-600 text-white p-5 md:p-6 shadow-lg">
            <h2 className="text-xl md:text-2xl font-extrabold flex items-center gap-2">
              <Siren className="h-6 w-6" aria-hidden="true" /> If something goes wrong
            </h2>
            <p className="text-red-50 mt-1">Save these numbers in your phone now. Tap a number to call it.</p>
            <ul className="mt-4 space-y-2">
              {EMERGENCY.map((e) => (
                <li key={e.number}>
                  <a href={`tel:${e.dial}`} className="flex items-center gap-3 rounded-2xl bg-white text-slate-900 p-3.5 hover:bg-red-50">
                    <PhoneCall className="h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-xl font-black leading-tight">{e.number}</span>
                      <span className="block text-sm"><b>{e.who}.</b> {e.note}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-sm text-red-50 mt-3">
              Scam or cyber crime? You can also WhatsApp the Cyber Security Authority on <b>050 160 3111</b>.
            </p>
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <Link to="/tools/stolen-phone-card" className="inline-flex items-center justify-between gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold hover:bg-slate-900">
                Phone stolen? What to do first <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">
              <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" /> Checked {EMERGENCY_CHECKED}
            </span>
          </section>

          {/* save + checklist */}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl border bg-card p-5">
              <h2 className="text-lg font-extrabold flex items-center gap-2"><Home className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Keep this page on your phone</h2>
              <p className="text-sm text-muted-foreground mt-2">
                <b className="text-foreground">iPhone:</b> tap Share, then "Add to Home Screen".{" "}
                <b className="text-foreground">Android (Chrome):</b> tap the three dots, then "Add to Home screen".
              </p>
              <button type="button" onClick={share} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 text-white font-bold px-4 py-2.5 text-sm hover:bg-emerald-700">
                <MessageCircle className="h-4 w-4" aria-hidden="true" /> Send it to someone travelling
              </button>
            </div>
            <Link to={CHECKLIST} className="group rounded-3xl border bg-card p-5 hover:border-emerald-400 transition-colors">
              <h2 className="text-lg font-extrabold flex items-center gap-2"><ListChecks className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Want more detail?</h2>
              <p className="text-sm text-muted-foreground mt-2">Our full visitor checklist explains each step, with the official pages behind every rule.</p>
              <span className="inline-flex items-center gap-1 mt-3 text-sm font-bold text-emerald-700 dark:text-emerald-400 group-hover:gap-2 transition-all">
                Read the full checklist <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </section>

          <section id="faq" className="scroll-mt-24">
            <h2 className="text-xl md:text-2xl font-extrabold mb-3">Questions people ask</h2>
            <Accordion type="single" collapsible className="rounded-3xl border bg-card px-5">
              {FAQS.map((f, i) => (
                <AccordionItem key={f.question} value={`q${i}`} className={i === FAQS.length - 1 ? "border-b-0" : undefined}>
                  <AccordionTrigger className="text-left font-bold">{f.question}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-[15px] leading-relaxed">{f.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          <section id="sources" className="scroll-mt-24 rounded-3xl border bg-muted/40 p-5">
            <h2 className="text-lg font-extrabold flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Where these facts come from</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Each step was checked on the official pages below, or in one of our own guides, which list their sources. Rules and prices change, so confirm on the official page before you pay. TechTrendi is not paid by any network, bank or ticket seller named here.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {SOURCES.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">{s.label}</a>
                  <span className="text-muted-foreground"> · {s.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Layout>
  );
}
