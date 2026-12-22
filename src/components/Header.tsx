import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  Compass,
  Menu,
  Search,
  SwatchBook,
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
  wishlistCount?: number;
  session: CustomerSession | null;
}

const DESKTOP_NAV: { route: PageRoute; label: string }[] = [
  { route: 'collection', label: 'Shop Fabrics' },
  { route: 'collections', label: 'Collections' },
  { route: 'finder', label: 'Fabric Finder' },
  { route: 'for-your-home', label: 'For Your Home' },
  { route: 'booking', label: 'Consultancy' },
  { route: 'about', label: 'About' },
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
  { label: 'Ivory', swatch: '#EFECE6', filter: { colourFamily: 'ivory' } },
  { label: 'Sand', swatch: '#CBBFA8', filter: { colourFamily: 'neutral' } },
  { label: 'Stone Grey', swatch: '#92908A', filter: { colourFamily: 'grey' } },
  { label: 'Cobalt', swatch: '#2D4159', filter: { colourFamily: 'blue' } },
  { label: 'Olive', swatch: '#59634D', filter: { colourFamily: 'green' } },
  { label: 'Terracotta', swatch: '#9E5B44', filter: { colourFamily: 'earth' } },
  { label: 'Rosewood', swatch: '#9C7373', filter: { colourFamily: 'rose' } },
  { label: 'Ochre', swatch: '#B49352', filter: { colourFamily: 'gold' } },
];

