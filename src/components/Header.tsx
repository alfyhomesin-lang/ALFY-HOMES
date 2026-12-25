import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Compass,
  LayoutGrid,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  MEDIA_ASSETS,
  type CollectionFilters,
  type CustomerSession,
  type PageRoute,
} from '../types';
import { BoutiqueBagIcon } from './BoutiqueBagIcon';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  onBrowseWithFilters: (partial: Partial<CollectionFilters>) => void;
  onOpenGeneralEnquiry?: () => void;
  cartCount: number;
  visitCount?: number;
  myRoomsCount?: number;
  session: CustomerSession | null;
  searchValue?: string;
}

const DESKTOP_NAV: { route: PageRoute; label: string }[] = [
  { route: 'finder', label: 'Find Fabric' },
  { route: 'collection', label: 'Browse' },
  { route: 'wishlist', label: 'My Rooms' },
  { route: 'cart', label: 'Cart' },
];

const MEGA_USAGE: { label: string; filter: Partial<CollectionFilters> }[] = [
  { label: 'All Furnishing Fabrics', filter: {} },
  { label: 'Curtains', filter: { usage: 'curtains' } },
  { label: 'Sheers', filter: { usage: 'sheers' } },
  { label: 'Upholstery', filter: { usage: 'upholstery' } },
  { label: 'Light Upholstery', filter: { usage: 'light-upholstery' } },
];

const MEGA_TYPES: { label: string; filter: Partial<CollectionFilters> }[] = [
  { label: 'Linen', filter: { material: 'linen' } },
  { label: 'Velvet', filter: { material: 'velvet' } },
  { label: 'Bouclé', filter: { material: 'boucle' } },
  { label: 'Suede', filter: { material: 'suede' } },
  { label: 'Leather & PU', filter: { material: 'leather' } },
  { label: 'Chenille', filter: { material: 'chenille' } },
  { label: 'Jacquard', filter: { material: 'jacquard' } },
  { label: 'Cotton & Blends', filter: { material: 'cotton' } },
];

const MEGA_DESIGNS: { label: string; filter: Partial<CollectionFilters> }[] = [
  { label: 'Plain & Solids', filter: { pattern: 'plain' } },
  { label: 'Stripes', filter: { pattern: 'stripes' } },
  { label: 'Floral & Botanical', filter: { pattern: 'floral' } },
  { label: 'Ikat', filter: { pattern: 'ikat' } },
  { label: 'Bukhara', filter: { pattern: 'bukhara' } },
  { label: 'Geometric', filter: { pattern: 'geometric' } },
  { label: 'Embroidery', filter: { technique: 'embroidered' } },
  { label: 'Printed', filter: { technique: 'printed' } },
];

const MEGA_COLOURS: {
  label: string;
  swatch: string;
  filter: Partial<CollectionFilters>;
}[] = [
  { label: 'Ivory', swatch: '#F7F2EA', filter: { colourFamily: 'ivory' } },
  { label: 'Sand', swatch: '#CBBFA8', filter: { colourFamily: 'neutral' } },
  { label: 'Stone Grey', swatch: '#92908A', filter: { colourFamily: 'grey' } },
  { label: 'Cobalt', swatch: '#2D4159', filter: { colourFamily: 'blue' } },
  { label: 'Olive', swatch: '#59634D', filter: { colourFamily: 'green' } },
  { label: 'Terracotta', swatch: '#9E5B44', filter: { colourFamily: 'earth' } },
  { label: 'Rosewood', swatch: '#9C7373', filter: { colourFamily: 'rose' } },
  { label: 'Ochre', swatch: '#B08D57', filter: { colourFamily: 'gold' } },
];

