import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { ProductCube, productList } from "@/components/sponsored/ProductCube";
import { CallButton, WhatsAppButton } from "@/components/sponsored/SponsorButtons";
import { fetchLiveSponsor, getSponsorBySlug, recordSponsorClick, takeCardTap, type Sponsor } from "@/data/sponsors";
import NotFound from "../NotFound";

// Landing page for a paid sponsor (src/data/sponsors.ts). Labelled "Sponsored",
// noindex (kept out of Google results and the sitemap), outside links marked
// rel="sponsored". One route per sponsor is generated in routes.tsx.
// Kept short on purpose (owner, 25 Dec 2026, design "H4"): the service and its buttons,
// the product cube, then everything else behind a tap.
// First paint = the copy baked at build (same on server and browser, so hydration
// matches); then the live row replaces it, so the owner's edits show at once.
export default function SponsorPage() {
  const { pathname } = useLocation();
  const slug = pathname.replace(/^\/sponsored\//, "").replace(/\/$/, "");
  const [sponsor, setSponsor] = useState<Sponsor | null | undefined>(() => getSponsorBySlug(slug));

  useEffect(() => {
    let alive = true;
    fetchLiveSponsor(slug).then((live) => {
      if (alive && live !== undefined) setSponsor(live); // undefined = couldn't check: keep the baked copy
    });
    return () => { alive = false; };
  }, [slug]);

  // Opened by tapping a "Sponsored" card: count that tap now (see noteCardTap).
  useEffect(() => {
    const from = takeCardTap(slug);
    if (from) recordSponsorClick(slug, "card", from);
  }, [slug]);

  if (!sponsor) return <NotFound />;
  const s = sponsor;
  const products = productList(s);
  // "Unlock your phone. Use any network." -> second sentence on its own coloured line.
  const [, first, second] = s.headline.match(/^(.+?[.!?])\s+(.+)$/) || [null, s.headline, ""];

  return (
    <Layout>
      <SEOHead
        title={`${s.name} (Sponsored)`}
        description={`${s.name}: ${s.cardText} Contact on WhatsApp or call ${s.phoneDisplay}.`}
        canonical={pathname}
        image={s.shareImage || s.heroImage}
        imageAlt={`${s.name} — ${s.tagline}`}
        noindex
      />
      <div className="bg-[#e3e7ef] text-[#0c1020] dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-[1152px] px-4 pb-7">
          <p className="py-3">
            <span className="inline-block rounded border border-slate-500 px-2 py-1 text-[13px] font-semibold leading-tight">Sponsored: {s.name}</span>
          </p>

          <section className={`grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-3xl bg-[#0c1020] text-white dark:ring-1 dark:ring-white/10 ${s.heroImage ? "lg:grid-cols-[1fr_1.05fr]" : ""}`}>
            {s.heroImage && (
              <img
                src={s.heroImage}
                alt={s.heroImageAlt}
                width={1280}
                height={952}
                {...{ fetchpriority: "high" }}
                className="h-[270px] w-full object-cover object-[center_34%] sm:h-[380px] lg:order-2 lg:h-full"
              />
            )}
            <div className="flex flex-col gap-3.5 p-[18px] sm:p-8 xl:p-9">
              <h1 className="text-[32px] font-bold leading-none tracking-[-0.035em] sm:text-[44px] lg:text-[50px]">
                {first}{second && <> <span className="block text-[#c8ff4d]">{second}</span></>}
              </h1>
              <p className="text-lg leading-normal text-slate-200">{s.intro}</p>
              {s.highlights?.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {s.highlights.map((h) => (
                    <li key={h} className="inline-flex items-center gap-1.5 rounded-full border border-[#4a5475] py-1.5 pl-2.5 pr-3 text-[15px] font-semibold">
                      <Check aria-hidden className="h-[17px] w-[17px]" strokeWidth={3} /> {h}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <WhatsAppButton s={s} pathname={pathname} label={s.whatsappLabel || "Chat on WhatsApp"} />
                <CallButton s={s} pathname={pathname} />
              </div>
            </div>
          </section>

          <ProductCube s={s} products={products} pathname={pathname} />

          <section className="pt-9 md:pt-14">
            <h2 className="mb-3.5 text-2xl font-bold leading-tight tracking-tight">{s.moreTitle || `More about ${s.name}`}</h2>
            <div className="border-b border-slate-400/70 dark:border-slate-700">
              {s.services?.length > 0 && (
                <More title={s.servicesTitle || "What do they offer?"}>
                  <Points rows={s.services.map((v) => ({ title: v.title, note: v.detail, text: v.description }))} />
                </More>
              )}
              {s.audience?.text && <More title={s.audience.title || "Who is it for?"}><p>{s.audience.text}</p></More>}
              {s.steps?.length > 0 && (
                <More title="How does it work?">
                  <Points rows={s.steps.map((v, i) => ({ title: `${i + 1}. ${v.title}`, text: v.detail }))} />
                </More>
              )}
              {s.reasons?.length > 0 && (
                <More title={`Why ${s.name}?`}>
                  <Points rows={s.reasons.map((v) => ({ title: v.title, text: v.detail }))} />
                </More>
              )}
              {s.faqs?.length > 0 && (
                <More title="Questions people ask">
                  <Points rows={s.faqs.map((v) => ({ title: v.q, text: v.a }))} />
                </More>
              )}
            </div>
          </section>

          {s.socialHandle && (
            <p className="pt-6">
              Also on {s.socialNetworks || "social media"}: <strong>{s.socialHandle}</strong>
            </p>
          )}
          <p className="pt-6 text-sm leading-normal text-slate-600 dark:text-slate-400">
            <strong className="text-[#0c1020] dark:text-slate-200">Advertisement.</strong> TechTrendi does not provide this service
            {products.length > 0 && " or sell these products"}. Please deal directly with {s.name}. Only unlock a phone that you own.
          </p>
        </div>
      </div>
    </Layout>
  );
}

// Plain <details>: opens without JavaScript, and the text is in the page either way.
function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-slate-400/70 dark:border-slate-700">
      <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-[#1c49c2] transition-transform group-open:rotate-180 dark:text-sky-300" />
      </summary>
      <div className="max-w-3xl pb-5 leading-relaxed text-slate-700 dark:text-slate-300">{children}</div>
    </details>
  );
}

function Points({ rows }: { rows: { title: string; note?: string; text: string }[] }) {
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.title}>
          <strong className="block text-[#0c1020] dark:text-slate-100">{r.title}</strong>
          {r.note && <span className="block text-sm font-medium">{r.note}</span>}
          {r.text}
        </li>
      ))}
    </ul>
  );
}
