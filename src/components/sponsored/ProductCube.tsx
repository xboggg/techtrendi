import { useRef, useState } from "react";
import { ArrowUp, Check } from "lucide-react";
import type { Sponsor } from "@/data/sponsors";
import { WhatsAppButton } from "./SponsorButtons";

export type ShownProduct = {
  title: string; shortTitle: string; intro: string; features: string[];
  images: { src: string; alt: string }[]; imagesCaption: string;
  prices: { amount: string; label: string }[]; note: string; message: string;
};

// Admin-written JSON (content.product + content.products): anything badly shaped is
// skipped or dropped, never a crash. Pictures: only a plain file name directly under
// /sponsored/ (deployed with the site): no "..", no other folders.
export function productList(s: Sponsor): ShownProduct[] {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const okImage = (v: unknown) => /^\/sponsored\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(jpe?g|png|webp)$/.test(text(v)) && !text(v).includes("..");
  const raw: unknown[] = [s.product, ...(Array.isArray(s.products) ? s.products : [])];
  const out: ShownProduct[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const p = item as Record<string, unknown>;
    const title = text(p.title);
    if (!title || out.some((o) => o.title === title)) continue;
    const images: ShownProduct["images"] = [];
    if (okImage(p.image)) images.push({ src: text(p.image), alt: text(p.imageAlt) || title });
    for (const im of Array.isArray(p.images) ? p.images : []) {
      const src = im && typeof im === "object" ? text((im as Record<string, unknown>).src) : "";
      if (okImage(src) && !images.some((x) => x.src === src)) {
        images.push({ src, alt: text((im as Record<string, unknown>).alt) || title });
      }
    }
    const prices: ShownProduct["prices"] = [];
    if (text(p.price)) prices.push({ amount: text(p.price), label: "" });
    for (const pr of Array.isArray(p.prices) ? p.prices : []) {
      if (pr && typeof pr === "object" && text((pr as Record<string, unknown>).amount)) {
        prices.push({ amount: text((pr as Record<string, unknown>).amount), label: text((pr as Record<string, unknown>).label) });
      }
    }
    out.push({
      title, shortTitle: text(p.shortTitle) || title, intro: text(p.text),
      features: Array.isArray(p.features) ? p.features.map(text).filter(Boolean) : [],
      images: images.slice(0, 4), imagesCaption: text(p.imagesCaption),
      prices: prices.slice(0, 4), note: text(p.note), message: text(p.whatsappMessage),
    });
  }
  return out;
}

// Where each side sits on the cube, and the turn that brings it to the front.
const SIDES = [
  { at: "rotateY(0deg)", turn: "rotateY(0deg)" },
  { at: "rotateY(90deg)", turn: "rotateY(-90deg)" },
  { at: "rotateY(180deg)", turn: "rotateY(-180deg)" },
  { at: "rotateY(-90deg)", turn: "rotateY(90deg)" },
  { at: "rotateX(90deg)", turn: "rotateX(-90deg)" },
  { at: "rotateX(-90deg)", turn: "rotateX(90deg)" },
];
// Dice dots, as positions in a 3x3 grid.
const DOTS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

/** Every product as a side of a rolling cube (owner's pick "H4", 25 Dec 2026). Tapping the
 *  cube or a product button only rolls it: the page never moves by itself. On small screens the
 *  details open from "See details", and "Back to the cube" closes them again.
 *  Works with any number of products: past six, a side is reused with a new picture. */
