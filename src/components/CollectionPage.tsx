import { useMemo, useState } from 'react';
import {
  Bookmark,
  Eye,
  LayoutGrid,
  List,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CURATED_COLLECTIONS, matchesCollectionTag } from '../data/collections';
import {
  COLOUR_FAMILY_META,
  FABRICS,
  MATERIAL_LABELS,
  formatINR,
} from '../data/fabrics';
import {
  WEAVE_CONSTRUCTION_LABELS,
  getFabricPattern,
  getFabricTechnique,
  matchesCollectionUsage,
} from '../data/finderTaxonomy';
import type {
  CartItemMode,
  CollectionFilters,
  ColourFamily,
  Fabric,
  FinderUsageId,
  MaterialType,
  PatternId,
  StockStatus,
  TechniqueId,
  WeavePattern,
} from '../types';
import { FabricSwatch } from './FabricSwatch';
import { QuickViewModal } from './QuickViewModal';

interface CollectionPageProps {
  fabrics?: Fabric[];
  filters: CollectionFilters;
  wishlistIds?: string[];
  recentlyViewedFabrics?: Fabric[];
  activeTargetRoom?: string | null;
  onClearTargetRoom?: () => void;
  onToggleWishlist?: (fabricId: string) => void;
  onRequestRoomAdd?: (
    fabric: Fabric,
    variantId?: string,
    defaultMode?: CartItemMode
  ) => void;
  onChangeFilters: (next: CollectionFilters) => void;
  onResetFilters: () => void;
  onSelectFabric: (fabricId: string) => void;
}

type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
type ViewMode = 'grid' | 'list';

const MATERIALS: MaterialType[] = [
  'linen',
  'cotton',
  'velvet',
  'boucle',
  'chenille',
  'jacquard',
  'suede',
  'leather',
  'sheer',
  'blend',
  'polyester',
];

const COLOUR_FAMILIES: ColourFamily[] = [
  'ivory',
  'neutral',
  'grey',
  'blue',
  'green',
  'earth',
  'rose',
  'gold',
];

const USAGE_OPTIONS: { value: FinderUsageId | 'all'; label: string }[] = [
  { value: 'all', label: 'All Uses' },
  { value: 'curtains', label: 'Curtains' },
  { value: 'sheers', label: 'Sheers' },
  { value: 'upholstery', label: 'Upholstery' },
  { value: 'light-upholstery', label: 'Light Upholstery' },
];

const USAGE_TITLES: Record<FinderUsageId, string> = {
  curtains: 'Curtain Fabrics',
  sheers: 'Sheer Fabrics',
  upholstery: 'Upholstery Fabrics',
  'light-upholstery': 'Light Upholstery Fabrics',
};

const PATTERN_OPTIONS: { value: PatternId | 'all'; label: string }[] = [
  { value: 'all', label: 'Any Pattern' },
  { value: 'plain', label: 'Plain & Solids' },
  { value: 'stripes', label: 'Stripes' },
  { value: 'checks', label: 'Checks' },
  { value: 'floral', label: 'Floral' },
  { value: 'botanical', label: 'Botanical' },
  { value: 'geometric', label: 'Geometric' },
  { value: 'ikat', label: 'Ikat' },
  { value: 'bukhara', label: 'Bukhara' },
  { value: 'indian-traditional', label: 'Indian Traditional' },
  { value: 'paisley', label: 'Paisley' },
  { value: 'damask', label: 'Damask' },
];

const TECHNIQUE_OPTIONS: { value: TechniqueId | 'all'; label: string }[] = [
  { value: 'all', label: 'Any Craft' },
  { value: 'plain', label: 'Solid / Plain' },
  { value: 'textured', label: 'Textured Weave' },
  { value: 'jacquard', label: 'Woven Jacquard' },
  { value: 'embroidered', label: 'Embroidered' },
  { value: 'printed', label: 'Printed' },
  { value: 'multi-tone', label: 'Multi-tone' },
];

const PRICE_OPTIONS: {
  value: NonNullable<CollectionFilters['priceRange']>;
  label: string;
}[] = [
  { value: 'all', label: 'Any Price' },
  { value: 'under-800', label: 'Under ₹800/m' },
  { value: '800-1500', label: '₹800 – ₹1,500/m' },
  { value: '1500-2200', label: '₹1,500 – ₹2,200/m' },
  { value: 'above-2200', label: 'Above ₹2,200/m' },
];

