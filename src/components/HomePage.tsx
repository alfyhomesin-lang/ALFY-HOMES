import { useMemo } from 'react';
import { ArrowRight, ArrowUpRight, Compass, Ruler, SwatchBook } from 'lucide-react';
import { CURATED_COLLECTIONS, matchesCollectionTag } from '../data/collections';
import { FABRICS, MATERIAL_LABELS, formatINR } from '../data/fabrics';
import { matchesCollectionUsage } from '../data/finderTaxonomy';
import { DEFAULT_HERO_CONFIG } from '../lib/firestoreService';
import {
  MEDIA_ASSETS,
  type CollectionFilters,
  type Fabric,
  type FinderUsageId,
  type HeroConfig,
  type PageRoute,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { FabricSwatch } from './FabricSwatch';

interface HomePageProps {
  fabrics?: Fabric[];
  fabricCount?: number;
  heroConfig?: HeroConfig;
  onNavigate: (route: PageRoute) => void;
  onBrowseWithFilters: (partial: Partial<CollectionFilters>) => void;
  onSelectFabric: (fabricId: string) => void;
}

const APPLICATION_STRIP: {
  id: FinderUsageId;
  index: string;
  title: string;
  caption: string;
}[] = [
  {
    id: 'curtains',
    index: '01',
    title: 'Curtains',
    caption: 'Belgian flax drapery, dimout weaves & architectural falls.',
  },
  {
    id: 'sheers',
    index: '02',
    title: 'Sheers',
    caption: 'Wide-width translucent voiles that diffuse harsh glare.',
  },
  {
    id: 'upholstery',
    index: '03',
    title: 'Upholstery',
    caption: 'High-rub velvet, tactile bouclé, suede & chenille.',
  },
  {
    id: 'light-upholstery',
    index: '04',
    title: 'Light Upholstery',
    caption: 'Accent chairs, padded headboards & decorative cushions.',
  },
];

export function HomePage({
  fabrics = FABRICS,
  fabricCount = fabrics.length,
  heroConfig,
  onNavigate,
  onBrowseWithFilters,
  onSelectFabric,
}: HomePageProps) {
  const hero = heroConfig ?? DEFAULT_HERO_CONFIG;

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

  const curatedEdits = useMemo(
    () =>
      CURATED_COLLECTIONS.slice(0, 3).map((col) => ({
        ...col,
        count: availableFabrics.filter((f) =>
          matchesCollectionTag(f, col.slug)
        ).length,
      })),
    [availableFabrics]
  );

  const heroPhoto = hero.heroImageUrl?.trim() || MEDIA_ASSETS.render3dLuxurySofa;

  return (
    <div className="bg-[#FFFFFF] text-[#111111]">
      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 01 — EDITORIAL HERO (Prominent Brand, Monochrome Contrast)
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="border-b border-[#D6D6D3]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-12 sm:pb-16">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#D6D6D3]">
            <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-[#66635E]">
              {hero.eyebrow}
            </p>
            <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-[#111111]">
              Bring Store at Your Home · {fabricCount} Archive Cloths
            </p>
          </div>

          <div className="pt-8 sm:pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            {/* Left Editorial Typography & Brand Lockup */}
            <div className="lg:col-span-6 space-y-6">
              <BrandLogo
                tone="dark"
                variant="full"
                alt="ALFY HOMES"
                className="h-16 sm:h-20 w-auto"
              />

              <h1 className="font-display font-extrabold text-[clamp(2.6rem,5.4vw,4.9rem)] leading-[0.94] tracking-[-0.035em] text-[#111111] uppercase text-balance">
                {hero.headline}
              </h1>

              <p className="font-editorial-serif text-lg sm:text-xl text-[#4D4B47] max-w-xl leading-relaxed">
                {hero.subheadline}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('collection')}
                  className="inline-flex items-center gap-2.5 bg-[#111111] hover:bg-[#000000] text-[#FFFFFF] px-7 py-4 text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{hero.primaryCtaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111] px-6 py-4 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{hero.secondaryCtaLabel}</span>
                </button>
              </div>
            </div>

            {/* Right Framed Editorial Study + Featured Cloth Caption */}
            <div className="lg:col-span-6 space-y-4">
              <div className="aspect-[4/3] overflow-hidden border border-[#D6D6D3] bg-[#F6F5F2]">
                <img
                  src={heroPhoto}
                  alt={hero.headline}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <button
                type="button"
                onClick={() => onSelectFabric(featuredFabric.id)}
                className="w-full border border-[#D6D6D3] bg-[#F6F5F2] hover:border-[#111111] transition-colors p-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 border border-[#D6D6D3] shrink-0 overflow-hidden bg-[#FFFFFF]">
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
                    <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A7957E]">
                      {hero.featuredLabel}
                    </p>
                    <p className="font-display font-bold text-sm uppercase text-[#111111] truncate group-hover:underline underline-offset-4">
                      {featuredFabric.name} · {MATERIAL_LABELS[featuredFabric.material]}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#111111] shrink-0 tabular-nums">
                  <span>{formatINR(featuredFabric.pricePerMetre)}/m</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 02 — APPLICATIONS & SIGNATURE CLOTHS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
              02 · By Interior Application
            </p>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl uppercase text-[#111111] tracking-[-0.025em]">
              Architectural Textiles for Every Room.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('collection')}
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.12em] text-[#111111] underline underline-offset-4 cursor-pointer self-start sm:self-auto"
          >
            <span>View Full Catalogue ({fabricCount})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-[#D6D6D3]">
          {APPLICATION_STRIP.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onBrowseWithFilters({ usage: item.id })}
              className="group p-6 border-r border-b border-[#D6D6D3] bg-[#FFFFFF] hover:bg-[#F6F5F2] transition-colors text-left flex flex-col justify-between gap-5 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#66635E]">
                  <span>{item.index}</span>
                  <span className="tabular-nums">{usageCounts[item.id]} fabrics</span>
                </div>
                <h3 className="mt-3 font-display font-bold text-xl uppercase text-[#111111] group-hover:underline underline-offset-4">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs text-[#4D4B47] leading-relaxed">
                  {item.caption}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#111111]">
                <span>Browse</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
        </div>

        {/* 4 Live Signature Cloths */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {signatureFabrics.map((fab) => {
            const v = fab.variants[0];
            return (
              <button
                key={fab.id}
                type="button"
                onClick={() => onSelectFabric(fab.id)}
                className="group text-left bg-[#FFFFFF] border border-[#D6D6D3] hover:border-[#111111] transition-colors p-4 cursor-pointer"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F6F5F2] border border-[#D6D6D3]">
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
                </div>
                <div className="pt-3.5 flex items-baseline justify-between gap-2">
                  <h3 className="font-display font-bold text-sm uppercase text-[#111111] truncate group-hover:underline underline-offset-4">
                    {fab.name}
                  </h3>
                  <span className="font-mono text-xs text-[#111111] tabular-nums shrink-0">
                    {formatINR(fab.pricePerMetre)}/m
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#66635E] mt-1">
                  {MATERIAL_LABELS[fab.material]} · {fab.widthCm} cm ·{' '}
                  {fab.variants.length}{' '}
                  {fab.variants.length === 1 ? 'shade' : 'shades'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 03 — FABRIC FINDER & CURATED EDITS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="border-y border-[#D6D6D3] bg-[#F6F5F2]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-20 space-y-12">
          {/* High-contrast Minimal Fabric Finder Block */}
          <div className="bg-[#111111] text-[#FFFFFF] p-7 sm:p-12 lg:p-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-[#A7957E]">
                03 · Guided Textile Discovery
              </p>
              <h2 className="font-display font-extrabold text-[clamp(2rem,4vw,3.5rem)] leading-[0.96] tracking-[-0.03em] uppercase text-[#FFFFFF] text-balance">
                Find Your Fabric in Calm Steps.
              </h2>
              <p className="font-editorial-serif text-lg text-[#D6D6D3] max-w-xl leading-relaxed">
                Narrow down by curtains, sheers, sofa upholstery, weave, light control, and budget — matched live against our Mumbai archive.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
              <button
                type="button"
                onClick={() => onNavigate('finder')}
                className="inline-flex items-center gap-2.5 bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111] px-7 py-4 text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-4 h-4" />
                <span>Start Fabric Finder</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="inline-flex items-center gap-2 border border-white/35 hover:border-white text-[#FFFFFF] px-6 py-4 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Metre Calculator</span>
              </button>
            </div>
          </div>

          {/* 3 Uniform Curated Collection Edits */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {curatedEdits.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => onBrowseWithFilters({ collectionTag: col.slug })}
                className="group text-left border border-[#D6D6D3] bg-[#FFFFFF] hover:border-[#111111] transition-colors flex flex-col cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F6F5F2] border-b border-[#D6D6D3]">
                  <img
                    src={col.coverImage}
                    alt={col.title}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#A7957E] tabular-nums">
                      {col.kicker} · {col.count} cloths
                    </p>
                    <h3 className="mt-1.5 font-display font-bold text-xl uppercase text-[#111111] group-hover:underline underline-offset-4">
                      {col.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#4D4B47] leading-relaxed">
                      {col.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center justify-between pt-3 border-t border-[#D6D6D3] text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#111111]">
                    <span>Explore Edit</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          SECTION 04 — COMPLIMENTARY HOME CONSULTANCY ("BRING STORE AT YOUR HOME")
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
        <div className="border border-[#D6D6D3] bg-[#FFFFFF] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-7 sm:p-12 lg:p-14 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-[#A7957E]">
                04 · Complimentary Home Atelier
              </p>
              <h2 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] tracking-[-0.025em] uppercase leading-[0.98] text-balance">
                Bring Store at Your Home.
              </h2>
              <p className="font-editorial-serif text-lg text-[#4D4B47] leading-relaxed max-w-xl">
                Compare curated swatch books beside your natural daylight and flooring, or invite our team for laser track and upholstery measurements — complimentary across Mumbai, Navi Mumbai, and Thane.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D6D6D3]">
              <div className="p-5 border-r border-b border-[#D6D6D3] bg-[#F6F5F2]">
                <SwatchBook className="w-4 h-4 text-[#111111] mb-3" strokeWidth={1.6} />
                <h3 className="font-display font-bold text-sm uppercase text-[#111111]">
                  At-Home Swatches
                </h3>
                <p className="mt-1.5 text-xs text-[#4D4B47] leading-relaxed">
                  See full shade books next to your wall finish and woodwork before cutting.
                </p>
              </div>
              <div className="p-5 border-r border-b border-[#D6D6D3] bg-[#F6F5F2]">
                <Ruler className="w-4 h-4 text-[#111111] mb-3" strokeWidth={1.6} />
                <h3 className="font-display font-bold text-sm uppercase text-[#111111]">
                  Site Measurement
                </h3>
                <p className="mt-1.5 text-xs text-[#4D4B47] leading-relaxed">
                  Exact window widths, drops, sofa geometry &amp; room-by-room metre totals.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('booking')}
                className="inline-flex items-center gap-2.5 bg-[#111111] hover:bg-[#000000] text-[#FFFFFF] px-7 py-4 text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Book Home Consultancy</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('for-your-home')}
                className="inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111] px-6 py-4 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Room Guide</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-[#D6D6D3] aspect-[4/3] lg:aspect-auto overflow-hidden bg-[#F6F5F2]">
            <img
              src={MEDIA_ASSETS.swatchConsultPhoto}
              alt="Curated furnishing fabric swatch books prepared for home consultation"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
