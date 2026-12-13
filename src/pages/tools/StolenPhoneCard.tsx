import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check, ChevronDown, Copy, ExternalLink, KeyRound, Landmark, Lock, MapPin,
  MessageCircle, PhoneCall, PhoneOff, ShieldAlert, Smartphone, Siren,
} from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Every number and step below was read on the official page on CHECKED_ON.
// Sources are listed at the bottom of the page (SOURCES). If a network does not
// publish something (AT has no lost-SIM number on its site), we say so instead
// of copying a number from a blog. Recheck all of it before changing CHECKED_ON.
// ---------------------------------------------------------------------------
const CHECKED_ON = "13 December 2026";

type NetworkId = "mtn" | "telecel" | "at";
type Line = { label: string; display: string; tel?: string; wa?: string };

const NETWORKS: Record<NetworkId, {
  name: string;
  wallet: string;
  lines: Line[];
  blockNote: string;
  newSim: string[];
}> = {
  mtn: {
    name: "MTN",
    wallet: "MoMo",
    lines: [
      { label: "From an MTN line (free)", display: "100", tel: "100" },
      { label: "From any other network", display: "024 430 0000", tel: "+233244300000" },
    ],
    blockNote: "Ask them to block the SIM and your MoMo wallet. Don't hang up until they say both are done.",
    newSim: [
      "Buy a new blank MTN SIM. At the shop, give the number you want back so they can pair it with the new SIM.",
      "On another phone, dial *1333# or open the myMTN app (More), choose Sim Swap and finish the face scan.",
      "This works for prepaid numbers only, at most 2 times in 30 days. If the face scan fails, go to an MTN Service Centre with a valid ID.",
    ],
  },
  telecel: {
    name: "Telecel",
    wallet: "Telecel Cash",
    lines: [
      { label: "Helpline", display: "100", tel: "100" },
      { label: "Helpline", display: "050 555 5111", tel: "+233505555111" },
      { label: "WhatsApp", display: "050 100 0300", wa: "233501000300" },
    ],
    blockNote: "Ask them to block the SIM and your Telecel Cash wallet.",
    newSim: [
      "Go to a Telecel shop with the ID you registered the SIM with and ask for a replacement SIM on the same number.",
    ],
  },
  at: {
    name: "AT",
    wallet: "AT Money",
    lines: [],
    blockNote:
      "AT's website does not list a number for lost or stolen SIMs, so we won't guess one. Go to any AT shop with the ID you registered the SIM with, and ask them to block the SIM and your AT Money wallet.",
    newSim: [
      "At the AT shop, ask for a replacement SIM on the same number. Take the ID you registered the SIM with.",
    ],
  },
};

const SOURCES: { name: string; url: string; what: string }[] = [
  { name: "MTN Ghana, Contact", url: "https://mtn.com.gh/contact/", what: "100 (free) and 024 430 0000" },
  { name: "MTN Ghana, Self-Service SIM Swap FAQs", url: "https://mtn.com.gh/sim-swap-self-service/", what: "*1333#, myMTN app, prepaid only, 2 swaps in 30 days; MTN only calls from 0244300000" },
  { name: "Telecel Ghana, Contact us", url: "https://telecel.com.gh/contact-us/", what: "100, 050 555 5111, WhatsApp 050 100 0300" },
  { name: "AT Ghana, Customer Care", url: "https://www.at.com.gh/personal/customer-care", what: "No lost-SIM number published" },
  { name: "WhatsApp Help Center", url: "https://faq.whatsapp.com/1007324800132703/", what: "Block the SIM, get the same number back, re-register; WhatsApp can't deactivate it for you" },
  { name: "Google, Find Hub help", url: "https://support.google.com/android/answer/6160491", what: "google.com/android/find, Mark as lost" },
  { name: "Apple Support, lost iPhone", url: "https://support.apple.com/en-us/HT201472", what: "icloud.com/find, Mark As Lost; Apple never calls to say your phone was found" },
  { name: "Cyber Security Authority", url: "https://www.csa.gov.gh/", what: "Call or text 292, WhatsApp 0501603111" },
];

const STORE_KEY = "techtrendi_stolen_phone_v1";

function telHref(n: string) {
  return "tel:" + n;
}