export function Header({
  currentRoute,
  onNavigate,
  onBrowseWithFilters,
  onOpenGeneralEnquiry,
  cartCount,
  visitCount = 0,
  myRoomsCount = 0,
  session,
  searchValue = '',
}: HeaderProps) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchValue);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSearchQuery(searchValue);
  }, [searchValue]);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openMega = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMegaOpen(true);
  };

  const scheduleCloseMega = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setMegaOpen(false), 140);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    setMegaOpen(false);
    setMobileMenuOpen(false);
    onBrowseWithFilters(cleaned ? { search: cleaned } : {});
  };

  const handleNavClick = (route: PageRoute) => {
    setMegaOpen(false);
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  const handleFilterClick = (partial: Partial<CollectionFilters>) => {
    setMegaOpen(false);
    setMobileMenuOpen(false);
    onBrowseWithFilters(partial);
  };

  const accountLabel = session
    ? session.name.trim().split(/\s+/)[0] || 'Account'
    : 'Sign in';

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b border-transparent backdrop-blur-md transition-colors duration-300 ${
          isScrolled
            ? 'bg-[#2B2B2B]/98 text-[#F7F2EA] shadow-[0_8px_28px_rgba(0,0,0,0.22)]'
            : 'bg-[#F7F2EA]/95 text-[#2B2B2B]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-[60px] sm:h-20 flex items-center justify-between gap-3 xl:gap-5">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center text-left cursor-pointer group py-1 shrink-0 border-0 outline-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#B08D57]/60"
            aria-label="ALFY HOMES Home"
          >
            <BrandLogo
              tone={isScrolled ? 'light' : 'dark'}
              variant="horizontal"
              alt="ALFY HOMES"
              className="h-10 sm:h-12 w-auto shrink-0 transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </button>

          {/* Desktop Navigation: Find Fabric, Browse, My Rooms, Cart */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-4 xl:gap-6 shrink-0"
          >
            {DESKTOP_NAV.map((item) => {
              const isBrowse = item.route === 'collection';
              const active =
                currentRoute === item.route ||
                (isBrowse && currentRoute === 'fabric');
              const countBadge =
                item.route === 'cart' && cartCount > 0
                  ? cartCount
                  : item.route === 'wishlist' && myRoomsCount > 0
                    ? myRoomsCount
                    : null;

              if (isBrowse) {
                return (
                  <div
                    key={item.route}
                    onMouseEnter={openMega}
                    onMouseLeave={scheduleCloseMega}
                    className="relative flex items-center"
                  >
                    <button
                      type="button"
                      aria-expanded={megaOpen}
                      onClick={() => handleNavClick('collection')}
                      className={`inline-flex items-center gap-1 py-2 text-[11.5px] xl:text-[12px] tracking-[0.06em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b focus:outline-none ${
                        active || megaOpen
                          ? isScrolled
                            ? 'border-[#B08D57] text-[#F7F2EA] font-semibold'
                            : 'border-[#B08D57] text-[#2B2B2B] font-semibold'
                          : isScrolled
                            ? 'border-transparent text-[#F7F2EA]/80 hover:text-[#F7F2EA]'
                            : 'border-transparent text-[#5C5852] hover:text-[#2B2B2B]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown className="w-3 h-3 opacity-70" />
                    </button>
                  </div>
                );
              }

              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`inline-flex items-center gap-1.5 py-2 text-[11.5px] xl:text-[12px] tracking-[0.06em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b focus:outline-none ${
                    active
                      ? isScrolled
                        ? 'border-[#B08D57] text-[#F7F2EA] font-semibold'
                        : 'border-[#B08D57] text-[#2B2B2B] font-semibold'
                      : isScrolled
                        ? 'border-transparent text-[#F7F2EA]/80 hover:text-[#F7F2EA]'
                        : 'border-transparent text-[#5C5852] hover:text-[#2B2B2B]'
                  }`}
                >
                  <span>{item.label}</span>
                  {countBadge !== null && (
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 leading-none transition-colors ${
                        isScrolled
                          ? 'bg-[#F7F2EA] text-[#2B2B2B]'
                          : 'bg-[#2B2B2B] text-[#F7F2EA]'
                      }`}
                    >
                      {countBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Desktop Always-Visible Search + Book consultancy (Wine) + Small Account Link */}
          <div className="hidden lg:flex items-center gap-2.5 xl:gap-3.5 flex-1 justify-end min-w-0">
            <form
              onSubmit={submitSearch}
              role="search"
              className={`flex items-center flex-1 max-w-[210px] xl:max-w-[280px] border transition-colors min-w-0 ${
                isScrolled
                  ? 'border-[#F7F2EA]/25 bg-[#F7F2EA]/10 focus-within:border-[#B08D57]'
                  : 'border-[#D9D1C4] bg-[#FBF8F3] focus-within:border-[#2B2B2B]'
              }`}
            >
              <Search
                className={`w-3.5 h-3.5 ml-2.5 shrink-0 transition-colors ${
                  isScrolled ? 'text-[#F7F2EA]/65' : 'text-[#5C5852]'
                }`}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search fabrics"
                placeholder="Search fabric, weave, colour..."
                className={`flex-1 min-w-0 bg-transparent px-2 py-2 text-xs outline-none transition-colors ${
                  isScrolled
                    ? 'text-[#F7F2EA] placeholder:text-[#F7F2EA]/55'
                    : 'text-[#2B2B2B] placeholder:text-[#5C5852]/80'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    if (currentRoute === 'collection') {
                      onBrowseWithFilters({});
                    }
                  }}
                  aria-label="Clear search"
                  className={`px-1 cursor-pointer transition-colors ${
                    isScrolled
                      ? 'text-[#F7F2EA]/70 hover:text-[#F7F2EA]'
                      : 'text-[#5C5852] hover:text-[#2B2B2B]'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className={`px-2.5 py-2 text-[10px] font-mono tracking-[0.1em] uppercase cursor-pointer shrink-0 transition-colors ${
                  isScrolled
                    ? 'bg-[#B08D57] hover:bg-[#9C7B48] text-[#2B2B2B] font-semibold'
                    : 'bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#F7F2EA]'
                }`}
              >
                Go
              </button>
            </form>

            <button
              type="button"
              onClick={() => handleNavClick('booking')}
              className={`inline-flex items-center gap-1.5 border px-3 xl:px-4 py-2 text-[11px] font-mono uppercase tracking-[0.06em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                currentRoute === 'booking'
                  ? 'bg-[#611827] text-[#F7F2EA] border-[#611827]'
                  : 'bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] border-[#7A1F32]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              <span>Book consultancy</span>
              {visitCount > 0 && (
                <span className="font-mono text-[10px] px-1 py-0.25 bg-[#F7F2EA]/20 text-[#F7F2EA] leading-none">
                  {visitCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('account')}
              aria-label={session ? 'Account' : 'Sign in'}
              className={`inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-[0.06em] py-1.5 px-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap focus:outline-none ${
                currentRoute === 'account'
                  ? isScrolled
                    ? 'text-[#F7F2EA] font-semibold underline decoration-[#B08D57] underline-offset-4'
                    : 'text-[#2B2B2B] font-semibold underline decoration-[#B08D57] underline-offset-4'
                  : isScrolled
                    ? 'text-[#F7F2EA]/80 hover:text-[#F7F2EA]'
                    : 'text-[#5C5852] hover:text-[#2B2B2B]'
              }`}
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{accountLabel}</span>
            </button>
          </div>

          {/* Mobile Right Quick Icons: Small Account, Cart, Menu */}
          <div className="flex lg:hidden items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('account')}
              aria-label={session ? 'Account' : 'Sign in'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-[10px] font-mono uppercase cursor-pointer transition-colors ${
                isScrolled
                  ? 'text-[#F7F2EA]/85 hover:text-[#F7F2EA]'
                  : 'text-[#5C5852] hover:text-[#2B2B2B]'
              }`}
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span className="hidden xs:inline">{accountLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('cart')}
              aria-label="Cart"
              className={`relative p-2 cursor-pointer transition-colors ${
                isScrolled ? 'text-[#F7F2EA]' : 'text-[#2B2B2B]'
              }`}
            >
              <BoutiqueBagIcon className="w-[18px] h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[15px] h-[15px] px-0.5 bg-[#7A1F32] text-[#F7F2EA] text-[9px] font-mono leading-[15px] text-center">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`p-2 cursor-pointer transition-colors ${
                isScrolled ? 'text-[#F7F2EA]' : 'text-[#2B2B2B]'
              }`}
            >
              <Menu className="w-5 h-5" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        {/* Mobile Always-Visible Search Strip (hidden on Browse which has its own live search bar) */}
        {currentRoute !== 'collection' && (
          <div
            className={`lg:hidden px-4 py-1.5 transition-colors duration-300 ${
              isScrolled ? 'bg-[#2B2B2B]' : 'bg-[#F7F2EA]'
            }`}
          >
            <form
              onSubmit={submitSearch}
              role="search"
              className={`flex items-center border transition-colors ${
                isScrolled
                  ? 'border-[#F7F2EA]/25 bg-[#F7F2EA]/10 focus-within:border-[#B08D57]'
                  : 'border-[#D9D1C4] bg-[#FBF8F3] focus-within:border-[#2B2B2B]'
              }`}
            >
              <Search
                className={`w-3.5 h-3.5 ml-2.5 shrink-0 ${
                  isScrolled ? 'text-[#F7F2EA]/65' : 'text-[#5C5852]'
                }`}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search fabrics"
                placeholder="Search fabric name, code, weave, colour..."
                className={`flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-xs outline-none ${
                  isScrolled
                    ? 'text-[#F7F2EA] placeholder:text-[#F7F2EA]/55'
                    : 'text-[#2B2B2B] placeholder:text-[#5C5852]/80'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                  }}
                  aria-label="Clear search"
                  className={`px-1.5 ${
                    isScrolled ? 'text-[#F7F2EA]/70' : 'text-[#5C5852]'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-3 py-1.5 text-[10px] font-mono uppercase tracking-[0.08em] cursor-pointer shrink-0 transition-colors"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Browse Fabrics Mega-Menu */}
        {megaOpen && (
          <div
            onMouseEnter={openMega}
            onMouseLeave={scheduleCloseMega}
            className="hidden lg:block absolute left-0 right-0 top-full border-t border-b border-[#B08D57]/55 bg-[#FBF8F3] shadow-[0_24px_48px_rgba(43,43,43,0.08)] animate-mega-enter z-40"
          >
            <div className="max-w-[1440px] mx-auto px-10 py-8 grid grid-cols-12 gap-8">
              <div className="col-span-2 border-r border-[#D9D1C4] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#5C5852] pb-1.5 mb-3 border-b border-[#B08D57]/45">
                  By Application
                </p>
                <ul className="space-y-2">
                  {MEGA_USAGE.map((u) => (
                    <li key={u.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(u.filter)}
                        className="text-xs font-medium text-[#2B2B2B] hover:text-[#7A1F32] cursor-pointer text-left"
                      >
                        {u.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="col-span-2 border-r border-[#D9D1C4] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#5C5852] pb-1.5 mb-3 border-b border-[#B08D57]/45">
                  Fabric Types
                </p>
                <ul className="space-y-2">
                  {MEGA_TYPES.map((t) => (
                    <li key={t.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(t.filter)}
                        className="text-xs text-[#2B2B2B] hover:text-[#7A1F32] cursor-pointer text-left"
                      >
                        {t.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="col-span-2 border-r border-[#D9D1C4] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#5C5852] pb-1.5 mb-3 border-b border-[#B08D57]/45">
                  Designs &amp; Craft
                </p>
                <ul className="space-y-2">
                  {MEGA_DESIGNS.map((d) => (
                    <li key={d.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(d.filter)}
                        className="text-xs text-[#2B2B2B] hover:text-[#7A1F32] cursor-pointer text-left"
                      >
                        {d.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="col-span-2 border-r border-[#D9D1C4] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#5C5852] pb-1.5 mb-3 border-b border-[#B08D57]/45">
                  Colour Families
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {MEGA_COLOURS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => handleFilterClick(c.filter)}
                      className="flex items-center gap-2 text-xs text-[#2B2B2B] hover:text-[#7A1F32] cursor-pointer text-left"
                    >
                      <span
                        className="w-3.5 h-3.5 border border-[#2B2B2B]/25 shrink-0"
                        style={{ backgroundColor: c.swatch }}
                      />
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-4 flex flex-col justify-between gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleFilterClick({ material: 'linen' })}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden border border-[#D9D1C4] group-hover:border-[#B08D57] bg-[#F7F2EA] transition-colors">
                      <img
                        src={MEDIA_ASSETS.linenBoucleMacro}
                        alt="Linen and bouclé weaves"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#2B2B2B]">
                      Linen &amp; Flax
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFilterClick({ material: 'velvet' })}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden border border-[#D9D1C4] group-hover:border-[#B08D57] bg-[#F7F2EA] transition-colors">
                      <img
                        src={MEDIA_ASSETS.velvetJacquardMacro}
                        alt="Velvets and heavy weaves"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#2B2B2B]">
                      Velvets &amp; Jacquards
                    </p>
                  </button>
                </div>

                <div className="flex items-center justify-start gap-3 pt-3 border-t border-[#D9D1C4]">
                  <button
                    type="button"
                    onClick={() => handleNavClick('finder')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B2B2B] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Find Fabric Step by Step</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Full-Screen Navigation Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2B2B] text-[#F7F2EA] flex flex-col justify-between p-6 overflow-y-auto animate-fade-in-quick"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <div className="flex items-center justify-between pb-5 border-b border-[#B08D57]/45">
            <BrandLogo
              tone="light"
              variant="horizontal"
              alt="ALFY HOMES"
              className="h-11 w-auto"
            />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close mobile menu"
              className="p-2 text-[#F7F2EA]/80 hover:text-[#F7F2EA] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="py-8 space-y-4">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="block w-full text-left font-display text-2xl font-bold tracking-tight text-[#F7F2EA]/85 hover:text-[#F7F2EA] cursor-pointer"
            >
              Home
            </button>
            {DESKTOP_NAV.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                className="flex items-center justify-between w-full text-left font-display text-2xl font-bold tracking-tight text-[#F7F2EA] hover:text-[#DDE2D5] cursor-pointer"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#B08D57]" />
              </button>
            ))}
            <div className="pt-3">
              <button
                type="button"
                onClick={() => handleNavClick('booking')}
                className="w-full inline-flex items-center justify-between bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-3.5 text-xs font-mono font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  <span>Book consultancy</span>
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="pt-4 border-t border-[#F7F2EA]/15 grid grid-cols-2 gap-2 text-sm">
              <button
                type="button"
                onClick={() => handleNavClick('account')}
                className="text-left text-[#F7F2EA]/85 hover:text-[#F7F2EA] py-2 min-h-[44px] cursor-pointer"
              >
                {session ? `Account` : 'Sign in'}
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('about')}
                className="text-left text-[#F7F2EA]/85 hover:text-[#F7F2EA] py-2 min-h-[44px] cursor-pointer"
              >
                About
              </button>
            </div>
          </nav>

          {onOpenGeneralEnquiry && (
            <div className="pt-5 border-t border-[#F7F2EA]/15">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenGeneralEnquiry();
                }}
                className="w-full border border-[#F7F2EA]/40 hover:border-[#F7F2EA] text-[#F7F2EA] py-3.5 text-xs font-semibold tracking-[0.14em] uppercase cursor-pointer"
              >
                Send General Enquiry
              </button>
            </div>
          )}
        </div>
      )}

      {/* Compact Mobile Sticky Action Bar: Find, Browse, My Rooms, Cart, Consult */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#B08D57]/55 bg-[#F7F2EA]/95 backdrop-blur-md grid grid-cols-5 min-h-[54px] pb-safe">
        <button
          type="button"
          onClick={() => handleNavClick('finder')}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.04em] cursor-pointer transition-transform active:scale-[0.96] ${
            currentRoute === 'finder' ? 'text-[#7A1F32] font-bold' : 'text-[#5C5852]'
          }`}
        >
          {currentRoute === 'finder' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[2px] bg-[#7A1F32]" />
          )}
          <Compass className="w-4 h-4" strokeWidth={1.6} />
          <span>Find</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('collection')}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.04em] cursor-pointer transition-transform active:scale-[0.96] ${
            currentRoute === 'collection' ? 'text-[#7A1F32] font-bold' : 'text-[#5C5852]'
          }`}
        >
          {currentRoute === 'collection' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[2px] bg-[#7A1F32]" />
          )}
          <Search className="w-4 h-4" strokeWidth={1.6} />
          <span>Browse</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('wishlist')}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.04em] cursor-pointer transition-transform active:scale-[0.96] ${
            currentRoute === 'wishlist' ? 'text-[#7A1F32] font-bold' : 'text-[#5C5852]'
          }`}
        >
          {currentRoute === 'wishlist' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[2px] bg-[#7A1F32]" />
          )}
          <LayoutGrid className="w-4 h-4" strokeWidth={1.6} />
          <span>Rooms{myRoomsCount > 0 ? ` (${myRoomsCount})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('cart')}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.04em] cursor-pointer transition-transform active:scale-[0.96] ${
            currentRoute === 'cart' ? 'text-[#7A1F32] font-bold' : 'text-[#5C5852]'
          }`}
        >
          {currentRoute === 'cart' && (
            <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[2px] bg-[#7A1F32]" />
          )}
          <BoutiqueBagIcon className="w-4 h-4" />
          <span>Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('booking')}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[9.5px] font-semibold uppercase tracking-[0.04em] cursor-pointer transition-transform active:scale-[0.96] ${
            currentRoute === 'booking'
              ? 'bg-[#611827] text-[#F7F2EA]'
              : 'bg-[#7A1F32] text-[#F7F2EA]'
          }`}
        >
          <Calendar className="w-4 h-4" strokeWidth={1.6} />
          <span>Consult</span>
        </button>
      </div>
    </>
  );
}