export function Header({
  currentRoute,
  onNavigate,
  onBrowseWithFilters,
  onOpenGeneralEnquiry,
  cartCount,
  wishlistCount = 0,
  session,
}: HeaderProps) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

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
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    setSearchOpen(false);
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

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#D6D6D3] bg-[#FFFFFF]/95 backdrop-blur-md">
        {/* Single clean horizontal top bar */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-[72px] sm:h-20 flex items-center justify-between gap-4">
          {/* Left: Prominent Undistorted Brand Lockup */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center text-left cursor-pointer group py-1"
              aria-label="ALFY HOMES Home"
            >
              <BrandLogo
                tone="dark"
                variant="horizontal"
                alt="ALFY HOMES"
                className="h-11 sm:h-14 w-auto shrink-0 transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </button>
          </div>

          {/* Center: Minimal Editorial Desktop Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-6 xl:gap-8"
          >
            {DESKTOP_NAV.map((item) => {
              const isShop = item.route === 'collection';
              const active =
                currentRoute === item.route ||
                (isShop && currentRoute === 'fabric');

              if (isShop) {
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
                      className={`inline-flex items-center gap-1 py-2 text-[12px] tracking-[0.06em] uppercase transition-colors cursor-pointer whitespace-nowrap border-b ${
                        active || megaOpen
                          ? 'border-[#111111] text-[#111111] font-semibold'
                          : 'border-transparent text-[#525252] hover:text-[#111111]'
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
                  className={`py-2 text-[12px] tracking-[0.06em] uppercase transition-colors cursor-pointer whitespace-nowrap border-b ${
                    active
                      ? 'border-[#111111] text-[#111111] font-semibold'
                      : 'border-transparent text-[#525252] hover:text-[#111111]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Search, Wishlist, Account, Shopping Bag + Utility Controls */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search fabrics"
              className="p-2 text-[#111111] hover:text-[#A7957E] transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="w-[18px] h-[18px]" strokeWidth={1.6} /> : <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('wishlist')}
              aria-label="Wishlist"
              className="relative p-2 text-[#111111] hover:text-[#A7957E] transition-colors cursor-pointer hidden sm:inline-flex"
            >
              <Bookmark
                className="w-[18px] h-[18px]"
                strokeWidth={1.6}
                fill={currentRoute === 'wishlist' ? 'currentColor' : 'none'}
              />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[14px] h-[14px] px-0.5 bg-[#111111] text-white text-[9px] font-mono leading-[14px] text-center">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('account')}
              aria-label={session ? 'Customer Account' : 'Sign in'}
              className="relative p-2 text-[#111111] hover:text-[#A7957E] transition-colors cursor-pointer hidden sm:inline-flex"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('cart')}
              aria-label="Shopping Bag"
              className="relative p-2 text-[#111111] hover:text-[#A7957E] transition-colors cursor-pointer"
            >
              <BoutiqueBagIcon className="w-[18px] h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[15px] h-[15px] px-0.5 bg-[#111111] text-white text-[9px] font-mono leading-[15px] text-center">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-[#111111] cursor-pointer"
            >
              <Menu className="w-5 h-5" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        {/* Architectural Search Drawer Bar */}
        {searchOpen && (
          <div className="border-t border-[#D6D6D3] bg-[#F6F5F2] animate-mega-enter">
            <form
              onSubmit={submitSearch}
              className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex items-center gap-3"
            >
              <Search className="w-4 h-4 text-[#66635E] shrink-0" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by fabric name, SKU, weave (bouclé, Belgian linen, blackout, ikat)..."
                className="flex-1 bg-transparent text-sm text-[#111111] outline-none placeholder:text-[#66635E]"
              />
              <button
                type="submit"
                className="bg-[#111111] text-white px-5 py-2 text-[11px] font-medium tracking-[0.12em] uppercase cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Editorial Shop Fabrics Mega-Menu */}
        {megaOpen && (
          <div
            onMouseEnter={openMega}
            onMouseLeave={scheduleCloseMega}
            className="hidden lg:block absolute left-0 right-0 top-full border-t border-b border-[#D6D6D3] bg-[#FFFFFF] shadow-[0_24px_48px_rgba(0,0,0,0.08)] animate-mega-enter z-40"
          >
            <div className="max-w-[1440px] mx-auto px-10 py-8 grid grid-cols-12 gap-8">
              {/* Usage */}
              <div className="col-span-2 border-r border-[#D6D6D3] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#66635E] mb-3.5">
                  By Application
                </p>
                <ul className="space-y-2">
                  {MEGA_USAGE.map((u) => (
                    <li key={u.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(u.filter)}
                        className="text-xs font-medium text-[#111111] hover:text-[#A7957E] cursor-pointer text-left"
                      >
                        {u.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Material Types */}
              <div className="col-span-2 border-r border-[#D6D6D3] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#66635E] mb-3.5">
                  Fabric Types
                </p>
                <ul className="space-y-2">
                  {MEGA_TYPES.map((t) => (
                    <li key={t.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(t.filter)}
                        className="text-xs text-[#111111] hover:text-[#A7957E] cursor-pointer text-left"
                      >
                        {t.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Designs */}
              <div className="col-span-2 border-r border-[#D6D6D3] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#66635E] mb-3.5">
                  Designs &amp; Craft
                </p>
                <ul className="space-y-2">
                  {MEGA_DESIGNS.map((d) => (
                    <li key={d.label}>
                      <button
                        type="button"
                        onClick={() => handleFilterClick(d.filter)}
                        className="text-xs text-[#111111] hover:text-[#A7957E] cursor-pointer text-left"
                      >
                        {d.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Colours */}
              <div className="col-span-2 border-r border-[#D6D6D3] pr-6">
                <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#66635E] mb-3.5">
                  Colour Families
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {MEGA_COLOURS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => handleFilterClick(c.filter)}
                      className="flex items-center gap-2 text-xs text-[#111111] hover:text-[#A7957E] cursor-pointer text-left"
                    >
                      <span
                        className="w-3.5 h-3.5 border border-black/20 shrink-0"
                        style={{ backgroundColor: c.swatch }}
                      />
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Editorial Photography Feature */}
              <div className="col-span-4 flex flex-col justify-between gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleFilterClick({ collectionTag: 'quiet-linen' })}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden border border-[#D6D6D3] bg-[#F6F5F2]">
                      <img
                        src={MEDIA_ASSETS.linenBoucleMacro}
                        alt="Belgian linen and tactile bouclé archive"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#111111]">
                      Quiet Linen &amp; Flax
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFilterClick({ collectionTag: 'bedroom-sanctuary' })}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden border border-[#D6D6D3] bg-[#F6F5F2]">
                      <img
                        src={MEDIA_ASSETS.velvetJacquardMacro}
                        alt="Heavy drape velvets and jacquards"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#111111]">
                      Velvets &amp; Blackouts
                    </p>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#D6D6D3]">
                  <button
                    type="button"
                    onClick={() => handleNavClick('finder')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111] hover:underline underline-offset-4 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Launch Adaptive Fabric Finder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('calculator')}
                    className="text-xs font-mono text-[#66635E] hover:text-[#111111] cursor-pointer"
                  >
                    Metre Calculator &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Full-Screen Editorial Navigation Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111111] text-[#FFFFFF] flex flex-col justify-between p-6 overflow-y-auto animate-fade-in-quick"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
        >
          <div className="flex items-center justify-between pb-5 border-b border-white/15">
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
              className="p-2 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="py-8 space-y-4">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="block w-full text-left font-display text-2xl font-bold tracking-tight text-white/85 hover:text-white cursor-pointer"
            >
              Home
            </button>
            {DESKTOP_NAV.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                className="flex items-center justify-between w-full text-left font-display text-2xl font-bold tracking-tight text-white hover:text-[#A7957E] cursor-pointer"
              >
                <span>{item.label}</span>
                <ArrowRight className="w-4 h-4 opacity-50" />
              </button>
            ))}
            <div className="pt-4 border-t border-white/15 grid grid-cols-2 gap-3 text-sm">
              <button
                type="button"
                onClick={() => handleNavClick('wishlist')}
                className="text-left text-white/80 hover:text-white py-2 cursor-pointer"
              >
                Wishlist ({wishlistCount})
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('calculator')}
                className="text-left text-white/80 hover:text-white py-2 cursor-pointer"
              >
                Metre Calculator
              </button>
              <button
                type="button"
                onClick={() => handleNavClick('account')}
                className="text-left text-white/80 hover:text-white py-2 cursor-pointer"
              >
                Account
              </button>
            </div>
          </nav>

          <div className="pt-5 border-t border-white/15 space-y-4">
            <button
              type="button"
              onClick={() => handleNavClick('booking')}
              className="w-full bg-white text-[#111111] py-3.5 text-xs font-semibold tracking-[0.14em] uppercase cursor-pointer"
            >
              Book Free Home Consultancy
            </button>
            {onOpenGeneralEnquiry && (
              <div className="flex items-center justify-end text-xs text-white/60">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenGeneralEnquiry();
                  }}
                  className="underline underline-offset-4 text-white/80 cursor-pointer"
                >
                  Contact Studio
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Mobile Sticky Action Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#D6D6D3] bg-[#FFFFFF]/95 backdrop-blur-md grid grid-cols-4 h-14">
        <button
          type="button"
          onClick={() => handleNavClick('collection')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium uppercase tracking-[0.06em] cursor-pointer ${
            currentRoute === 'collection' ? 'text-[#111111] font-bold' : 'text-[#66635E]'
          }`}
        >
          <span>Shop</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('finder')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium uppercase tracking-[0.06em] cursor-pointer ${
            currentRoute === 'finder' ? 'text-[#111111] font-bold' : 'text-[#66635E]'
          }`}
        >
          <Compass className="w-4 h-4" strokeWidth={1.6} />
          <span>Finder</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('booking')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium uppercase tracking-[0.06em] cursor-pointer ${
            currentRoute === 'booking' ? 'text-[#111111] font-bold' : 'text-[#66635E]'
          }`}
        >
          <SwatchBook className="w-4 h-4" strokeWidth={1.6} />
          <span>Consult</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavClick('cart')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium uppercase tracking-[0.06em] cursor-pointer ${
            currentRoute === 'cart' ? 'text-[#111111] font-bold' : 'text-[#66635E]'
          }`}
        >
          <BoutiqueBagIcon className="w-4 h-4" />
          <span>Bag {cartCount > 0 ? `(${cartCount})` : ''}</span>
        </button>
      </div>
    </>
  );
}
