import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Palette,
  Ruler,
  Search,
  Sparkles,
  SunMedium,
} from 'lucide-react';
import { FABRICS, MATERIAL_LABELS, formatINR } from '../data/fabrics';
import { matchesCollectionUsage } from '../data/finderTaxonomy';
import { DEFAULT_HERO_CONFIG } from '../lib/firestoreService';
import type { FinderEntryMode } from '../lib/finderEngine';
import {
  MEDIA_ASSETS,
  type CollectionFilters,
  type Fabric,
  type FinderUsageId,
  type HeroConfig,
  type MaterialType,
  type PageRoute,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { CurtainCalculatorSection } from './CurtainCalculatorSection';
import { FabricSwatch } from './FabricSwatch';

interface HomePageProps {
  fabrics?: Fabric[];
  fabricCount?: number;
  heroConfig?: HeroConfig;
  wideCurtainMultiplier?: number;
  onNavigate: (route: PageRoute) => void;
  onOpenFinder: (mode: FinderEntryMode, initialSearch?: string) => void;
  onBrowseWithFilters: (partial: Partial<CollectionFilters>) => void;
  onSelectFabric: (fabricId: string) => void;
}

const APPLICATION_STRIP: {
  id: FinderUsageId;
  index: string;
  title: string;
  caption: string;
  image: string;
  alt: string;
}[] = [
  {
    id: 'curtains',
    index: '01',
    title: 'Curtains',
    caption: 'Flax drapery, dimout weaves & architectural falls.',
    image: MEDIA_ASSETS.coverPhoto,
    alt: 'Floor-to-ceiling natural linen curtains',
  },
  {
    id: 'sheers',
    index: '02',
    title: 'Sheers',
    caption: 'Wide-width translucent voiles that soften harsh glare.',
    image: MEDIA_ASSETS.sheerArchitecturalDrape,
    alt: 'Sunlit sheer cotton voile drapery',
  },
  {
    id: 'upholstery',
    index: '03',
    title: 'Upholstery',
    caption: 'Velvet, tactile bouclé, suede & chenille for seating.',
    image: MEDIA_ASSETS.editorialGalleryVelvet,
    alt: 'Tailored velvet upholstered sofa',
  },
  {
    id: 'light-upholstery',
    index: '04',
    title: 'Light Upholstery',
    caption: 'Accent chairs, padded headboards & decorative cushions.',
    image: MEDIA_ASSETS.spaceDining,
    alt: 'Dining and accent chairs with refined upholstery',
  },
];

const HERO_SOFA_INTERVAL_MS = 3000;

interface HeroSofaDesign {
  id: string;
  index: string;
  label: string;
  material: MaterialType;
  swatchHex: string;
  image: string;
  alt: string;
}

const DEFAULT_HERO_SOFA_DESIGNS: HeroSofaDesign[] = [
  {
    id: 'taupe-boucle',
    index: '01',
    label: 'Taupe Bouclé',
    material: 'boucle',
    swatchHex: '#8E8377',
    image: MEDIA_ASSETS.cutoutLuxurySofa,
    alt: 'Sculptural rounded-arm three-seater sofa in warm taupe bouclé fabric',
  },
  {
    id: 'emerald-velvet',
    index: '02',
    label: 'Emerald Velvet',
    material: 'velvet',
    swatchHex: '#184A35',
    image: MEDIA_ASSETS.cutoutSofaEmeraldVelvet,
    alt: 'Curved channel-tufted sofa upholstered in deep forest emerald matte velvet',
  },
  {
    id: 'ivory-linen',
    index: '03',
    label: 'Ivory Linen',
    material: 'linen',
    swatchHex: '#DFD7C8',
    image: MEDIA_ASSETS.cutoutSofaIvoryLinen,
    alt: 'Tailored box-arm three-seater sofa in natural ivory flax linen with dark piping',
  },
  {
    id: 'cognac-suede',
    index: '04',
    label: 'Cognac Suede',
    material: 'suede',
    swatchHex: '#9C5532',
    image: MEDIA_ASSETS.cutoutSofaCognacSuede,
    alt: 'Low-profile deep lounge sofa in warm burnt cognac brushed matte suede',
  },
  {
    id: 'indigo-chenille',
    index: '05',
    label: 'Indigo Chenille',
    material: 'chenille',
    swatchHex: '#1D2F4C',
    image: MEDIA_ASSETS.cutoutSofaIndigoChenille,
    alt: 'Tailored tufted tuxedo sofa upholstered in midnight indigo woven chenille',
  },
];

export function HomePage({
  fabrics = FABRICS,
  fabricCount = fabrics.length,
  heroConfig,
  wideCurtainMultiplier,
  onNavigate,
  onOpenFinder,
  onBrowseWithFilters,
  onSelectFabric,
}: HomePageProps) {
  const hero = heroConfig ?? DEFAULT_HERO_CONFIG;
  const [quickQuery, setQuickQuery] = useState('');
  const [activeSofaIdx, setActiveSofaIdx] = useState(0);
  const [isSofaPaused, setIsSofaPaused] = useState(false);

  const availableFabrics = useMemo(
    () => fabrics.filter((f) => f.available !== false),
    [fabrics]
  );

  const featuredFabric = useMemo(
    () =>
      availableFabrics.find((f) => f.id === hero.featuredFabricId) ??
      availableFabrics[0] ??
      FABRICS[0],
    [availableFabrics, hero.featuredFabricId]
  );

  const featuredVariant = featuredFabric.variants[0];

  const signatureFabrics = useMemo(() => {
    const curatedIds = [
      'bandra-linen-voile',
      'pali-hill-boucle',
      'worli-silk-velvet',
      'colaba-raw-linen',
    ];
    const picked = curatedIds
      .map((id) => availableFabrics.find((f) => f.id === id))
      .filter((f): f is Fabric => Boolean(f));
    if (picked.length >= 4) return picked.slice(0, 4);
    const seen = new Set(picked.map((f) => f.id));
    for (const f of availableFabrics) {
      if (!seen.has(f.id)) picked.push(f);
      if (picked.length >= 4) break;
    }
    return picked;
  }, [availableFabrics]);

  const usageCounts = useMemo<Record<FinderUsageId, number>>(
    () => ({
      curtains: availableFabrics.filter((f) =>
        matchesCollectionUsage(f, 'curtains')
      ).length,
      sheers: availableFabrics.filter((f) =>
        matchesCollectionUsage(f, 'sheers')
      ).length,
      upholstery: availableFabrics.filter((f) =>
        matchesCollectionUsage(f, 'upholstery')
      ).length,
      'light-upholstery': availableFabrics.filter((f) =>
        matchesCollectionUsage(f, 'light-upholstery')
      ).length,
    }),
    [availableFabrics]
  );

  const configuredHeroUrl = hero.heroImageUrl?.trim() ?? '';
  const heroSofaDesigns = useMemo<HeroSofaDesign[]>(() => {
    const customSlides = hero.heroSlideImages ?? [];
    return DEFAULT_HERO_SOFA_DESIGNS.map((design, idx) => {
      const override =
        customSlides[idx]?.trim() || (idx === 0 ? configuredHeroUrl : '');
      return override ? { ...design, image: override } : design;
    });
  }, [configuredHeroUrl, hero.heroSlideImages]);

  useEffect(() => {
    heroSofaDesigns.forEach((slide) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = slide.image;
    });
  }, [heroSofaDesigns]);

  useEffect(() => {
    if (isSofaPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSofaIdx((prev) => (prev + 1) % heroSofaDesigns.length);
    }, HERO_SOFA_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isSofaPaused, activeSofaIdx, heroSofaDesigns.length]);

  const activeSofa = heroSofaDesigns[activeSofaIdx] ?? heroSofaDesigns[0];

  const primaryLabel =
    hero.primaryCtaLabel.toUpperCase() === 'EXPLORE COLLECTIONS'
      ? 'BROWSE FABRICS'
      : hero.primaryCtaLabel;
  const secondaryLabel =
    hero.secondaryCtaLabel.toUpperCase() === 'DISCOVER YOUR FABRIC'
      ? 'FIND FABRIC'
      : hero.secondaryCtaLabel;

  const handleQuickSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onOpenFinder('search', quickQuery.trim());
  };

  return (
    <div className="bg-[#F7F2EA] text-[#2B2B2B]">
      {/* SECTION 01 — IVORY HERO: OVERSIZED UNTINTED CUTOUT SOFA & OVERLAPPING CHARCOAL TYPE */}
      <section className="relative border-b border-[#B08D57]/55 bg-[#F7F2EA] overflow-x-clip">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-10 sm:pb-12">
          {/* Quiet Top Editorial Strip */}
          <div className="flex items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-[#B08D57]/45">
            <div className="flex items-center gap-3 min-w-0">
              <BrandLogo
                tone="dark"
                variant="full"
                alt="ALFY HOMES"
                className="h-9 sm:h-11 w-auto shrink-0"
              />
              <span className="hidden sm:inline text-[#B08D57]" aria-hidden="true">
                /
              </span>
              <p className="hidden sm:block text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#5C5852] truncate">
                {hero.eyebrow}
              </p>
            </div>
            <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#2B2B2B] tabular-nums whitespace-nowrap shrink-0">
              {fabricCount} Curated Fabrics
            </p>
          </div>

          {/* Centerpiece Overlapping Typography + Background-Free Sofa */}
          <div className="relative pt-6 sm:pt-8 lg:pt-10 flex flex-col items-center">
            <h1 className="relative z-20 text-center max-w-[1260px] mx-auto font-display font-extrabold text-[clamp(2.25rem,7.2vw,6.6rem)] leading-[0.88] tracking-[-0.042em] text-[#2B2B2B] uppercase text-balance [text-shadow:0_4px_24px_rgba(247,242,234,0.88)] pointer-events-none select-none -mb-[9%] sm:-mb-[7.5%] lg:-mb-[6%]">
              {hero.headline}
            </h1>

            <div
              className="relative z-10 w-[112%] -mx-[6%] sm:w-full sm:mx-auto max-w-[1220px] flex flex-col items-center"
              onMouseEnter={() => setIsSofaPaused(true)}
              onMouseLeave={() => setIsSofaPaused(false)}
            >
              {/* Fixed-ratio stage keeps all 5 cutout sofas aligned on one ground plane with zero shift */}
              <div className="relative w-full aspect-[16/7.6] sm:aspect-[16/6.9] max-h-[54vh] sm:max-h-[58vh] lg:max-h-[60vh] pointer-events-none select-none">
                {heroSofaDesigns.map((slide, idx) => {
                  const isActive = idx === activeSofaIdx;
                  const isPrev =
                    idx ===
                    (activeSofaIdx - 1 + heroSofaDesigns.length) %
                      heroSofaDesigns.length;
                  return (
                    <img
                      key={slide.id}
                      src={slide.image}
                      alt={slide.alt}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      fetchPriority={idx === 0 ? 'high' : 'auto'}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_26px_32px_rgba(43,43,43,0.16)] transition-[opacity,transform] duration-[520ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
                        isActive
                          ? 'opacity-100 scale-100 translate-x-0 z-10'
                          : isPrev
                            ? 'opacity-0 scale-[0.975] -translate-x-5 z-0'
                            : 'opacity-0 scale-[1.02] translate-x-5 z-0'
                      }`}
                    />
                  );
                })}
              </div>

              <div
                aria-hidden="true"
                className="w-[82%] sm:w-[76%] h-6 sm:h-8 -mt-3 sm:-mt-4 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(43,43,43,0.20)_0%,rgba(43,43,43,0.06)_48%,transparent_75%)] blur-[2px] pointer-events-none"
              />

              {/* Clean 5-design switcher with thin Gold 3-second progress hairline */}
              <div
                className="relative z-20 mt-3 w-[89%] sm:w-full max-w-[920px] grid grid-cols-5 border-t border-[#D9D1C4]"
                role="tablist"
                aria-label="Hero sofa fabric designs"
              >
                {heroSofaDesigns.map((slide, idx) => {
                  const isActive = idx === activeSofaIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show ${slide.label} sofa design`}
                      onClick={() => setActiveSofaIdx(idx)}
                      className="relative pt-3 pb-2 px-1 sm:px-2.5 text-left cursor-pointer group min-h-[44px] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#2B2B2B]"
                    >
                      {isActive && (
                        <span
                          key={`bar-${activeSofaIdx}-${isSofaPaused ? 'p' : 'r'}`}
                          aria-hidden="true"
                          className={`absolute top-[-1px] left-0 right-0 h-[2px] bg-[#B08D57] ${
                            isSofaPaused ? 'scale-x-100' : 'animate-sofa-progress'
                          }`}
                        />
                      )}
                      <div className="flex items-center justify-center sm:justify-start gap-2 min-w-0">
                        <span
                          className={`w-3 h-3 shrink-0 border transition-transform duration-200 ${
                            isActive
                              ? 'border-[#2B2B2B] scale-110'
                              : 'border-[#2B2B2B]/25 group-hover:scale-105'
                          }`}
                          style={{ backgroundColor: slide.swatchHex }}
                          aria-hidden="true"
                        />
                        <span
                          className={`hidden sm:inline font-mono text-[10.5px] uppercase tracking-[0.1em] truncate transition-colors ${
                            isActive
                              ? 'text-[#2B2B2B] font-semibold'
                              : 'text-[#5C5852] group-hover:text-[#2B2B2B]'
                          }`}
                        >
                          {slide.label}
                        </span>
                      </div>
                      <span
                        className={`block sm:hidden text-center font-mono text-[9.5px] mt-1 tabular-nums ${
                          isActive ? 'text-[#2B2B2B] font-semibold' : 'text-[#5C5852]'
                        }`}
                      >
                        {slide.index}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active design label & direct material link */}
              <div className="mt-1.5 flex items-center justify-center gap-2 text-[11px] font-mono text-[#5C5852]">
                <span className="uppercase tracking-[0.12em] text-[#2B2B2B]">
                  {activeSofa.index} · {activeSofa.label}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onBrowseWithFilters({ material: activeSofa.material })}
                  className="underline decoration-[#B08D57] underline-offset-4 hover:text-[#7A1F32] cursor-pointer whitespace-nowrap"
                >
                  Browse {MATERIAL_LABELS[activeSofa.material]}
                </button>
              </div>
            </div>

            {/* Bottom Editorial Controls & Subheadline */}
            <div className="relative z-20 w-full mt-5 sm:mt-4 pt-5 border-t border-[#D9D1C4] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <p className="font-editorial-serif text-base sm:text-lg text-[#4A4742] max-w-md leading-snug text-center lg:text-left mx-auto lg:mx-0">
                {hero.subheadline}
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenFinder('choose')}
                  className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-6 py-3.5 min-h-[44px] text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{secondaryLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] text-[#2B2B2B] px-5 py-3.5 min-h-[44px] text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Book consultancy</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('collection')}
                  className="inline-flex items-center justify-center gap-2 border border-[#D9D1C4] bg-[#FBF8F3] hover:border-[#B08D57] text-[#2B2B2B] px-6 py-3.5 min-h-[44px] text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Slim Sage Featured Textile Reference Bar (untinted fabric photo) */}
            <button
              type="button"
              onClick={() => onSelectFabric(featuredFabric.id)}
              className="mt-5 w-full border border-[#C6CEBC] bg-[#DDE2D5] hover:border-[#B08D57] transition-colors px-4 py-3 flex items-center justify-between gap-4 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 border border-[#2B2B2B]/15 shrink-0 overflow-hidden bg-[#FBF8F3]">
                  <FabricSwatch
                    hex={featuredVariant.hex}
                    accentHex={featuredVariant.accentHex}
                    weave={featuredFabric.weave}
                    opacity={featuredFabric.opacity}
                    view="flat"
                    photoUrl={featuredFabric.photoUrl}
                    className="w-full h-full"
                    label={featuredFabric.name}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#52564B] truncate">
                    {hero.featuredLabel}
                    {featuredFabric.isSample ? ' · Sample' : ''}
                  </p>
                  <p className="font-display font-bold text-xs sm:text-sm uppercase text-[#2B2B2B] truncate group-hover:underline underline-offset-4">
                    {featuredFabric.name} · {MATERIAL_LABELS[featuredFabric.material]}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#2B2B2B] shrink-0 tabular-nums whitespace-nowrap">
                <span>{formatINR(featuredFabric.pricePerMetre)}/m</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#7A1F32]" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 02 — SAGE SECTION: TEXTILES FOR EVERY ROOM (100% UNTINTED PHOTOGRAPHY) */}
      <section className="bg-[#DDE2D5] text-[#2B2B2B] border-b border-[#B08D57]/55">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 pb-6 border-b border-[#B08D57]/60">
            <div>
              <p className="text-[10.5px] font-mono tracking-[0.22em] uppercase text-[#4B5044] mb-2">
                02 · Browse by Use
              </p>
              <h2 className="font-display font-extrabold text-[clamp(2rem,4.6vw,3.8rem)] uppercase text-[#2B2B2B] tracking-[-0.03em] leading-[0.94] text-balance">
                Textiles for Every Room.
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  const target = document.getElementById('how-much-fabric');
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } else {
                    onNavigate('calculator');
                  }
                }}
                className="inline-flex items-center gap-1.5 border border-[#2B2B2B]/30 bg-transparent hover:border-[#2B2B2B] px-4 py-3 min-h-[44px] text-[11px] font-mono uppercase tracking-[0.12em] text-[#2B2B2B] transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
              >
                <Ruler className="w-3.5 h-3.5 text-[#7A1F32]" />
                <span>Metre Calculator</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('collection')}
                className="inline-flex items-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] px-5 py-3 min-h-[44px] text-[11px] font-mono uppercase tracking-[0.14em] text-[#2B2B2B] transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
              >
                <span>Browse All ({fabricCount})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {APPLICATION_STRIP.map((item) => {
              const cardImage =
                hero.editorialImages?.[item.id]?.trim() || item.image;
              return (
              <button
                key={item.id}
                type="button"
                onClick={() => onBrowseWithFilters({ usage: item.id })}
                className="group flex flex-col w-full bg-[#FBF8F3] border border-[#C6CEBC] hover:border-[#B08D57] transition-colors text-left cursor-pointer"
              >
                {/* Pure, untinted room photography */}
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F2EA]">
                  <img
                    src={cardImage}
                    alt={item.alt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                  />
                </div>

                {/* Editorial caption band below photo */}
                <div className="flex-1 flex flex-col justify-between p-5 border-t border-[#B08D57]/45">
                  <div>
                    <div className="flex items-baseline justify-between gap-3 mb-2">
                      <span className="font-display font-extrabold text-xl leading-none tracking-[-0.03em] text-[#2B2B2B] tabular-nums">
                        {item.index}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] tabular-nums whitespace-nowrap">
                        {usageCounts[item.id]} fabrics
                      </span>
                    </div>
                    <h3 className="font-display font-extrabold text-xl sm:text-[1.45rem] leading-[1.02] uppercase tracking-[-0.02em] text-[#2B2B2B] group-hover:text-[#7A1F32] transition-colors">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#5C5852] leading-relaxed">
                      {item.caption}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#D9D1C4] flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-[#2B2B2B] group-hover:text-[#7A1F32]">
                    <span>Explore</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Reusable "How much fabric?" section below product choices */}
      <CurtainCalculatorSection
        variant="homepage"
        sectionId="how-much-fabric"
        wideCurtainMultiplier={wideCurtainMultiplier ?? hero.wideCurtainMultiplier}
        onChooseCurtainFabric={() => onBrowseWithFilters({ usage: 'curtains' })}
        onBookMeasurement={() => onNavigate('booking')}
      />

      {/* SECTION 03 — FOUR WAYS INTO ONE FABRIC FINDER */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 pb-6 border-b border-[#B08D57]/45">
          <div>
            <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-[#5C5852] mb-2">
              03 · One Finder · Four Ways In
            </p>
            <h2 className="font-display font-extrabold text-[clamp(1.9rem,4vw,3.3rem)] uppercase text-[#2B2B2B] tracking-[-0.03em] leading-[0.96] text-balance">
              Find Your Fabric.
            </h2>
          </div>
          <p className="text-sm text-[#4A4742] max-w-md">
            Start however feels easiest — all four ways search the same saved catalogue with shared results.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#D9D1C4]">
          {/* Way 1: Search (Charcoal card + Wine primary submit) */}
          <div className="p-6 sm:p-7 border-r border-b border-[#D9D1C4] bg-[#2B2B2B] text-[#F7F2EA] flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#DDE2D5]">
                <span>01</span>
                <Search className="w-4 h-4" />
              </div>
              <h3 className="font-display font-bold text-2xl uppercase leading-tight">
                I know what I want
              </h3>
              <p className="text-xs text-[#F7F2EA]/80 leading-relaxed">
                Search name, code, weave, design, colour, or combinations like &ldquo;blue ikat&rdquo;.
              </p>
            </div>
            <form onSubmit={handleQuickSearchSubmit} className="space-y-2.5">
              <input
                type="search"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                aria-label="Search fabrics from homepage"
                placeholder='e.g. "jacquard sheer"'
                className="w-full px-3 py-2.5 min-h-[44px] bg-[#F7F2EA]/10 border border-[#F7F2EA]/30 focus:border-[#B08D57] text-xs text-[#F7F2EA] placeholder:text-[#F7F2EA]/60 outline-none"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-4 py-2.5 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <span>Search Finder</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Way 2: Guided */}
          <button
            type="button"
            onClick={() => onOpenFinder('guided')}
            className="group p-6 sm:p-7 border-r border-b border-[#D9D1C4] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                <span>02</span>
                <Sparkles className="w-4 h-4 text-[#7A1F32]" />
              </div>
              <h3 className="font-display font-bold text-2xl uppercase leading-tight group-hover:underline decoration-[#B08D57] underline-offset-4">
                Help me choose
              </h3>
              <p className="text-xs text-[#5C5852] leading-relaxed">
                Item, room, practical need, and look — plain, textured, patterned, or embellished.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7A1F32] font-semibold">
              <span>Start guided</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Way 3: Match my room colours (Sage card) */}
          <button
            type="button"
            onClick={() => onOpenFinder('room-colour')}
            className="group p-6 sm:p-7 border-r border-b border-[#D9D1C4] bg-[#DDE2D5] hover:bg-[#D1D8C8] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#4B5044]">
                <span>03</span>
                <Palette className="w-4 h-4 text-[#2B2B2B]" />
              </div>
              <h3 className="font-display font-bold text-2xl uppercase leading-tight group-hover:underline decoration-[#B08D57] underline-offset-4">
                Match my room colours
              </h3>
              <p className="text-xs text-[#3D4238] leading-relaxed">
                Tap wall and sofa colour for Blend, Gentle contrast, or Bold curtains.
              </p>
              <div className="flex h-6 w-full border border-[#2B2B2B]/20" aria-hidden="true">
                <span className="flex-1 bg-[#F7F2EA]" />
                <span className="flex-1 bg-[#D6C7B2]" />
                <span className="flex-1 bg-[#6E4A35]" />
                <span className="flex-1 bg-[#35506A]" />
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold">
              <span>Pick colours</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>

          {/* Way 4: Curtains */}
          <button
            type="button"
            onClick={() => onOpenFinder('curtains')}
            className="group p-6 sm:p-7 border-r border-b border-[#D9D1C4] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                <span>04</span>
                <SunMedium className="w-4 h-4 text-[#7A1F32]" />
              </div>
              <h3 className="font-display font-bold text-2xl uppercase leading-tight group-hover:underline decoration-[#B08D57] underline-offset-4">
                Curtains
              </h3>
              <p className="text-xs text-[#5C5852] leading-relaxed">
                Start by light level, look, or room — or build a paired Sheer + curtain set.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#7A1F32] font-semibold">
              <span>Explore curtains</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>

        {/* Signature Fabrics Row (Pure untinted swatches on clean Ivory-white mats) */}
        <div className="mt-14 pt-10 border-t border-[#B08D57]/45">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <h3 className="font-display font-bold text-xl sm:text-2xl uppercase text-[#2B2B2B]">
              Featured Swatches
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
            >
              View All ({fabricCount})
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {signatureFabrics.map((fab) => {
              const v = fab.variants[0];
              return (
                <button
                  key={fab.id}
                  type="button"
                  onClick={() => onSelectFabric(fab.id)}
                  className="group text-left bg-[#FBF8F3] border border-[#D9D1C4] hover:border-[#B08D57] transition-colors p-4 cursor-pointer"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#F7F2EA] border border-[#D9D1C4]">
                    <FabricSwatch
                      hex={v.hex}
                      accentHex={v.accentHex}
                      weave={fab.weave}
                      opacity={fab.opacity}
                      view="flat"
                      photoUrl={fab.photoUrl}
                      className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      label={fab.name}
                    />
                    {fab.isSample && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 border border-[#D9D1C4] bg-[#FBF8F3]/95 font-mono text-[9px] uppercase tracking-[0.1em] text-[#2B2B2B]">
                        Sample
                      </span>
                    )}
                  </div>
                  <div className="pt-3.5 flex items-baseline justify-between gap-2">
                    <h4 className="font-display font-bold text-sm uppercase text-[#2B2B2B] truncate group-hover:underline decoration-[#B08D57] underline-offset-4">
                      {fab.name}
                    </h4>
                    <span className="font-mono text-xs text-[#2B2B2B] tabular-nums shrink-0">
                      {formatINR(fab.pricePerMetre)}/m
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#5C5852] mt-1">
                    {MATERIAL_LABELS[fab.material]} · {fab.widthCm} cm ·{' '}
                    {fab.variants.length}{' '}
                    {fab.variants.length === 1 ? 'shade' : 'shades'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
