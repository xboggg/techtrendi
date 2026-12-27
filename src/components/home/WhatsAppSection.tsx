import { Link } from "react-router-dom";
import { WHATSAPP_CHANNEL_URL } from "@/components/article/WhatsAppChannelCTA";
import { PocketPrinter } from "@/components/interactive/MotionDemos";
import "./whatsapp-printer.css";

// The tiled floor behind the whole section, drawn in perspective (the same floor as the printer's own, spread wide).
const ACROSS = [70, 104, 144, 191, 246, 311, 388, 480];
const DEEP = Array.from({ length: 27 }, (_, i) => -900 + i * 130);

function PrinterFloor() {
  return (
    <div className="wp-floor" aria-hidden="true">
      <svg viewBox="0 0 1600 560" preserveAspectRatio="xMidYMax slice" fill="none" stroke="currentColor">
        {DEEP.map((x) => (
          <path key={x} d={`M${1060 + (x - 800) * 0.42} 0 L${x} 560`} vectorEffect="non-scaling-stroke" />
        ))}
        {ACROSS.map((y) => (
          <path key={y} d={`M0 ${y} L1600 ${y + 62}`} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  );
}

/**
 * Homepage section 6 (Creepy Tech follows it, then the footer): follow TechTrendi on WhatsApp.
 * Design = the Pocket Printer (owner's pick 27 Dec 2026; it replaced the "Stay in touch" phone picture).
 * The printer itself (components/interactive) is the owner's own code: keep every part and movement as supplied.
 * One printer for light and dark, phone and PC. Dark uses the site's normal dark, not navy.
 *
 * Honesty rules for this section (do not loosen):
 *  - The small line under the button says only what WhatsApp channels guarantee: followers' numbers are
 *    hidden, and anyone can leave at any time.
 *  - No "daily"/"weekly"/"every Friday" promises: the channel is posted by hand.
 *  - No follower count. No email box (the newsletter has never sent anything).
 */
export interface LatestRundown {
  title: string;
  slug: string;
}

export function WhatsAppSection({ latest }: { latest?: LatestRundown }) {
  return (
    <section id="whatsapp" aria-labelledby="whatsapp-title" className="wp-section border-t border-slate-200 dark:border-border">
      <PrinterFloor />
      <div className="container py-9 md:py-12">
        <div className="mx-auto grid max-w-6xl justify-items-center gap-x-10 text-center md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:grid-rows-[1fr_auto_auto_1fr] md:justify-items-start md:text-left">
          <div className="md:row-start-2">
            <span className="inline-block rounded-full bg-[#ffe680] px-4 py-1.5 text-[11.5px] font-black uppercase tracking-[.14em] text-[#1a1a1a]">
              The Pocket Printer
            </span>
            <h2 id="whatsapp-title" className="mt-3 text-[34px] font-black leading-[1.05] tracking-[-.03em] text-[#0f1a44] dark:text-foreground md:text-[44px] lg:text-[56px]">
              Print a <br className="hidden md:block" />pocket tip.
            </h2>
            <p className="mt-3 text-[16px] leading-[1.45] text-slate-700 dark:text-muted-foreground md:text-[18px]">
              Get more tech news and guides on WhatsApp.
            </p>
          </div>
          <div className="mt-4 w-full md:col-start-2 md:row-span-4 md:row-start-1 md:mt-0">
            <PocketPrinter />
          </div>
          <div className="mt-5 w-full md:row-start-3 md:mt-6">
            <a
              href={WHATSAPP_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[54px] w-full max-w-[360px] items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-[#007f3f] px-7 text-[17px] font-extrabold text-white shadow-[0_4px_0_#00552a,0_10px_18px_rgba(0,85,42,.22)] transition-colors hover:bg-[#006b35] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007f3f] focus-visible:ring-offset-2 md:w-auto"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              Follow on WhatsApp
            </a>
            <p className="mt-3.5 text-[13px] font-semibold text-slate-700 dark:text-muted-foreground">Your number stays hidden · Leave any time</p>
            {latest && (
              <p className="mt-1 text-[13px] text-slate-700 dark:text-muted-foreground">
                Latest Rundown:{" "}
                <Link to={`/news/${latest.slug}`} className="font-semibold leading-[1.9] text-slate-900 underline underline-offset-4 dark:text-foreground">
                  {latest.title.replace(/^The Rundown\s*[-–—:·]\s*/i, "")}
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default WhatsAppSection;
