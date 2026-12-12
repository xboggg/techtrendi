import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, ChevronDown, User, LogOut, Crown, Shield, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { useAuth } from "@/contexts/AuthContext";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { SearchButton } from "@/components/ui/search-modal";
import { ThemeToggleSimple as ThemeToggle } from "@/components/ui/theme-toggle";
import { DesktopMenu, PHONE_ROWS, PhonePanel, SITE_NAV, type NavKey } from "@/components/layout/SiteMenus";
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
  // Phone menu: which of the five rows is open (one at a time; all closed each time the menu opens).
  const [phoneOpen, setPhoneOpen] = useState<NavKey | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, subscription, signOut } = useAuth();
  const { isAdmin } = useAdminCheck();
  const isHomepage = location.pathname === "/";
  const isOverHero = isHomepage && !isScrolled && !isMobileMenuOpen;

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) setPhoneOpen(null);
  }, [isMobileMenuOpen]);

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
          <div className="flex items-center gap-2 shrink-0">
            <SearchButton className="flex" isOverHero={isOverHero} />

            <ThemeToggle className={isOverHero ? "text-white hover:text-white/80 hover:bg-white/10" : ""} />

            {user ? (
              // The account menu opens in a layer of its own (z-50), which the open phone menu (z-60)
              // would cover, so opening it closes the phone menu first (Codex P2, #94).
              <DropdownMenu onOpenChange={(open) => { if (open) setIsMobileMenuOpen(false); }}>
                <DropdownMenuTrigger asChild>
                  <button
                    aria-label="Your account"
                    className="flex items-center gap-2 p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5 transition-all duration-200"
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

      {/* Phone/tablet menu (owner, 12 Dec 2026, board PhoneMenu1): the same five items as big rows, all
          closed, so the whole menu fits one screen. Tapping a row opens its links underneath (one row at a
          time); each section ends with a "See all ..." line (SiteMenus.tsx PhonePanel).
          The height is set from the screen on purpose: the header's glass effect (backdrop-filter) makes
          "fixed" children measure from the header itself, so inset/bottom-0 would give a 0px-high panel. */}
      {isMobileMenuOpen && (
        <div className="xl:hidden fixed inset-x-0 top-16 md:top-20 z-40 h-[calc(100dvh-4rem)] md:h-[calc(100dvh-5rem)]">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative max-h-full overflow-y-auto overscroll-contain bg-background border-t border-border shadow-xl">
            <div className="container max-w-2xl px-3 py-3">
              <div className="rounded-2xl border border-border bg-card overflow-hidden">
                {SITE_NAV.map((item) => {
                  const open = phoneOpen === item.key;
                  const look = PHONE_ROWS[item.key];
                  return (
                    <div key={item.key} className="border-b border-border last:border-b-0">
                      <button
                        type="button"
                        onClick={() => setPhoneOpen(open ? null : item.key)}
                        aria-expanded={open}
                        aria-controls={open ? `phone-nav-${item.key}` : undefined}
                        className="w-full flex items-center gap-3 min-h-[66px] px-3.5 py-2 text-left hover:bg-muted/50 transition-colors"
                      >
                        <span className={cn("w-[42px] h-[42px] shrink-0 rounded-xl flex items-center justify-center", look.tile)}>
                          <item.icon className="w-[21px] h-[21px]" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className={cn("flex items-center gap-2 text-[17px] font-extrabold", isActive(item.href) ? "text-primary" : "text-foreground")}>
                            {item.label}
                            {item.isLive && (
                              <span className="px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-red-600 text-white">LIVE</span>
                            )}
                          </span>
                          <span className="block mt-0.5 text-[13px] leading-snug text-muted-foreground">{look.line}</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "w-[34px] h-[34px] shrink-0 rounded-full flex items-center justify-center transition-colors",
                            open ? look.open : "bg-muted text-muted-foreground"
                          )}
                        >
                          <ChevronDown className={cn("w-[18px] h-[18px] transition-transform", open && "rotate-180")} />
                        </span>
                      </button>
                      {open && (
                        <div id={`phone-nav-${item.key}`} className="pl-[69px] pr-3.5 pb-2">
                          <PhonePanel navKey={item.key} onPick={() => setIsMobileMenuOpen(false)} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="h-4" />

              {/* Account */}
              {user ? (
                <div className="space-y-2 px-1 pb-2">
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-muted/40">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-violet-600 flex items-center justify-center shadow-sm">
                      <span className="text-white text-sm font-semibold">{user.email?.charAt(0).toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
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
                        className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-muted/50 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                      >
                        <Shield className="w-4 h-4" />
                        Admin
                      </Link>
                    )}
                    <Link
                      to="/dashboard"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-muted/50 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      Dashboard
                    </Link>
                  </div>
                  <button
                    onClick={() => { handleSignOut(); setIsMobileMenuOpen(false); }}
                    className="w-full px-3 py-2.5 rounded-xl text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors text-center"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="px-1 pb-3">
                  <Link
                    to="/auth"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center justify-center h-12 rounded-2xl border-[1.5px] border-blue-600 text-blue-600 dark:border-amber-400 dark:text-amber-400 text-base font-extrabold hover:bg-muted transition-colors"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