function LineButton({ line }: { line: Line }) {
  const href = line.wa ? `https://wa.me/${line.wa}` : line.tel ? telHref(line.tel) : undefined;
  const Icon = line.wa ? MessageCircle : PhoneCall;
  return (
    <a
      href={href}
      target={line.wa ? "_blank" : undefined}
      rel={line.wa ? "noopener noreferrer" : undefined}
      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5 hover:border-red-400 transition-colors"
    >
      <span className="min-w-0 text-xs text-muted-foreground">{line.label}</span>
      <span className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-base font-bold tracking-wide text-foreground">
        <Icon className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
        {line.display}
      </span>
    </a>
  );
}

function More({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        aria-expanded={open}
      >
        {open ? "Less" : "Why, and what else"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && <div className="mt-2 space-y-2 text-sm text-muted-foreground leading-relaxed">{children}</div>}
    </div>
  );
}

export default function StolenPhoneCard() {
  const [net, setNet] = useState<NetworkId>("mtn");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  // Remember the network and ticks on this phone only (nothing is sent anywhere).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      if (saved.net && saved.net in NETWORKS) setNet(saved.net);
      if (saved.done && typeof saved.done === "object") setDone(saved.done);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ net, done })); } catch { /* ignore */ }
  }, [net, done]);

  const n = NETWORKS[net];

  const steps = useMemo(() => [
    {
      id: "block",
      icon: PhoneOff,
      title: `Block the SIM and your ${n.wallet}`,
      body: (
        <>
          <p>Use someone else's phone. {n.blockNote}</p>
          {n.lines.length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {n.lines.map((l) => <LineButton key={l.display} line={l} />)}
            </div>
          )}
          <More>
            <p>Whoever has your SIM can receive your codes by text. Blocking it first stops them from resetting your {n.wallet} PIN, WhatsApp or bank app.</p>
            <p>WhatsApp's own advice starts the same way: call your network and ask them to block your SIM.</p>
          </More>
        </>
      ),
    },
    {
      id: "money",
      icon: Landmark,
      title: "Bank app on the phone? Call your bank",
      body: (
        <>
          <p>Call the number on the back of your bank card and ask them to block the app and your cards.</p>
          <p className="mt-2">If money has already gone from a bank account or mobile money wallet, there is also a 24-hour free line for reporting it:</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <LineButton line={{ label: "Bank and MoMo incidents (24 hours)", display: "0800 419 419", tel: "0800419419" }} />
          </div>
          <More>
            <p>The Minister for Communication, Digital Technology and Innovations announced 0800 419 419 on 1 December 2026, for incidents involving bank accounts, MoMo wallets and payment providers. Graphic Online and Citi Newsroom reported it. We have not found it on an official website yet, so if it doesn't answer, call your bank and the CSA on 292.</p>
          </More>
        </>
      ),
    },
    {
      id: "lock",
      icon: Lock,
      title: "Lock the phone from a computer or another phone",
      body: (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <a href="https://www.google.com/android/find/" target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2.5 hover:border-red-400 transition-colors">
              <span className="text-sm"><strong>Android:</strong> google.com/android/find</span>
              <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </a>
            <a href="https://www.icloud.com/find" target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2.5 hover:border-red-400 transition-colors">
              <span className="text-sm"><strong>iPhone:</strong> icloud.com/find</span>
              <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-3">Sign in with the Google account or Apple ID on the phone, then choose <strong>Mark as lost</strong> (Android) or <strong>Mark As Lost</strong> (iPhone). It locks the phone with your screen lock.</p>
          <More>
            <p>Android: this only works if the phone is on, online, signed in to Google and has Find Hub switched on (it switches on by itself when you add a Google account).</p>
            <p>Don't erase the phone straight away. After an Android phone is erased, it no longer shows in Find Hub. Apple says not to remove an iPhone from Find My, even after erasing it.</p>
          </More>
        </>
      ),
    },
    {
      id: "accounts",
      icon: KeyRound,
      title: "Change your email password, then the rest",
      body: (
        <>
          <p>From another device, change your email password first. Most other accounts can be reset through your email, so it protects the rest.</p>
          <p className="mt-2">Then change passwords for your bank, social media and any shopping apps that were signed in on the phone.</p>
        </>
      ),
    },
    {
      id: "whatsapp",
      icon: MessageCircle,
      title: "Warn your contacts, then get WhatsApp back",
      body: (
        <>
          <p>From another phone, tell family and friends your phone was stolen and that any message asking for money is not from you.</p>
          <p className="mt-2">You get WhatsApp back only by putting your <strong>same number</strong> on a new SIM and registering WhatsApp again. The stolen phone is then logged out.</p>
          <More>
            <p>WhatsApp says it can't switch your account off for you, and you can't log out from WhatsApp Web. Older advice to email WhatsApp to deactivate your account is out of date.</p>
            <p>When you are back in, turn on Two-step verification in Settings &gt; Account.</p>
          </More>
        </>
      ),
    },
    {
      id: "police",
      icon: Siren,
      title: "Report it to the police",
      body: (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <LineButton line={{ label: "Police", display: "18555", tel: "18555" }} />
            <LineButton line={{ label: "Police", display: "191", tel: "191" }} />
          </div>
          <p className="mt-3">Or go to the nearest police station. Take the phone's box if you still have it: the IMEI (the phone's serial number) is printed on it.</p>
        </>
      ),
    },
    {
      id: "newsim",
      icon: Smartphone,
      title: "Get your number back on a new SIM",
      body: (
        <ul className="list-disc pl-5 space-y-1.5">
          {n.newSim.map((s) => <li key={s}>{s}</li>)}
        </ul>
      ),
    },
  ], [n]);

  const doneCount = steps.filter((s) => done[s.id]).length;

  const cardText = useMemo(() => {
    const lines = n.lines.map((l) => `${l.label}: ${l.display}`).join("\n");
    return [
      `PHONE STOLEN? (${n.name})`,
      lines ? `1. Block SIM + ${n.wallet}:\n${lines}` : `1. Block SIM + ${n.wallet}: go to an AT shop with your ID`,
      "2. Bank: number on your card. Money gone: 0800 419 419 (24h)",
      "3. Lock it: google.com/android/find or icloud.com/find",
      "4. Change email password first",
      "5. Police: 18555 or 191. Scam calls after: CSA 292",
      "",
      "Full steps: https://techtrendi.com/tools/stolen-phone-card",
    ].join("\n");
  }, [n]);

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the WhatsApp button still works */ }
  };

  return (
    <Layout>
      <SEOHead
        title="Phone Stolen in Ghana? What to Do Now (MTN, Telecel, AT)"
        description="Phone stolen or lost in Ghana? Block your SIM and MoMo, lock the phone, protect WhatsApp and your bank, in order. Numbers checked on MTN, Telecel and AT's own websites."
        canonical="/tools/stolen-phone-card"
        keywords={["phone stolen ghana", "lost phone ghana what to do", "block mtn sim", "block momo stolen phone", "telecel lost sim", "stolen phone whatsapp"]}
      />

      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
        <div className="container mx-auto max-w-3xl px-4 py-8 md:py-12">
          {/* Header: an emergency card, not a hero */}
          <div className="rounded-2xl border-2 border-red-600/70 bg-red-600 text-white p-5 md:p-7 shadow-lg">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-red-100">Emergency card</p>
            <h1 className="mt-1 text-3xl md:text-4xl font-black leading-tight">Phone stolen?</h1>
            <p className="mt-2 text-base md:text-lg text-red-50">Do these in order. The first one matters most.</p>
            <p className="mt-4 text-xs text-red-100">Numbers checked on each network's own website on {CHECKED_ON}.</p>
          </div>

          {/* Network picker */}
          <div className="mt-6">
            <p className="text-sm font-semibold text-foreground mb-2">Which network was the stolen SIM on?</p>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Network">
              {(Object.keys(NETWORKS) as NetworkId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={net === id}
                  onClick={() => setNet(id)}
                  className={cn(
                    "rounded-xl border-2 py-3 text-base font-bold transition-colors",
                    net === id
                      ? "border-red-600 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"
                      : "border-border bg-card text-muted-foreground hover:border-red-300",
                  )}
                >
                  {NETWORKS[id].name}
                </button>
              ))}
            </div>
          </div>

          {/* Steps */}
          <div className="mt-6 flex items-center justify-between text-sm">
            <span className="font-semibold text-foreground">{doneCount} of {steps.length} done</span>
            {doneCount > 0 && (
              <button type="button" onClick={() => setDone({})} className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline">
                Start again
              </button>
            )}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-red-600 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>

          <ol className="mt-5 space-y-3">
            {steps.map((s, i) => {
              const isDone = !!done[s.id];
              const Icon = s.icon;
              return (
                <li key={s.id} className={cn("rounded-xl border bg-card p-4 md:p-5 transition-opacity", isDone ? "border-green-500/40 opacity-70" : "border-border")}>
                  <div className="flex items-start gap-3">
                    <span className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-black",
                      isDone ? "bg-green-600 text-white" : i === 0 ? "bg-red-600 text-white" : "bg-muted text-foreground",
                    )}>
                      {isDone ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="flex items-center gap-2 text-base md:text-lg font-bold text-foreground">
                        <Icon className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                        {s.title}
                      </h2>
                      <div className="mt-2 text-sm md:text-[15px] text-foreground/85 leading-relaxed">{s.body}</div>
                      <button
                        type="button"
                        onClick={() => setDone((d) => ({ ...d, [s.id]: !d[s.id] }))}
                        className={cn(
                          "mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                          isDone ? "border-green-600 text-green-700 dark:text-green-400" : "border-border text-muted-foreground hover:border-foreground hover:text-foreground",
                        )}
                        aria-pressed={isDone}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {isDone ? "Done" : "Mark as done"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Scam calls after a theft */}
          <div className="mt-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 md:p-5">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <ShieldAlert className="h-5 w-5 text-amber-600" aria-hidden="true" />
              Watch for calls after the theft
            </h2>
            <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-foreground/85">
              <li>Apple says it will never contact you to say your iPhone has been found. A message like that is a trick to get your Apple ID password.</li>
              <li>MTN says it only calls customers from 0244300000.</li>
              <li>Never give a PIN or a code sent by text to anyone who calls you, even if they say they found your phone.</li>
              <li>Report scam calls or messages to the Cyber Security Authority: call or text <a href="tel:292" className="font-bold underline">292</a>, or WhatsApp <a href="https://wa.me/233501603111" target="_blank" rel="noopener noreferrer" className="font-bold underline">0501603111</a>.</li>
            </ul>
          </div>

          {/* Get ready now */}
          <div className="mt-6 rounded-xl border border-border bg-card p-4 md:p-5">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <MapPin className="h-5 w-5 text-red-600 dark:text-red-400" aria-hidden="true" />
              Phone still with you? Get ready in 2 minutes
            </h2>
            <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-foreground/85">
              <li>Dial <strong>*#06#</strong> and write the number (the IMEI) somewhere that isn't the phone.</li>
              <li>Check that Find Hub (Android) or Find My (iPhone) is on, and that the phone has a screen lock.</li>
              <li>Turn on WhatsApp Two-step verification: Settings &gt; Account &gt; Two-step verification.</li>
              <li>Keep the card below outside your phone: send it to a family member, or write it down.</li>
            </ul>
          </div>

          {/* The card to keep */}
          <div className="mt-6 rounded-2xl border-2 border-dashed border-red-600/50 bg-card p-4 md:p-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-700 dark:text-red-300">Card to keep · {n.name}</p>
            <pre className="mt-3 whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-foreground">{cardText}</pre>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={copyCard}
                className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90">
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copied ? "Copied" : "Copy the card"}
              </button>
              <a href={`https://wa.me/?text=${encodeURIComponent(cardText)}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">
                <MessageCircle className="h-4 w-4 text-green-600" aria-hidden="true" />
                Send on WhatsApp
              </a>
            </div>
          </div>

          {/* Sources */}
          <div className="mt-8 text-sm">
            <h2 className="font-bold text-foreground">Where these come from</h2>
            <p className="mt-1 text-muted-foreground">Each one read on the official page on {CHECKED_ON}. If a network changes a number, <Link to="/contact" className="underline">tell us</Link>.</p>
            <ul className="mt-3 space-y-2">
              {SOURCES.map((s) => (
                <li key={s.url} className="text-muted-foreground">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline-offset-2 hover:underline">{s.name}</a>
                  {" · "}{s.what}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-muted-foreground">
              Something else happened? See <Link to="/tools/incident-response" className="underline">Been hacked? What to do now</Link> or check a message with the <Link to="/tools/ghana-scam-checker" className="underline">Ghana Scam Checker</Link>.
            </p>
          </div>
        </div>
      </div>
    </Layout>
  );
}
