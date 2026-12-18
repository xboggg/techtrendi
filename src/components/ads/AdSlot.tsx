import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { AD_SLOTS, isOwnerAdOptOut, isValidAdSlotId } from '@/config/adSlots';

// Ad slot sizes following Google AdSense standards
type AdSize =
  | 'responsive'
  | 'leaderboard'     // 728x90
  | 'banner'          // 468x60
  | 'half-banner'     // 234x60
  | 'large-rectangle' // 336x280
  | 'medium-rectangle'// 300x250
  | 'half-page'       // 300x600
  | 'square'          // 250x250
  | 'small-square'    // 200x200
  | 'skyscraper'      // 120x600
  | 'wide-skyscraper' // 160x600
  | 'mobile-banner'   // 320x50
  | 'large-mobile'    // 320x100
  | 'in-article'      // Responsive in-article
  | 'in-feed';        // Responsive in-feed

interface AdSlotProps {
  slotId: string;
  size?: AdSize;
  format?: 'auto' | 'fluid' | 'rectangle' | 'vertical' | 'horizontal';
  layout?: string;
  className?: string;
  testMode?: boolean;
  lazyLoad?: boolean;
  /** Hide the whole box when Google has no ad for it. Default: lazy ads only. */
  hideWhenUnfilled?: boolean;
}

const AD_SIZES: Record<AdSize, { width: number | 'auto'; height: number | 'auto'; minHeight: number }> = {
  responsive: { width: 'auto', height: 'auto', minHeight: 100 },
  leaderboard: { width: 728, height: 90, minHeight: 90 },
  banner: { width: 468, height: 60, minHeight: 60 },
  'half-banner': { width: 234, height: 60, minHeight: 60 },
  'large-rectangle': { width: 336, height: 280, minHeight: 280 },
  'medium-rectangle': { width: 300, height: 250, minHeight: 250 },
  'half-page': { width: 300, height: 600, minHeight: 600 },
  square: { width: 250, height: 250, minHeight: 250 },
  'small-square': { width: 200, height: 200, minHeight: 200 },
  skyscraper: { width: 120, height: 600, minHeight: 600 },
  'wide-skyscraper': { width: 160, height: 600, minHeight: 600 },
  'mobile-banner': { width: 320, height: 50, minHeight: 50 },
  'large-mobile': { width: 320, height: 100, minHeight: 100 },
  'in-article': { width: 'auto', height: 'auto', minHeight: 250 },
  'in-feed': { width: 'auto', height: 'auto', minHeight: 120 },
};

// When Google has no ad for a box, the whole box (label included) is hidden instead of leaving an
// empty "Advertisement" gap. Used for lazy ads (far down the page) and the sidebar ad (last thing in
// its column, so nothing moves). Uses CSS :has(); older browsers simply keep the box as before.
// Not used for the top ad, where hiding it would make the article jump.
const COLLAPSE_WHEN_UNFILLED = '[&:has(ins[data-ad-status=unfilled])]:hidden';

// Placeholder component for development/preview
function AdPlaceholder({ size, slotId }: { size: AdSize; slotId: string }) {
  const dimensions = AD_SIZES[size];

  return (
    <div
      className="bg-muted/50 border-2 border-dashed border-muted-foreground/20 rounded-lg flex items-center justify-center text-muted-foreground/50 text-sm"
      style={{
        width: dimensions.width === 'auto' ? '100%' : dimensions.width,
        height: dimensions.height === 'auto' ? dimensions.minHeight : dimensions.height,
        minHeight: dimensions.minHeight,
      }}
    >
      <div className="text-center p-4">
        <p className="font-medium">Ad Space</p>
        <p className="text-xs">{size} ({slotId || 'unconfigured'})</p>
      </div>
    </div>
  );
}

