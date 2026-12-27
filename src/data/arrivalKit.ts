/**
 * Ghana Arrival Kit (/visit-ghana): every fact on the page, with the day it was checked.
 *
 * Rules for this file (December in GH plan, 13–14 Dec 2026):
 * - Only facts already checked on an official page or in one of our own checked guides.
 * - Anything not confirmed is written as "not confirmed", never guessed
 *   (example: whether a visitor can open a MoMo wallet).
 * - Prices that move (data bundles, MoMo fees) are NOT copied here: the page links to the
 *   live checker or calculator instead. The cedi rate comes from the daily build file
 *   (src/data/exchangeRates.json, two sources that must agree).
 * - When you recheck a section, change its `checked` date.
 */

export const PAGE_PATH = "/visit-ghana";

export interface KitLink {
  label: string;
  href: string;
  /** Opens another website (official page), not a TechTrendi page. */
  external?: boolean;
}

export interface KitSection {
  id: string;
  title: string;
  /** One short line under the title. */
  lead: string;
  /** Day the facts in this section were last checked. */
  checked: string;
  points: string[];
  links: KitLink[];
}

export const ENTRY: KitSection = {
  id: "entry",
  title: "Before you fly: your entry papers",
  lead: "Check which of the three routes your passport is on, then apply only on the official website.",
  checked: "27 Dec 2026",
  points: [
    "The only official website is evisa.immigration.gov.gh. Type it yourself. Do not use a link an \"agent\" sends you.",
    "Its checker gives you one of three answers: visa-free, a free ETA (Electronic Travel Authorisation), or a paid eVisa.",
    "The standard eVisa costs US$260. The faster, dearer options (Priority and Express) are paused until further notice, so apply early. The ETA is free.",
    "Do not plan on getting a visa at the airport. The official pages we read describe no visa on arrival.",
    "Fill in the Ghana Health Service health declaration within 48 hours before you depart. It is free, and every arriving passenger must do it. You get a QR code: show it to Port Health when you land.",
  ],
  links: [
    { label: "Read our eVisa and ETA guide", href: "/blog/ghana-e-visa-eta-guide" },
    { label: "Official visa website", href: "https://evisa.immigration.gov.gh/", external: true },
    { label: "Official health form (free)", href: "https://ehds.ghs.gov.gh/declaration", external: true },
  ],
};

export const PHONE: KitSection = {
  id: "phone",
  title: "Your phone: SIM card and data",
  lead: "A local SIM gives you far more data for your money than your home plan.",
  checked: "14 Dec 2026",
  points: [
    "Buy your SIM at the network's own shop. Bring your passport and proof of entry (your entry stamp and your eVisa or ETA).",
    "Never buy a SIM that is \"already registered\". The NCA calls that fraud, and the SIM can be blocked.",
    "Ghana has three networks: MTN, Telecel and AT. Prices change often, so compare today's prices before you buy a bundle.",
  ],
  links: [
    { label: "Read our SIM and eSIM guide", href: "/blog/best-sim-card-esim-visitors-ghana" },
    { label: "Compare data prices today", href: "/data-bundles/ghana" },
  ],
};

export const MONEY: KitSection = {
  id: "money",
  title: "Your money: cedis and MoMo",
  lead: "Know the rate before you change money, and know what MoMo costs before you send.",
  checked: "13 Dec 2026",
  points: [
    "Compare the rate at your bank or forex bureau with today's rate below. A \"special rate\" from a stranger is a warning sign.",
    "MoMo needs a registered Ghana phone number. Whether a visitor can open their own MoMo wallet with a passport is not confirmed. Ask at the network's own shop.",
    "Before you approve a MoMo payment, read the name on the screen. If it is a person and not the business, cancel.",
  ],
  links: [
    { label: "MoMo fee calculator", href: "/tools/momo-fee-calculator" },
    { label: "Currency converter", href: "/tools/currency-converter" },
  ],
};