export function ProductCube({ s, products, pathname }: { s: Sponsor; products: ShownProduct[]; pathname: string }) {
  const [picked, setPicked] = useState(0);
  const [open, setOpen] = useState(false); // small screens only; lg and up always shows the details
  const panel = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const n = products.length;
  if (!n) return null;
  const sel = Math.min(picked, n - 1); // the live copy can have fewer products than the baked one
  const p = products[sel];
  const front = sel % 6;

  const showDetails = (show: boolean) => {
    setOpen(show);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => (show ? panel : top).current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
  };

  return (
    <section className="pt-6 md:pt-9">
      <h2 className="text-[25px] font-bold leading-tight tracking-tight md:text-[34px]">Also from {s.name}</h2>
      <p className="mt-1.5 text-slate-600 dark:text-slate-300">
        {n === 6 ? "Six sides, six products. " : ""}{n > 1 ? "Tap the cube to roll it." : ""}
      </p>
      <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-5">
        <div ref={top} className="scroll-mt-20 rounded-3xl bg-[#6fdcf2] px-2.5 pb-2.5 text-[#0c1020] lg:px-6 lg:pb-6">
          <button
            type="button"
            onClick={() => setPicked((sel + 1) % n)}
            aria-label={`${p.title} is showing. Roll to the next product`}
            className="relative block [--s:clamp(150px,46vw,178px)] h-[calc(var(--s)+92px)] w-full overflow-hidden rounded-2xl [perspective:900px] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-[#1c49c2] lg:h-[calc(var(--s)+180px)] lg:[perspective:1400px] lg:[--s:280px]"
          >
            <span aria-hidden className="absolute bottom-3 left-1/2 h-8 w-[calc(var(--s)*1.25)] -translate-x-1/2 rounded-[50%] bg-[#06324a]/35 blur-[9px]" />
            <span className="absolute left-1/2 top-1/2 -ml-[calc(var(--s)/2)] -mt-[calc(var(--s)/2+4px)] h-[var(--s)] w-[var(--s)] [transform-style:preserve-3d] [transform:rotateX(-20deg)_rotateY(-28deg)]">
              <span
                className="absolute inset-0 [transform-style:preserve-3d] motion-safe:transition-transform motion-safe:duration-700 motion-safe:[transition-timing-function:cubic-bezier(.3,1.25,.5,1)]"
                style={{ transform: SIDES[front].turn }}
              >
                {SIDES.map((side, f) => {
                  const im = products[f === front ? sel : f % n].images[0];
                  return (
                    <span
                      key={side.at}
                      className="absolute inset-0 overflow-hidden rounded-2xl border-[5px] border-[#0c1020] bg-white [backface-visibility:hidden]"
                      style={{ transform: `${side.at} translateZ(calc(var(--s) / 2))` }}
                    >
                      {im && <img src={im.src} alt="" loading="lazy" className="h-full w-full object-cover object-[center_28%]" />}
                    </span>
                  );
                })}
              </span>
            </span>
          </button>

          {/* small screens: the picked product, right under the cube. One line, so nothing shifts between products */}
          <div className="px-1 pb-3 lg:hidden">
            <p className="flex items-baseline justify-between gap-3 font-bold tracking-tight">
              <span className="min-w-0 truncate text-[17px]">{p.shortTitle}</span>
              {p.prices[0] && <span className="shrink-0 text-xl">{p.prices[0].amount}</span>}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => showDetails(!open)}
                aria-expanded={open}
                aria-controls="sponsor-product"
                className="min-h-[52px] rounded-[14px] bg-[#0c1020] px-2 text-base font-bold text-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#1c49c2]"
              >
                {open ? "Hide details" : "See details"}
              </button>
              <WhatsAppButton s={s} pathname={pathname} message={p.message} label="WhatsApp" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {products.map((q, i) => (
              <button
                key={q.title}
                type="button"
                onClick={() => setPicked(i)}
                aria-pressed={i === sel}
                aria-controls="sponsor-product"
                className={`flex min-w-0 flex-col items-start gap-1 rounded-[14px] p-2 text-left transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#1c49c2] sm:p-2.5 ${
                  i === sel ? "bg-[#0c1020] text-white" : "bg-white text-[#0c1020] hover:bg-cyan-50"
                }`}
              >
                {i < 6 && (
                  <span aria-hidden className="grid grid-cols-[repeat(3,5px)] gap-0.5 rounded-[5px] border border-[#0c1020] bg-white p-1">
                    {Array.from({ length: 9 }, (_, d) => (
                      <i key={d} className={`h-[5px] w-[5px] rounded-full ${DOTS[i].includes(d) ? "bg-[#0c1020]" : ""}`} />
                    ))}
                  </span>
                )}
                <span className="text-sm font-semibold leading-tight lg:text-base">
                  {/* each word stays whole ("T-Shirts" must not split at the hyphen) */}
                  {q.shortTitle.split(" ").map((w, k) => <span key={k}>{k > 0 && " "}<span className="inline-block max-w-full [overflow-wrap:anywhere]">{w}</span></span>)}
                </span>
                {q.prices[0] && <span className="mt-auto whitespace-nowrap text-[15px] font-bold leading-tight min-[360px]:text-[17px] tracking-tight lg:text-xl">{q.prices[0].amount}</span>}
              </button>
            ))}
          </div>
        </div>

        <div
          id="sponsor-product"
          ref={panel}
          className={`scroll-mb-4 scroll-mt-20 flex-col gap-3.5 rounded-3xl bg-white px-4 py-5 text-[#0c1020] dark:bg-slate-900 dark:text-slate-100 lg:flex lg:p-6 ${open ? "flex" : "hidden"}`}
        >
          <div className="flex items-start justify-between gap-3.5">
            <h3 className="text-[22px] font-bold leading-tight">{p.title}</h3>
            {p.prices.length === 1 && <PriceText amount={p.prices[0].amount} />}
          </div>
          {p.intro && <p className="leading-relaxed text-slate-600 dark:text-slate-300">{p.intro}</p>}
          {(p.prices.length > 1 || p.prices[0]?.label) && (
            <ul className="grid grid-cols-2 gap-2.5">
              {p.prices.map((pr) => (
                <li key={pr.amount + pr.label} className="rounded-2xl bg-blue-50 p-3 dark:bg-blue-500/15">
                  <PriceText amount={pr.amount} />
                  {pr.label && <span className="mt-1 block text-sm font-medium">{pr.label}</span>}
                </li>
              ))}
            </ul>
          )}
          {p.features.length > 0 && (
            <ul className="space-y-2">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2 leading-snug">
                  <Check aria-hidden className="h-5 w-5 shrink-0 text-[#1c49c2] dark:text-sky-300" strokeWidth={2.6} /> <span>{f}</span>
                </li>
              ))}
            </ul>
          )}
          {p.images.slice(1).map((im) => (
            <img key={im.src} src={im.src} alt={im.alt} loading="lazy" className="max-h-44 w-full rounded-lg bg-neutral-100 object-contain" />
          ))}
          {p.imagesCaption && p.images.length > 1 && <p className="text-sm text-slate-600 dark:text-slate-300">{p.imagesCaption}</p>}
          {p.note && <p className="text-sm text-slate-600 dark:text-slate-300">{p.note}</p>}
          <WhatsAppButton s={s} pathname={pathname} message={p.message} label="Ask on WhatsApp" />
          <button
            type="button"
            onClick={() => showDetails(false)}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border-2 border-current text-base font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#1c49c2] lg:hidden"
          >
            <ArrowUp aria-hidden className="h-5 w-5" /> Back to the cube
          </button>
        </div>
      </div>
    </section>
  );
}

function PriceText({ amount }: { amount: string }) {
  return <span className="whitespace-nowrap text-[26px] font-bold leading-none tracking-tight text-[#1c49c2] dark:text-sky-300">{amount}</span>;
}