export function AdSlot({
  slotId,
  size = 'responsive',
  format = 'auto',
  layout,
  className = '',
  testMode = false,
  lazyLoad = true,
  hideWhenUnfilled = lazyLoad,
}: AdSlotProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const pushedRef = useRef(false);
  const [isVisible, setIsVisible] = useState(!lazyLoad);
  const [mounted, setMounted] = useState(false);
  // True once the ad box has real width on screen. A box inside something hidden on this
  // screen size (e.g. the article sidebar on phones) has width 0, and asking Google to fill it
  // throws "TagError" and wastes the request. Waiting also matters because push({}) fills the
  // FIRST empty <ins> on the page, so a hidden empty one would block the next real ad.
  const [hasRoom, setHasRoom] = useState(false);
  const { subscription } = useAuth();
  const { pathname } = useLocation();

  const isDev = testMode || import.meta.env.DEV;
  const hasValidSlot = isValidAdSlotId(slotId);
  const isAdFreeRoute = pathname.startsWith('/sponsored/') || pathname.startsWith('/s/');
  const isLiveHost = typeof window !== 'undefined' && window.location.hostname === 'techtrendi.com';
  const disabled = subscription.subscribed || isAdFreeRoute || (!isDev && (!hasValidSlot || !isLiveHost || isOwnerAdOptOut()));

  useEffect(() => {
    setMounted(true);
  }, []);

  // Wait until the ad box is actually shown with some width (it may appear later, e.g. when a
  // tablet is turned sideways and the sidebar shows up).
  useEffect(() => {
    if (!mounted || disabled || isDev || hasRoom) return;
    const el = adRef.current;
    if (!el) return;
    if (el.offsetWidth > 0) {
      setHasRoom(true);
      return;
    }
    if (typeof ResizeObserver === 'undefined') {
      setHasRoom(true); // very old browser: keep the previous behaviour
      return;
    }
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth > 0) {
        setHasRoom(true);
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted, disabled, isDev, hasRoom]);

  // Lazy loading with Intersection Observer.
  // Must wait for `mounted`: before that the component renders nothing, so adRef is empty and
  // there is nothing to watch (this effect used to run only then and never again).
  useEffect(() => {
    if (!mounted || disabled || !lazyLoad || isVisible) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    if (adRef.current) {
      observer.observe(adRef.current);
    }

    return () => observer.disconnect();
  }, [mounted, disabled, lazyLoad, isVisible]);

  // Queue AdSense fill once visible (push works both before and after adsbygoogle.js finishes booting)
  useEffect(() => {
    if (!mounted || disabled || !isVisible || !hasRoom || isDev || pushedRef.current) return;

    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
      pushedRef.current = true;
    } catch (error) {
      console.error('AdSense error:', error);
    }
  }, [mounted, disabled, isVisible, hasRoom, isDev]);

  if (!mounted || disabled) {
    return null;
  }

  const dimensions = AD_SIZES[size];

  // Development/test mode - show placeholder only in dev
  if (isDev) {
    return (
      <div ref={adRef} className={`ad-container ${className}`}>
        <AdPlaceholder size={size} slotId={slotId} />
      </div>
    );
  }

  return (
    <div
      ref={adRef}
      className={`ad-container overflow-hidden ${hideWhenUnfilled ? COLLAPSE_WHEN_UNFILLED : ''} ${className}`}
      style={{ minHeight: dimensions.minHeight }}
    >
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 text-center mb-1">
        Advertisement
      </p>
      {mounted && isVisible && hasRoom && (
        <ins
          className="adsbygoogle"
          style={{
            display: 'block',
            textAlign: layout === 'in-article' ? 'center' : undefined,
            width: dimensions.width === 'auto' ? '100%' : dimensions.width,
            height: dimensions.height === 'auto' ? 'auto' : dimensions.height,
          }}
          data-ad-client="ca-pub-3437377907350211"
          data-ad-slot={slotId}
          data-ad-format={format}
          data-ad-layout={layout}
          data-full-width-responsive={size === 'responsive' || size === 'in-article' ? 'true' : 'false'}
        />
      )}
    </div>
  );
}

// Pre-configured ad components for common placements
export function HeaderAd({ className = '', slotId = AD_SLOTS.articleTop }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="responsive"
      format="auto"
      className={`my-6 ${className}`}
      lazyLoad={false}
    />
  );
}

export function SidebarAd({
  className = '',
  slotId = AD_SLOTS.articleSidebar,
  size = 'half-page',
}: {
  className?: string;
  slotId?: string;
  size?: 'medium-rectangle' | 'half-page' | 'responsive';
}) {
  return (
    <AdSlot
      slotId={slotId}
      size={size}
      format="auto"
      className={className}
      lazyLoad={false}
      hideWhenUnfilled
    />
  );
}

export function InArticleAd({ className = '', slotId = AD_SLOTS.articleInContent }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="in-article"
      format="fluid"
      layout="in-article"
      className={`my-8 ${className}`}
    />
  );
}

export function InFeedAd({ className = '', slotId = AD_SLOTS.articleInContent }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="in-feed"
      format="fluid"
      className={className}
    />
  );
}

export function ToolBottomAd({ className = '', slotId = AD_SLOTS.toolBottom }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="responsive"
      format="auto"
      className={`max-w-4xl mx-auto my-8 px-4 ${className}`}
    />
  );
}

export function FooterAd({ className = '', slotId = AD_SLOTS.toolBottom }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="leaderboard"
      className={`hidden md:block mx-auto ${className}`}
    />
  );
}

export function MobileBannerAd({ className = '', slotId = AD_SLOTS.toolBottom }: { className?: string; slotId?: string }) {
  return (
    <AdSlot
      slotId={slotId}
      size="mobile-banner"
      className={`md:hidden mx-auto ${className}`}
    />
  );
}

export default AdSlot;