export const TICKETS: KitSection = {
  id: "tickets",
  title: "Shows and tickets",
  lead: "Buy only from the organiser's own website or the ticket code it shows.",
  checked: "14 Dec 2026",
  points: [
    "We list the official ticket sellers and codes for the big December shows, checked on the organisers' own pages.",
    "A screenshot is not a ticket. Never pay a personal MoMo number for a ticket.",
  ],
  links: [
    { label: "Official ticket links", href: "/blog/december-show-tickets-official-links" },
    { label: "Fake tickets and short-let scams", href: "/scam-alerts/fake-december-show-tickets-and-short-let-deposits" },
  ],
};

export const SAFETY: KitSection = {
  id: "scams",
  title: "Scams to watch for",
  lead: "Not sure about a message, a seller or a room? Check before you pay.",
  checked: "13 Dec 2026",
  points: [
    "Paste a message, a link or a phone number into our scam checker.",
    "Report scams to the Cyber Security Authority: call or text 292, or WhatsApp 050 160 3111.",
  ],
  links: [
    { label: "Ghana Scam Checker", href: "/tools/ghana-scam-checker" },
    { label: "Been hacked? What to do now", href: "/tools/incident-response" },
  ],
};

export interface EmergencyNumber {
  number: string;
  /** What to dial (digits only, for the tel: link). */
  dial: string;
  who: string;
  note: string;
}

/**
 * 112 = Ghana's single emergency number (GIFEC launch 2020; UK FCDO and Canada travel pages, read 14 Dec 2026).
 * Police 191 or 18555 = as on our "Been hacked?" tool and the Canada page.
 * NOT listed on purpose: the old fire and ambulance numbers. Sources disagree (UK lists 192 as police,
 * Canada and Ghana press list 192 as fire), so the page tells people to dial 112.
 */
export const EMERGENCY_CHECKED = "14 Dec 2026";
export const EMERGENCY: EmergencyNumber[] = [
  { number: "112", dial: "112", who: "Any emergency", note: "Police, fire or ambulance." },
  { number: "191 or 18555", dial: "191", who: "Police", note: "To report a crime." },
  { number: "292", dial: "292", who: "Scams and cyber crime", note: "Cyber Security Authority. Call or text." },
];

export const SOURCES: { label: string; url: string; note: string }[] = [
  { label: "Ghana eVisa and ETA portal", url: "https://evisa.immigration.gov.gh/", note: "Ghana Immigration Service, read 27 Dec 2026" },
  { label: "Ghana health declaration form", url: "https://ehds.ghs.gov.gh/declaration", note: "Ghana Health Service, read 27 Dec 2026" },
  { label: "UK travel advice: getting help in Ghana", url: "https://www.gov.uk/foreign-travel-advice/ghana/getting-help", note: "112 for emergencies, read 14 Dec 2026" },
  { label: "Canada travel advice: Ghana", url: "https://travel.gc.ca/assistance/embassies-consulates/ghana", note: "112, and police 191 or 18555, read 14 Dec 2026" },
  { label: "Cyber Security Authority", url: "https://www.csa.gov.gh/", note: "292 and WhatsApp 050 160 3111" },
  { label: "National Communications Authority", url: "https://nca.org.gh/", note: "SIM registration rules (see our SIM guide)" },
];

export const FAQS: { question: string; answer: string }[] = [
  {
    question: "Can I get a visa at the airport in Ghana?",
    answer:
      "Do not plan on it. Ghana's official visa website, evisa.immigration.gov.gh, sorts travellers into visa-free, a free ETA or a paid eVisa, and the official pages we read on 14 December 2026 describe no visa on arrival. Run the website's checker with your own passport before you fly.",
  },
  {
    question: "What do I need to buy a SIM card in Ghana as a visitor?",
    answer:
      "Your passport and proof of entry. The National Communications Authority lists these for visitors and tourists. Buy from the network's own shop, and never buy a SIM that is already registered to someone else.",
  },
  {
    question: "What number do I call in an emergency in Ghana?",
    answer:
      "Dial 112 for police, fire or ambulance. For the police you can also dial 191 or 18555. For scams and cyber crime, call or text the Cyber Security Authority on 292.",
  },
  {
    question: "Can a visitor use MoMo in Ghana?",
    answer:
      "MoMo runs on a registered Ghana phone number, so register your SIM first. Whether a visitor can open their own MoMo wallet with a passport is not confirmed on the networks' own pages. Ask at the network's own shop when you register your SIM.",
  },
];
