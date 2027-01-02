import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ChevronDown, User, LogOut, Crown, Settings, Shield, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { SearchButton } from "@/components/ui/search-modal";
import { ThemeToggleSimple as ThemeToggle } from "@/components/ui/theme-toggle";
import { DesktopMenu, PHONE_ROWS, PhonePanel, SITE_NAV, type NavKey } from "@/components/layout/SiteMenus";
import { HeroStylePicker } from "@/components/layout/HeroStylePicker";
import { DIGITAL_GHANA_ON } from "@/config/digitalGhana";
import { openPreferences } from "@/lib/motionPolicy";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Site-wide header. Menu (owner, 10 Dec 2026): Guides · Online Safety · Tools · Data & Deals · Jobs,
// with the dropdowns from src/components/layout/SiteMenus.tsx. Events, DigiStore, LOL.exe and the
// smaller topic pages (Gaming, Health Tech, …) are linked from the footer on every page.
// Height stays h-16 / md:h-20: Layout.tsx pads every page by that much (pt-16 md:pt-20).

// The last two dropdowns open towards the left so they never run off the right edge of the screen.
const OPENS_LEFT: NavKey[] = ["deals", "jobs"];

export function Header() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<NavKey | null>(null);
  // Phone menu (owner, 12 Dec 2026, design Q04): which card shows above the floating bar.
  const [phoneSel, setPhoneSel] = useState<NavKey | "account">("guides");
  const location = useLocation();
  const navigate = useNavigate();
  const { user, subscription, signOut } = useAuth();
  const { isAdmin } = useAdminCheck();
  const isHomepage = location.pathname === "/";
  const isOverHero = isHomepage && !isScrolled && !isMobileMenuOpen;
  // Phone homepage (owner, 25 Dec 2026): the big hero search box is right there, so the small search
  // button steps aside until that box has scrolled away under the header. It also gave the logo no
  // room when signed in. Starts true so the first paint already matches.
  // The Digital Ghana hero keeps its search inside a closed panel on phones, so there the button always shows.
  const [heroSearchInView, setHeroSearchInView] = useState(!DIGITAL_GHANA_ON);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isHomepage) return;
    const box = document.getElementById("hero-search");
    if (!box || !("IntersectionObserver" in window)) {
      setHeroSearchInView(false); // no big box to use, so keep the button
      return;
    }
    // 64px = the phone header's height (h-16): behind the header counts as gone.
    const io = new IntersectionObserver((es) => setHeroSearchInView(es[es.length - 1].isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(box);
    return () => io.disconnect();
  }, [isHomepage]);

  // Each time the phone menu opens it shows the section of the page you are on (Guides elsewhere),
  // so there is always a card in view, not just a bar at the bottom of the screen.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const path = location.pathname;
    const here = SITE_NAV.find((i) => path === i.href || path.startsWith(i.href + "/"));
    setPhoneSel(here ? here.key : "guides");
  }, [isMobileMenuOpen, location.pathname]);

  // A new page closes any open menu.
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenMenu(null);
  }, [location.pathname]);

  // Escape closes whichever menu is open.
  useEffect(() => {
    if (!openMenu && !isMobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openMenu, isMobileMenuOpen]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const isActive = (href: string) => location.pathname === href || location.pathname.startsWith(href + "/");

  return (
    <header
      className={cn(
        // While the phone menu is open the header sits one level above the round AI chat button
        // (z-50, later in the page), so the button can never cover menu links (owner, 5 Dec 2026).
        "fixed top-0 left-0 right-0 transition-all duration-300",
        isMobileMenuOpen ? "z-[60]" : "z-50",
        isOverHero ? "bg-transparent border-b border-transparent" : "glass-nav shadow-glass border-b border-white/10"
      )}
    >
      <div className="container mx-auto">
        <nav className="flex items-center justify-between gap-3 h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-0.5 group">
            <img
              src="/logo-t-sm.png"
              alt=""
              width={146}
              height={144}
              className="h-12 w-auto group-hover:scale-105 transition-transform duration-300"
            />
            <div className="flex flex-col leading-tight">
              <span className={`text-xl font-bold ${isOverHero ? "text-white" : "text-foreground"}`}>
                Tech<span className={isOverHero ? "text-purple-400" : "text-gradient"}>Trendi</span>
              </span>
              <span className={`flex items-center gap-1 whitespace-nowrap text-[9px] md:text-[10px] font-medium tracking-wide uppercase ${isOverHero ? "text-white/70" : "text-muted-foreground"}`}>
                Ghana's Tech Hub
                {/* One SVG for both breakpoints. Mobile used a 🇬🇭 emoji,
                    which Windows cannot render — it showed as the letters
                    "GH" next to the logo. */}
                <GhanaFlag className="inline-block w-3 h-2 md:w-3.5 md:h-2.5 rounded-sm border border-current/20" />
              </span>
            </div>
          </Link>

          {/* Desktop menu (1280px and wider, as before: below that the five items do not fit on one line
              beside the search box): hover or keyboard focus opens a dropdown */}
          <div className="hidden xl:flex items-center gap-0.5">
            {SITE_NAV.map((item) => (
              <div
                key={item.key}
                className="relative"
                onMouseEnter={() => item.hasMenu && setOpenMenu(item.key)}
                onMouseLeave={() => setOpenMenu(null)}
                onFocus={() => item.hasMenu && setOpenMenu(item.key)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpenMenu(null);
                }}
              >
                <Link
                  to={item.href}
                  aria-haspopup={item.hasMenu ? "true" : undefined}
                  aria-expanded={item.hasMenu ? openMenu === item.key : undefined}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap px-2.5 xl:px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                    isActive(item.href)
                      ? isOverHero ? "text-white bg-white/20 shadow-sm" : "text-primary bg-primary/10 shadow-sm"
                      : isOverHero ? "text-white/85 hover:text-white hover:bg-white/10" : "text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5"
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0 text-amber-500" />
                  {item.label}
                  {item.isLive && (
                    <span className="ml-0.5 px-1.5 py-0.5 text-[9px] leading-none font-bold rounded-full bg-red-500 text-white">
                      LIVE
                    </span>
                  )}
                  {item.hasMenu && (
                    <ChevronDown className={cn("w-3.5 h-3.5 opacity-60 transition-transform duration-200", openMenu === item.key && "rotate-180")} />
                  )}
                </Link>

                {item.hasMenu && openMenu === item.key && (
                  <div className={cn("absolute top-full pt-2 z-50", OPENS_LEFT.includes(item.key) ? "right-0" : "left-0")}>
                    <DesktopMenu navKey={item.key} onPick={() => setOpenMenu(null)} />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Right Side Actions */}
          <div className={cn("flex items-center gap-2 shrink-0", DIGITAL_GHANA_ON && isHomepage && "max-[359px]:gap-0 max-[359px]:-mr-4")}>
            <SearchButton className={cn("flex", isHomepage && heroSearchInView && "max-md:hidden")} isOverHero={isOverHero} />

            <ThemeToggle className={isOverHero ? "text-white hover:text-white/80 hover:bg-white/10" : ""} />

            {user ? (
              // The account menu opens in a layer of its own (z-50), which the open phone menu (z-60)
              // would cover, so opening it closes the phone menu first (Codex P2, #94).
              // Not on phones (owner, 25 Dec 2026): with it, the search button ran over the logo. The
              // phone menu's "Account" card holds the same links, so keep the two lists in step.
              <DropdownMenu onOpenChange={(open) => { if (open) setIsMobileMenuOpen(false); }}>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Your account"
                    className="flex max-md:hidden items-center gap-2 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5 transition-all duration-200"
                  >
                    <div className="relative w-9 h-9 rounded-full bg-gradient-primary flex items-center justify-center shadow-sm">
                      <span className="text-primary-foreground text-sm font-semibold">
                        {user.email?.charAt(0).toUpperCase()}
                      </span>
                      {subscription.subscribed && (
                        <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-accent flex items-center justify-center shadow-sm">
                          <Crown className="w-2.5 h-2.5 text-white" />
                        </div>
                      )}
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60 glass-strong rounded-2xl border border-white/20 dark:border-white/10 p-2">
                  <div className="px-3 py-3 mb-1">
                    <p className="text-sm font-semibold text-foreground truncate">{user.email}</p>
                    {subscription.subscribed ? (
                      <p className="text-xs text-gradient-accent font-medium flex items-center gap-1 mt-1">
                        <Crown className="w-3 h-3" /> Premium Member
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-1">Free Plan</p>
                    )}
                  </div>
                  <DropdownMenuSeparator className="bg-border/50" />
                  <DropdownMenuItem asChild className="rounded-xl py-2.5 focus:bg-primary/5">
                    <Link to="/dashboard" className="cursor-pointer">
                      <LayoutDashboard className="w-4 h-4 mr-2" />
                      My Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl py-2.5 focus:bg-primary/5">
                    <Link to="/profile" className="cursor-pointer">
                      <User className="w-4 h-4 mr-2" />
                      My Profile
                    </Link>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem asChild className="rounded-xl py-2.5 focus:bg-primary/5">
                      <Link to="/admin" className="cursor-pointer">
                        <Shield className="w-4 h-4 mr-2" />
                        Admin Panel
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-border/50" />
                  <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive rounded-xl py-2.5 focus:bg-destructive/5">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button size="sm" asChild className="hidden sm:inline-flex rounded-xl font-semibold">
                <Link to="/auth">Sign In</Link>
              </Button>
            )}

            {/* Phone/tablet menu button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMobileMenuOpen}
              className={`xl:hidden p-2.5 rounded-xl transition-all duration-200 ${isOverHero ? "text-white hover:bg-white/10" : "text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5"}`}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>
      </div>

      {/* Phone/tablet menu (owner, 12 Dec 2026, design Q04 "Floating bar + card"): the page stays in
          view behind a light shade. A floating bar at the bottom holds the five sections and Sign in
          (Account when signed in); the chosen section's links show in a card just above it. The card
          scrolls on its own if a section is taller than the space left.
          Both sit above the cookie bar while it shows (--cookie-bar-h, set by cookie-consent.tsx) and
          above the phone's home bar (safe area). The height is set from the screen on purpose: the
          header's glass effect (backdrop-filter) makes "fixed" children measure from the header itself,
          so inset/bottom-0 would give a 0px-high panel. */}
      {isMobileMenuOpen && (
        <div className="xl:hidden fixed inset-x-0 top-16 md:top-20 z-40 h-[calc(100dvh-4rem)] md:h-[calc(100dvh-5rem)]">
          <div className="absolute inset-0 bg-black/35" onClick={() => setIsMobileMenuOpen(false)} />
          <div
            className="pointer-events-none absolute inset-0 flex flex-col justify-end gap-2.5 px-2.5 pt-3"
            style={{ paddingBottom: "calc(var(--cookie-bar-h, 0px) + max(12px, env(safe-area-inset-bottom, 0px)))" }}
          >
            <div
              id="phone-nav-card"
              key={phoneSel}
              className="pointer-events-auto w-full max-w-lg mx-auto min-h-0 overflow-y-auto overscroll-contain rounded-[22px] border border-border bg-card shadow-2xl px-4 pt-3.5 pb-1.5 animate-in fade-in slide-in-from-bottom-2 duration-200"
            >
              {phoneSel === "account" && user ? (
                <div className="space-y-2 pb-2">
                  <div className="flex items-center gap-3 px-1 py-1.5">
                    <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-primary to-violet-600 flex items-center justify-center shadow-sm">
                      <span className="text-white text-sm font-semibold">{user.email?.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{user.email}</p>
                      {subscription.subscribed && (
                        <p className="text-xs text-amber-500 font-medium flex items-center gap-1">
                          <Crown className="w-3 h-3" /> Premium
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-xl bg-muted/60 text-[15px] font-semibold text-foreground hover:bg-muted transition-colors"
                      >
                        <Shield className="w-4 h-4" />
                        Admin
                      </Link>
                    )}
                    <Link
                      to="/dashboard"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-xl bg-muted/60 text-[15px] font-semibold text-foreground hover:bg-muted transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      Dashboard
                    </Link>
                    <Link
                      to="/profile"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-xl bg-muted/60 text-[15px] font-semibold text-foreground hover:bg-muted transition-colors",
                        isAdmin && "col-span-2"
                      )}
                    >
                      <User className="w-4 h-4" />
                      My Profile
                    </Link>
                  </div>
                  <button
                    onClick={() => { handleSignOut(); setIsMobileMenuOpen(false); }}
                    className="w-full min-h-[46px] px-3 rounded-xl text-[15px] text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors text-center"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                SITE_NAV.filter((item) => item.key === phoneSel).map((item) => (
                  <div key={item.key}>
                    <p className={cn("flex items-center gap-2 text-lg font-extrabold leading-tight", isActive(item.href) ? "text-primary" : "text-foreground")}>
                      {item.label}
                      {item.isLive && (
                        <span className="px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-red-600 text-white">LIVE</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{PHONE_ROWS[item.key].line}</p>
                    <div className="mt-1">
                      <PhonePanel navKey={item.key} onPick={() => setIsMobileMenuOpen(false)} />
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pointer-events-auto shrink-0 w-full max-w-lg mx-auto rounded-[22px] border border-border bg-card shadow-2xl px-4 py-1 divide-y divide-border">
              {DIGITAL_GHANA_ON && isHomepage && <HeroStylePicker onPick={() => setIsMobileMenuOpen(false)} />}
              <button
                type="button"
                onClick={() => { setIsMobileMenuOpen(false); requestAnimationFrame(openPreferences); }}
                className="flex w-full items-center gap-3 min-h-[44px] px-1 text-[15px] font-semibold text-foreground"
              >
                <Settings className="w-[18px] h-[18px] shrink-0 text-violet-600 dark:text-violet-400" aria-hidden="true" />
                Preferences
              </button>
            </div>

            <nav
              aria-label="Menu"
              className="pointer-events-auto shrink-0 w-full max-w-lg mx-auto flex gap-0.5 p-1.5 rounded-3xl border border-border bg-card shadow-2xl"
            >
              {SITE_NAV.map((item) => {
                const on = phoneSel === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setPhoneSel(item.key)}
                    aria-expanded={on}
                    aria-controls={on ? "phone-nav-card" : undefined}
                    className={cn(
                      "flex-1 min-w-0 flex flex-col items-center justify-center gap-1 min-h-[58px] px-0.5 py-1.5 rounded-2xl transition-colors",
                      on ? PHONE_ROWS[item.key].tile : "text-muted-foreground hover:bg-muted/60"
                    )}
                  >
                    <item.icon className="w-[21px] h-[21px] shrink-0" />
                    <span className={cn("text-[10px] leading-[1.1] font-extrabold text-center", !on && "text-foreground/75")}>{item.label}</span>
                  </button>
                );
              })}
              {user ? (
                <button
                  type="button"
                  onClick={() => setPhoneSel("account")}
                  aria-expanded={phoneSel === "account"}
                  aria-controls={phoneSel === "account" ? "phone-nav-card" : undefined}
                  className={cn(
                    "flex-1 min-w-0 flex flex-col items-center justify-center gap-1 min-h-[58px] px-0.5 py-1.5 rounded-2xl transition-colors",
                    phoneSel === "account" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60"
                  )}
                >
                  <span className="w-[22px] h-[22px] shrink-0 rounded-full bg-gradient-to-br from-primary to-violet-600 flex items-center justify-center text-white text-[11px] font-bold">
                    {user.email?.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-[10px] leading-[1.1] font-extrabold text-center">Account</span>
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 min-h-[58px] px-0.5 py-1.5 rounded-2xl text-blue-600 dark:text-amber-400 hover:bg-muted/60 transition-colors"
                >
                  <User className="w-[21px] h-[21px] shrink-0" />
                  <span className="text-[10px] leading-[1.1] font-extrabold text-center">Sign in</span>
                </Link>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