function stockLabel(status: StockStatus): string {
  if (status === 'in-stock') return 'In stock';
  if (status === 'low-stock') return 'Low roll stock';
  if (status === 'unavailable') return 'Out of stock';
  return 'Made to order';
}

export function CollectionPage({
  fabrics = FABRICS,
  filters,
  wishlistIds = [],
  recentlyViewedFabrics = [],
  activeTargetRoom,
  onClearTargetRoom,
  onToggleWishlist,
  onRequestRoomAdd,
  onChangeFilters,
  onResetFilters,
  onSelectFabric,
}: CollectionPageProps) {
  const [sortBy, setSortBy] = useState<SortKey>('featured');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [quickViewFabric, setQuickViewFabric] = useState<Fabric | null>(null);

  const usagePool = useMemo(
    () => fabrics.filter((f) => matchesCollectionUsage(f, filters.usage)),
    [fabrics, filters.usage]
  );

  const supportedMaterials = useMemo(() => {
    return MATERIALS.map((mat) => ({
      id: mat,
      label: MATERIAL_LABELS[mat],
      count: usagePool.filter(
        (f) => f.material === mat || f.fabricCategory === mat
      ).length,
    })).filter((m) => m.count > 0);
  }, [usagePool]);

  const supportedColours = useMemo(() => {
    return COLOUR_FAMILIES.map((cf) => ({
      id: cf,
      ...COLOUR_FAMILY_META[cf],
      count: usagePool.filter(
        (f) =>
          f.colourFamily === cf ||
          f.variants.some((v) => v.colourFamily === cf)
      ).length,
    })).filter((c) => c.count > 0);
  }, [usagePool]);

  const supportedWeaves = useMemo(() => {
    const present = new Set<WeavePattern>();
    usagePool.forEach((f) => present.add(f.weave));
    return Array.from(present).map((w) => ({
      value: w,
      label: WEAVE_CONSTRUCTION_LABELS[w] ?? w,
    }));
  }, [usagePool]);

  const handleUsageChange = (nextUsage: FinderUsageId | 'all') => {
    const nextPool = fabrics.filter((f) => matchesCollectionUsage(f, nextUsage));
    const matValid =
      filters.material === 'all' ||
      nextPool.some(
        (f) =>
          f.material === filters.material ||
          f.fabricCategory === filters.material
      );

    onChangeFilters({
      ...filters,
      usage: nextUsage,
      material: matValid ? filters.material : 'all',
    });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.search.trim()) count++;
    if (filters.colourFamily !== 'all') count++;
    if (filters.material !== 'all') count++;
    if (filters.usage !== 'all') count++;
    if (filters.pattern && filters.pattern !== 'all') count++;
    if (filters.technique && filters.technique !== 'all') count++;
    if (filters.weave && filters.weave !== 'all') count++;
    if (filters.priceRange && filters.priceRange !== 'all') count++;
    if (filters.widthTier && filters.widthTier !== 'all') count++;
    if (filters.performance && filters.performance !== 'all') count++;
    if (filters.collectionTag && filters.collectionTag !== 'all') count++;
    return count;
  }, [filters]);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = usagePool.filter((f) => {
      if (q) {
        const hay = [
          f.name,
          f.sku,
          f.tagline,
          f.composition,
          f.material,
          f.fabricCategory ?? '',
          f.technique ?? '',
          f.pattern ?? '',
          f.weave,
          f.collectionName ?? '',
          ...(f.finderTags ?? []),
          ...f.variants.map((v) => v.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filters.colourFamily !== 'all') {
        const matchesColour =
          f.colourFamily === filters.colourFamily ||
          f.variants.some((v) => v.colourFamily === filters.colourFamily);
        if (!matchesColour) return false;
      }

      if (
        filters.material !== 'all' &&
        f.material !== filters.material &&
        f.fabricCategory !== filters.material
      ) {
        return false;
      }

      if (filters.pattern && filters.pattern !== 'all') {
        if (getFabricPattern(f) !== filters.pattern) return false;
      }

      if (filters.technique && filters.technique !== 'all') {
        if (getFabricTechnique(f) !== filters.technique) return false;
      }

      if (filters.weave && filters.weave !== 'all') {
        if (f.weave !== filters.weave) return false;
      }

      if (filters.priceRange && filters.priceRange !== 'all') {
        if (filters.priceRange === 'under-800' && f.pricePerMetre >= 800) return false;
        if (
          filters.priceRange === '800-1500' &&
          (f.pricePerMetre < 800 || f.pricePerMetre > 1500)
        ) {
          return false;
        }
        if (
          filters.priceRange === '1500-2200' &&
          (f.pricePerMetre <= 1500 || f.pricePerMetre > 2200)
        ) {
          return false;
        }
        if (filters.priceRange === 'above-2200' && f.pricePerMetre <= 2200) return false;
      }

      if (filters.widthTier && filters.widthTier !== 'all') {
        if (filters.widthTier === 'wide' && f.widthCm < 200) return false;
        if (filters.widthTier === 'standard' && f.widthCm >= 200) return false;
      }

      if (filters.performance && filters.performance !== 'all') {
        if (filters.performance === 'easy-care' && !f.easyCare) return false;
        if (
          filters.performance === 'blackout' &&
          f.opacity !== 'blackout' &&
          f.opacity !== 'dimout'
        ) {
          return false;
        }
        if (
          filters.performance === 'high-martindale' &&
          (!f.martindale || f.martindale < 50000)
        ) {
          return false;
        }
      }

      if (filters.collectionTag && filters.collectionTag !== 'all') {
        if (!matchesCollectionTag(f, filters.collectionTag)) return false;
      }

      if (savedOnly && !wishlistIds.includes(f.id)) {
        return false;
      }

      return true;
    });

    if (sortBy === 'newest') {
      return [...list].reverse();
    }
    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.pricePerMetre - b.pricePerMetre);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.pricePerMetre - a.pricePerMetre);
    }
    if (sortBy === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [usagePool, filters, sortBy, savedOnly, wishlistIds]);

  const activeCollectionObj =
    filters.collectionTag && filters.collectionTag !== 'all'
      ? CURATED_COLLECTIONS.find((c) => c.slug === filters.collectionTag)
      : undefined;

  const filterPanelBody = (
    <div className="space-y-6 text-xs">
      {/* Composition / Fabric Type */}
      <div>
        <p className="text-[10.5px] font-mono tracking-[0.14em] uppercase text-[#66635E] mb-2.5">
          Material / Type
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChangeFilters({ ...filters, material: 'all' })}
            className={`px-2.5 py-1.5 text-[11px] border cursor-pointer transition-colors ${
              filters.material === 'all'
                ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                : 'bg-[#FFFFFF] text-[#525252] border-[#D6D6D3] hover:border-[#111111]'
            }`}
          >
            All
          </button>
          {supportedMaterials.map((mat) => {
            const active = filters.material === mat.id;
            return (
              <button
                key={mat.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    material: active ? 'all' : mat.id,
                  })
                }
                className={`px-2.5 py-1.5 text-[11px] border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                <span>{mat.label}</span>
                <span className="ml-1 font-mono text-[10px] opacity-60 tabular-nums">
                  {mat.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Colour Palette */}
      <div className="pt-5 border-t border-[#D6D6D3]">
        <p className="text-[10.5px] font-mono tracking-[0.14em] uppercase text-[#66635E] mb-2.5">
          Colour Palette
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChangeFilters({ ...filters, colourFamily: 'all' })}
            className={`px-2.5 py-1.5 text-[11px] border cursor-pointer transition-colors ${
              filters.colourFamily === 'all'
                ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                : 'bg-[#FFFFFF] text-[#525252] border-[#D6D6D3] hover:border-[#111111]'
            }`}
          >
            Any
          </button>
          {supportedColours.map((cf) => {
            const active = filters.colourFamily === cf.id;
            return (
              <button
                key={cf.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    colourFamily: active ? 'all' : cf.id,
                  })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 border border-black/20 shrink-0"
                  style={{ backgroundColor: cf.swatch }}
                />
                <span>{cf.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pattern, Craft, Weave, Price, Width, Performance, Curated Edit */}
      <div className="pt-5 border-t border-[#D6D6D3] space-y-3.5">
        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Pattern
          </span>
          <select
            value={filters.pattern ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                pattern: e.target.value as PatternId | 'all',
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            {PATTERN_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Design Craft
          </span>
          <select
            value={filters.technique ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                technique: e.target.value as TechniqueId | 'all',
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            {TECHNIQUE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Weave / Texture
          </span>
          <select
            value={filters.weave ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                weave: e.target.value as WeavePattern | 'all',
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            <option value="all">Any Weave</option>
            {supportedWeaves.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Price Tier
          </span>
          <select
            value={filters.priceRange ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                priceRange: e.target.value as CollectionFilters['priceRange'],
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            {PRICE_OPTIONS.map((pr) => (
              <option key={pr.value} value={pr.value}>
                {pr.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Roll Width
          </span>
          <select
            value={filters.widthTier ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                widthTier: e.target.value as CollectionFilters['widthTier'],
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            <option value="all">All Widths</option>
            <option value="wide">Wide-Width (200 cm+ seamless drops)</option>
            <option value="standard">Standard Roll (135 – 155 cm)</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Performance
          </span>
          <select
            value={filters.performance ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                performance: e.target.value as CollectionFilters['performance'],
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            <option value="all">Any Performance</option>
            <option value="easy-care">Easy-Care</option>
            <option value="blackout">Dimout &amp; Blackout</option>
            <option value="high-martindale">50k+ Martindale Rubs</option>
          </select>
        </label>

        <label className="block">
          <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#66635E] mb-1.5">
            Curated Edit
          </span>
          <select
            value={filters.collectionTag ?? 'all'}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                collectionTag: e.target.value,
              })
            }
            className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-xs text-[#111111]"
          >
            <option value="all">All Collections</option>
            {CURATED_COLLECTIONS.map((col) => (
              <option key={col.id} value={col.slug}>
                {col.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {activeFilterCount > 0 && (
        <div className="pt-4 border-t border-[#D6D6D3]">
          <button
            type="button"
            onClick={onResetFilters}
            className="w-full border border-[#111111] bg-[#FFFFFF] hover:bg-[#111111] hover:text-[#FFFFFF] text-[#111111] py-2.5 text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            Reset All Filters ({activeFilterCount})
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-16">
      {activeTargetRoom && (
        <div className="mb-6 px-4 py-3 bg-[#F6F5F2] border border-[#111111] flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="text-[#111111]">
            Selecting fabrics for <span className="font-semibold">{activeTargetRoom}</span> — click{' '}
            <span className="font-semibold">+ Add to room</span> on any cloth card.
          </p>
          {onClearTargetRoom && (
            <button
              type="button"
              onClick={onClearTargetRoom}
              className="text-[#525252] hover:text-[#111111] underline underline-offset-4 cursor-pointer"
            >
              Clear room context
            </button>
          )}
        </div>
      )}

      {/* Architectural Editorial Header */}
      <div className="pb-6 border-b border-[#D6D6D3] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
            {activeCollectionObj ? activeCollectionObj.kicker : 'Archive Catalogue'}
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
            {activeCollectionObj
              ? activeCollectionObj.title
              : filters.usage !== 'all'
                ? USAGE_TITLES[filters.usage]
                : 'Shop Fabrics.'}
          </h1>
          {activeCollectionObj && (
            <p className="mt-2.5 font-editorial-serif text-base text-[#525252] max-w-2xl">
              {activeCollectionObj.description}
            </p>
          )}
        </div>
        <p className="text-xs font-mono text-[#66635E] tabular-nums uppercase tracking-[0.08em]">
          Showing {filtered.length} of {fabrics.length} cloths
        </p>
      </div>

      {/* Top Controls Bar: Search, Usage Segmented Control, View & Sort */}
      <div className="py-5 border-b border-[#D6D6D3] flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 flex-1">
          <label className="relative flex-1 max-w-md block">
            <span className="sr-only">Search fabrics</span>
            <Search className="w-4 h-4 text-[#66635E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                onChangeFilters({ ...filters, search: e.target.value })
              }
              placeholder="Search name, linen, velvet, ikat, shade, SKU..."
              className="w-full bg-[#FFFFFF] border border-[#D6D6D3] pl-9 pr-8 py-2.5 text-sm text-[#111111] placeholder:text-[#66635E] focus:border-[#111111]"
            />
            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onChangeFilters({ ...filters, search: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66635E] hover:text-[#111111] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </label>

          {/* Usage Bar */}
          <div
            role="group"
            aria-label="Filter by usage"
            className="inline-flex flex-wrap border border-[#D6D6D3] bg-[#F6F5F2] p-0.5 self-start"
          >
            {USAGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleUsageChange(opt.value)}
                className={`px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] whitespace-nowrap cursor-pointer transition-colors ${
                  filters.usage === opt.value
                    ? 'bg-[#111111] text-[#FFFFFF]'
                    : 'text-[#525252] hover:text-[#111111]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
          {wishlistIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSavedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                savedOnly
                  ? 'border-[#111111] bg-[#111111] text-[#FFFFFF]'
                  : 'border-[#D6D6D3] bg-[#FFFFFF] text-[#111111] hover:border-[#111111]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={savedOnly ? 'currentColor' : 'none'} />
              <span>Saved ({wishlistIds.length})</span>
            </button>
          )}

          {/* Desktop Sidebar Toggle */}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="hidden lg:inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#F6F5F2] px-3.5 py-2 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {sidebarOpen ? 'Hide Filters' : 'Show Filters'}
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </span>
          </button>

          {/* Mobile Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className={`lg:hidden inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
              mobileFiltersOpen
                ? 'border-[#111111] bg-[#111111] text-[#FFFFFF]'
                : 'border-[#111111] bg-[#FFFFFF] text-[#111111]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </span>
          </button>

          {/* Grid / List View */}
          <div className="inline-flex border border-[#D6D6D3] bg-[#F6F5F2] p-0.5">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#111111] text-[#FFFFFF]' : 'text-[#525252]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`p-1.5 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#111111] text-[#FFFFFF]' : 'text-[#525252]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#525252]">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort fabrics"
              className="bg-[#FFFFFF] border border-[#D6D6D3] px-2.5 py-2 text-xs text-[#111111] focus:border-[#111111]"
            >
              <option value="featured">Featured</option>
              <option value="newest">New arrivals</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="name-asc">Name: A to Z</option>
            </select>
          </label>
        </div>
      </div>

      {/* Mobile Collapsible Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="lg:hidden py-6 border-b border-[#D6D6D3] bg-[#F6F5F2] px-4">
          {filterPanelBody}
        </div>
      )}

      {/* Main Content Layout: Optional Architectural Desktop Filter Rail + Product Grid */}
      <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {sidebarOpen && (
          <aside
            aria-label="Architectural fabric filters"
            className="hidden lg:block lg:col-span-3 border border-[#D6D6D3] bg-[#F6F5F2] p-5 sticky top-24"
          >
            <div className="flex items-center justify-between pb-3.5 mb-5 border-b border-[#D6D6D3]">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#111111]">
                Refine Archive
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="text-[11px] text-[#111111] underline underline-offset-4 cursor-pointer"
                >
                  Clear ({activeFilterCount})
                </button>
              )}
            </div>
            {filterPanelBody}
          </aside>
        )}

        <div className={sidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'}>
          {filtered.length === 0 ? (
            <div className="py-20 text-center border border-[#D6D6D3] bg-[#F6F5F2] p-8">
              <h2 className="font-display font-bold text-2xl uppercase text-[#111111]">
                No fabrics match those filters.
              </h2>
              <p className="mt-2 text-sm text-[#525252]">
                Try adjusting your fabric type, pattern, price tier, or colour selection.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-5 px-6 py-3 text-xs font-mono uppercase tracking-[0.12em] bg-[#111111] hover:bg-black text-[#FFFFFF] cursor-pointer"
              >
                Show all {fabrics.length} fabrics
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                sidebarOpen ? 'xl:grid-cols-3' : 'lg:grid-cols-4'
              } gap-6`}
            >
              {filtered.map((fabric) => {
                const activeVariant =
                  filters.colourFamily !== 'all'
                    ? (fabric.variants.find(
                        (v) => v.colourFamily === filters.colourFamily
                      ) ?? fabric.variants[0])
                    : fabric.variants[0];
                const isSaved = wishlistIds.includes(fabric.id);
                const sellingUnit = fabric.sellingUnit ?? 'metre';

                return (
                  <article
                    key={fabric.id}
                    className="group flex flex-col bg-[#FFFFFF] border border-[#D6D6D3] hover:border-[#111111] transition-colors p-3.5"
                  >
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => onSelectFabric(fabric.id)}
                        className="text-left w-full block cursor-pointer focus-visible:outline-2"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#F6F5F2] border border-[#D6D6D3]">
                          <FabricSwatch
                            hex={activeVariant.hex}
                            accentHex={activeVariant.accentHex}
                            weave={fabric.weave}
                            opacity={fabric.opacity}
                            view="flat"
                            photoUrl={fabric.photoUrl}
                            className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                            label={`${fabric.name} swatch in ${activeVariant.name}`}
                          />
                        </div>
                      </button>

                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuickViewFabric(fabric);
                          }}
                          aria-label={`Quick view ${fabric.name}`}
                          title="Quick view"
                          className="w-8 h-8 flex items-center justify-center border border-[#D6D6D3] bg-[#FFFFFF]/95 text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {onToggleWishlist && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleWishlist(fabric.id);
                            }}
                            aria-label={isSaved ? `Remove ${fabric.name} from wishlist` : `Save ${fabric.name}`}
                            title={isSaved ? 'Saved' : 'Save fabric'}
                            className={`w-8 h-8 flex items-center justify-center border transition-colors cursor-pointer ${
                              isSaved
                                ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                                : 'bg-[#FFFFFF]/95 text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pt-4 flex flex-col flex-1 justify-between">
                      <button
                        type="button"
                        onClick={() => onSelectFabric(fabric.id)}
                        className="text-left cursor-pointer"
                      >
                        <p className="font-mono text-[10px] text-[#66635E] uppercase tracking-[0.08em]">
                          {fabric.sku} · {MATERIAL_LABELS[fabric.material]}
                        </p>
                        <div className="mt-1.5 flex items-baseline justify-between gap-2">
                          <h2 className="font-display font-bold text-base uppercase text-[#111111] tracking-[-0.01em] group-hover:underline underline-offset-4 truncate">
                            {fabric.name}
                          </h2>
                          <span className="font-mono text-xs font-medium tabular-nums text-[#111111] whitespace-nowrap shrink-0">
                            {formatINR(fabric.pricePerMetre)}/{sellingUnit === 'metre' ? 'm' : sellingUnit}
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] font-mono text-[#66635E]">
                          {fabric.widthCm} cm · {stockLabel(fabric.stockStatus)}
                          {fabric.swatchAvailable !== false ? ' · Swatch ready' : ''}
                        </p>
                      </button>

                      <div className="mt-3.5 pt-3 border-t border-[#D6D6D3] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 min-w-0">
                          {fabric.variants.slice(0, 5).map((v) => (
                            <span
                              key={v.id}
                              title={v.name}
                              className="w-3.5 h-3.5 border border-black/20 shrink-0"
                              style={{ backgroundColor: v.hex }}
                            />
                          ))}
                          <span className="ml-1 text-[11px] font-mono text-[#66635E] truncate">
                            {fabric.variants.length}{' '}
                            {fabric.variants.length === 1 ? 'shade' : 'shades'}
                          </span>
                        </div>

                        {onRequestRoomAdd && (
                          <button
                            type="button"
                            onClick={() =>
                              onRequestRoomAdd(
                                fabric,
                                activeVariant.id,
                                fabric.opacity === 'sheer' || fabric.material === 'sheer'
                                  ? 'sheers'
                                  : fabric.use === 'upholstery'
                                    ? 'upholstery'
                                    : 'curtains'
                              )
                            }
                            className="inline-flex items-center gap-1 border border-[#D6D6D3] hover:border-[#111111] bg-[#F6F5F2] hover:bg-[#FFFFFF] px-2.5 py-1 text-[10.5px] font-mono uppercase text-[#111111] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add to room</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-[#D6D6D3] border border-[#D6D6D3] bg-[#FFFFFF]">
              {filtered.map((fabric) => {
                const activeVariant =
                  filters.colourFamily !== 'all'
                    ? (fabric.variants.find(
                        (v) => v.colourFamily === filters.colourFamily
                      ) ?? fabric.variants[0])
                    : fabric.variants[0];
                const isSaved = wishlistIds.includes(fabric.id);
                return (
                  <div
                    key={fabric.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectFabric(fabric.id)}
                        className="w-24 h-28 shrink-0 border border-[#D6D6D3] overflow-hidden cursor-pointer bg-[#F6F5F2]"
                      >
                        <FabricSwatch
                          hex={activeVariant.hex}
                          accentHex={activeVariant.accentHex}
                          weave={fabric.weave}
                          opacity={fabric.opacity}
                          view="flat"
                          photoUrl={fabric.photoUrl}
                          className="w-full h-full"
                          label={fabric.name}
                        />
                      </button>
                      <div className="min-w-0">
                        <p className="font-mono text-[10.5px] text-[#66635E]">
                          {fabric.sku} · {MATERIAL_LABELS[fabric.material]} · {fabric.widthCm} cm · {fabric.gsm} gsm
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelectFabric(fabric.id)}
                          className="font-display font-bold text-lg uppercase text-[#111111] hover:underline underline-offset-4 text-left cursor-pointer"
                        >
                          {fabric.name}
                        </button>
                        <p className="text-xs text-[#525252] truncate mt-0.5">
                          {fabric.composition} · {fabric.variants.length} shades
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <span className="font-mono text-sm text-[#111111] tabular-nums mr-2">
                        {formatINR(fabric.pricePerMetre)}/m
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuickViewFabric(fabric)}
                        className="border border-[#D6D6D3] hover:border-[#111111] px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                      >
                        Quick View
                      </button>
                      {onRequestRoomAdd && (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestRoomAdd(
                              fabric,
                              activeVariant.id,
                              fabric.opacity === 'sheer' || fabric.material === 'sheer'
                                ? 'sheers'
                                : fabric.use === 'upholstery'
                                  ? 'upholstery'
                                  : 'curtains'
                            )
                          }
                          className="bg-[#111111] text-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                        >
                          + Add to Room
                        </button>
                      )}
                      {onToggleWishlist && (
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(fabric.id)}
                          aria-label="Toggle save"
                          className="p-2 border border-[#D6D6D3] text-[#111111] cursor-pointer"
                        >
                          <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recently Viewed Strip */}
      {recentlyViewedFabrics.length > 0 && (
        <section className="mt-20 pt-10 border-t border-[#D6D6D3]">
          <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#A7957E] mb-1.5">
            Continue Comparing
          </p>
          <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111] mb-6">
            Recently Viewed Fabrics
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {recentlyViewedFabrics.map((item) => {
              const v = item.variants[0];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectFabric(item.id)}
                  className="w-52 shrink-0 text-left bg-[#FFFFFF] border border-[#D6D6D3] hover:border-[#111111] transition-colors p-3 cursor-pointer"
                >
                  <div className="aspect-[4/5] bg-[#F6F5F2] border border-[#D6D6D3] overflow-hidden">
                    <FabricSwatch
                      hex={v.hex}
                      accentHex={v.accentHex}
                      weave={item.weave}
                      opacity={item.opacity}
                      view="flat"
                      photoUrl={item.photoUrl}
                      className="w-full h-full"
                      label={item.name}
                    />
                  </div>
                  <p className="mt-3 font-display font-bold text-sm uppercase text-[#111111] truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] font-mono text-[#66635E] mt-0.5 tabular-nums">
                    {formatINR(item.pricePerMetre)}/m
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick View Modal */}
      <QuickViewModal
        fabric={quickViewFabric}
        isSaved={quickViewFabric ? wishlistIds.includes(quickViewFabric.id) : false}
        onClose={() => setQuickViewFabric(null)}
        onToggleWishlist={onToggleWishlist}
        onOpenFull={(id) => onSelectFabric(id)}
        onRequestRoomAdd={onRequestRoomAdd}
      />
    </div>
  );
}
