import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { COLOUR_FAMILY_META, FABRICS, MATERIAL_LABELS, formatINR } from '../data/fabrics';
import { WEAVE_CONSTRUCTION_LABELS, matchesCollectionUsage } from '../data/finderTaxonomy';
import {
  BROWSE_CATEGORY_TITLES,
  BROWSE_SORT_OPTIONS,
  PATTERN_LABELS,
  PRICE_BRACKETS,
  TECHNIQUE_LABELS,
  findBrowseCloseOptions,
  getBrowseSupportedOptions,
  matchesBrowseFilters,
  sortBrowseFabrics,
  type BrowsePerformance,
  type BrowsePriceRange,
  type BrowseSortKey,
} from '../lib/browseEngine';
import type {
  CartItemMode,
  CollectionFilters,
  ColourFamily,
  Fabric,
  FinderUsageId,
  MaterialType,
  PatternId,
  TechniqueId,
  WeavePattern,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

interface CollectionPageProps {
  fabrics?: Fabric[];
  filters: CollectionFilters;
  sortBy?: BrowseSortKey;
  savedOnly?: boolean;
  visibleCount?: number;
  wishlistIds?: string[];
  activeTargetRoom?: string | null;
  onClearTargetRoom?: () => void;
  onToggleWishlist?: (fabricId: string) => void;
  onRequestRoomAdd?: (
    fabric: Fabric,
    variantId?: string,
    defaultMode?: CartItemMode
  ) => void;
  onChangeFilters: (next: CollectionFilters) => void;
  onChangeSortBy?: (next: BrowseSortKey) => void;
  onChangeSavedOnly?: (next: boolean) => void;
  onChangeVisibleCount?: (next: number) => void;
  onResetFilters: () => void;
  onSelectFabric: (fabricId: string) => void;
  onOpenWhatsAppEnquiry?: (prefillMessage?: string) => void;
}

const BATCH_SIZE = 12;

export function CollectionPage({
  fabrics = FABRICS,
  filters,
  sortBy: controlledSortBy,
  savedOnly: controlledSavedOnly,
  visibleCount: controlledVisibleCount,
  wishlistIds = [],
  activeTargetRoom,
  onClearTargetRoom,
  onToggleWishlist,
  onRequestRoomAdd,
  onChangeFilters,
  onChangeSortBy,
  onChangeSavedOnly,
  onChangeVisibleCount,
  onResetFilters,
  onSelectFabric,
  onOpenWhatsAppEnquiry,
}: CollectionPageProps) {
  const [localSortBy, setLocalSortBy] = useState<BrowseSortKey>('featured');
  const [localSavedOnly, setLocalSavedOnly] = useState(false);
  const [localVisibleCount, setLocalVisibleCount] = useState(BATCH_SIZE);

  const sortBy = controlledSortBy ?? localSortBy;
  const savedOnly = controlledSavedOnly ?? localSavedOnly;
  const visibleCount = controlledVisibleCount ?? localVisibleCount;

  const setSortBy = (next: BrowseSortKey) => {
    setLocalSortBy(next);
    onChangeSortBy?.(next);
  };

  const setSavedOnly = (next: boolean) => {
    setLocalSavedOnly(next);
    onChangeSavedOnly?.(next);
  };

  const setVisibleCount = (next: number) => {
    setLocalVisibleCount(next);
    onChangeVisibleCount?.(next);
  };

  const [closeVisibleCount, setCloseVisibleCount] = useState(BATCH_SIZE);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);
  const [desktopColourOpen, setDesktopColourOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [mobileSortOpen, setMobileSortOpen] = useState(false);

  const colourDropdownRef = useRef<HTMLDivElement | null>(null);
  const exactSentinelRef = useRef<HTMLDivElement | null>(null);
  const closeSentinelRef = useRef<HTMLDivElement | null>(null);

  // Close desktop colour popover on outside click or Escape
  useEffect(() => {
    if (!desktopColourOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        colourDropdownRef.current &&
        !colourDropdownRef.current.contains(e.target as Node)
      ) {
        setDesktopColourOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDesktopColourOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopColourOpen]);

  // Close mobile sheets on Escape and prevent background scroll
  useEffect(() => {
    if (!mobileFilterOpen && !mobileSortOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileFilterOpen(false);
        setMobileSortOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileFilterOpen, mobileSortOpen]);

  const supported = useMemo(
    () => getBrowseSupportedOptions(fabrics, filters.usage),
    [fabrics, filters.usage]
  );

  const updateFiltersAndResetBatch = (next: CollectionFilters) => {
    setVisibleCount(BATCH_SIZE);
    setCloseVisibleCount(BATCH_SIZE);
    onChangeFilters(next);
  };

  const handleUsageChange = (nextUsage: FinderUsageId | 'all') => {
    const nextSupported = getBrowseSupportedOptions(fabrics, nextUsage);

    const hasMat =
      filters.material === 'all' ||
      nextSupported.materials.some((m) => m.id === filters.material);
    const hasCol =
      filters.colourFamily === 'all' ||
      nextSupported.colours.some((c) => c.id === filters.colourFamily);
    const hasPrice =
      !filters.priceRange ||
      filters.priceRange === 'all' ||
      nextSupported.prices.some((p) => p.value === filters.priceRange);
    const hasPat =
      !filters.pattern ||
      filters.pattern === 'all' ||
      nextSupported.patterns.some((p) => p.value === filters.pattern);
    const hasTech =
      !filters.technique ||
      filters.technique === 'all' ||
      nextSupported.techniques.some((t) => t.value === filters.technique);
    const hasWeave =
      !filters.weave ||
      filters.weave === 'all' ||
      nextSupported.weaves.some((w) => w.value === filters.weave);
    const hasWidth =
      !filters.widthTier ||
      filters.widthTier === 'all' ||
      nextSupported.widths.some((w) => w.value === filters.widthTier);
    const hasPerf =
      !filters.performance ||
      filters.performance === 'all' ||
      nextSupported.performances.some((p) => p.value === filters.performance);

    updateFiltersAndResetBatch({
      ...filters,
      usage: nextUsage,
      material: hasMat ? filters.material : 'all',
      colourFamily: hasCol ? filters.colourFamily : 'all',
      priceRange: hasPrice ? filters.priceRange : 'all',
      pattern: hasPat ? filters.pattern : 'all',
      technique: hasTech ? filters.technique : 'all',
      weave: hasWeave ? filters.weave : 'all',
      widthTier: hasWidth ? filters.widthTier : 'all',
      performance: hasPerf ? filters.performance : 'all',
    });
  };

  const handleClearAll = () => {
    setSavedOnly(false);
    setVisibleCount(BATCH_SIZE);
    setCloseVisibleCount(BATCH_SIZE);
    onResetFilters();
  };

  const exactMatches = useMemo(() => {
    const matched = fabrics.filter((f) =>
      matchesBrowseFilters(f, filters, savedOnly, wishlistIds)
    );
    return sortBrowseFabrics(matched, sortBy);
  }, [fabrics, filters, savedOnly, wishlistIds, sortBy]);

  const closeOptions = useMemo(() => {
    const alts = findBrowseCloseOptions(
      fabrics,
      filters,
      exactMatches,
      savedOnly,
      wishlistIds
    );
    if (exactMatches.length === 0) {
      return alts;
    }
    // Preserve sort preference only inside close options tier if requested
    return alts;
  }, [fabrics, filters, exactMatches, savedOnly, wishlistIds]);

  const visibleExact = useMemo(
    () => exactMatches.slice(0, visibleCount),
    [exactMatches, visibleCount]
  );

  const visibleCloseOptions = useMemo(
    () => closeOptions.slice(0, closeVisibleCount),
    [closeOptions, closeVisibleCount]
  );

  const hasMoreExact = visibleCount < exactMatches.length;
  const hasMoreClose = closeVisibleCount < closeOptions.length;

  // Automatic batch loading while scrolling (12 at a time)
  useEffect(() => {
    const el = exactSentinelRef.current;
    if (!el || !hasMoreExact) return;
    if (typeof IntersectionObserver === 'undefined') return;
    let triggered = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!triggered && entries.some((entry) => entry.isIntersecting)) {
          triggered = true;
          observer.disconnect();
          setVisibleCount(Math.min(exactMatches.length, visibleCount + BATCH_SIZE));
        }
      },
      { rootMargin: '100px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreExact, visibleCount, exactMatches.length]);

  useEffect(() => {
    const el = closeSentinelRef.current;
    if (!el || !hasMoreClose) return;
    if (typeof IntersectionObserver === 'undefined') return;
    let triggered = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!triggered && entries.some((entry) => entry.isIntersecting)) {
          triggered = true;
          observer.disconnect();
          setCloseVisibleCount((prev) => Math.min(closeOptions.length, prev + BATCH_SIZE));
        }
      },
      { rootMargin: '100px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreClose, closeVisibleCount, closeOptions.length]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];

    if (filters.search.trim()) {
      chips.push({
        key: 'search',
        label: `Search: "${filters.search.trim()}"`,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, search: '' }),
      });
    }
    if (filters.usage !== 'all') {
      const catLabel =
        supported.categories.find((c) => c.value === filters.usage)?.label ?? filters.usage;
      chips.push({
        key: 'usage',
        label: catLabel,
        onRemove: () => handleUsageChange('all'),
      });
    }
    if (filters.colourFamily !== 'all') {
      chips.push({
        key: 'colour',
        label: COLOUR_FAMILY_META[filters.colourFamily]?.label ?? filters.colourFamily,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, colourFamily: 'all' }),
      });
    }
    if (filters.priceRange && filters.priceRange !== 'all') {
      const pLabel =
        PRICE_BRACKETS.find((p) => p.value === filters.priceRange)?.label ?? filters.priceRange;
      chips.push({
        key: 'price',
        label: pLabel,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, priceRange: 'all' }),
      });
    }
    if (filters.material !== 'all') {
      chips.push({
        key: 'material',
        label: MATERIAL_LABELS[filters.material] ?? filters.material,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, material: 'all' }),
      });
    }
    if (filters.pattern && filters.pattern !== 'all') {
      chips.push({
        key: 'pattern',
        label: PATTERN_LABELS[filters.pattern] ?? filters.pattern,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, pattern: 'all' }),
      });
    }
    if (filters.technique && filters.technique !== 'all') {
      chips.push({
        key: 'technique',
        label: TECHNIQUE_LABELS[filters.technique] ?? filters.technique,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, technique: 'all' }),
      });
    }
    if (filters.weave && filters.weave !== 'all') {
      chips.push({
        key: 'weave',
        label: WEAVE_CONSTRUCTION_LABELS[filters.weave] ?? filters.weave,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, weave: 'all' }),
      });
    }
    if (filters.widthTier && filters.widthTier !== 'all') {
      chips.push({
        key: 'width',
        label: filters.widthTier === 'wide' ? 'Wide-width (200 cm+)' : 'Standard roll',
        onRemove: () => updateFiltersAndResetBatch({ ...filters, widthTier: 'all' }),
      });
    }
    if (filters.performance && filters.performance !== 'all') {
      const perfLabel =
        supported.performances.find((p) => p.value === filters.performance)?.label ??
        filters.performance;
      chips.push({
        key: 'performance',
        label: perfLabel,
        onRemove: () => updateFiltersAndResetBatch({ ...filters, performance: 'all' }),
      });
    }
    if (savedOnly) {
      chips.push({
        key: 'savedOnly',
        label: 'Saved for visit',
        onRemove: () => setSavedOnly(false),
      });
    }
    return chips;
  }, [filters, savedOnly, supported]);

  const moreFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.material !== 'all') count++;
    if (filters.pattern && filters.pattern !== 'all') count++;
    if (filters.technique && filters.technique !== 'all') count++;
    if (filters.weave && filters.weave !== 'all') count++;
    if (filters.widthTier && filters.widthTier !== 'all') count++;
    if (filters.performance && filters.performance !== 'all') count++;
    if (savedOnly) count++;
    return count;
  }, [filters, savedOnly]);

  const mobileSheetFilterCount = useMemo(() => {
    let count = moreFiltersCount;
    if (filters.colourFamily !== 'all') count++;
    if (filters.priceRange && filters.priceRange !== 'all') count++;
    return count;
  }, [filters.colourFamily, filters.priceRange, moreFiltersCount]);

  const usagePoolCount = useMemo(
    () => fabrics.filter((f) => matchesCollectionUsage(f, filters.usage)).length,
    [fabrics, filters.usage]
  );

  const buildWhatsAppPrefill = () => {
    const parts: string[] = [];
    if (filters.usage !== 'all') parts.push(`Category: ${filters.usage}`);
    if (filters.search.trim()) parts.push(`Search: ${filters.search.trim()}`);
    if (filters.colourFamily !== 'all') {
      parts.push(`Colour: ${COLOUR_FAMILY_META[filters.colourFamily]?.label}`);
    }
    if (filters.priceRange && filters.priceRange !== 'all') {
      parts.push(
        `Price: ${PRICE_BRACKETS.find((p) => p.value === filters.priceRange)?.label ?? filters.priceRange}`
      );
    }
    if (filters.performance && filters.performance !== 'all') {
      parts.push(`Performance: ${filters.performance}`);
    }
    return parts.length > 0
      ? `Hello ALFY HOMES, I couldn't find an exact match in Browse (${parts.join(' · ')}). Can you help me with suitable fabrics?`
      : 'Hello ALFY HOMES, could you suggest suitable furnishing fabrics for my home?';
  };

  const renderMoreFilterFields = (idPrefix: string) => {
    const hasAnyMoreOption =
      supported.materials.length > 0 ||
      supported.patterns.length > 0 ||
      supported.techniques.length > 0 ||
      supported.weaves.length > 0 ||
      supported.widths.length > 0 ||
      supported.performances.length > 0 ||
      wishlistIds.length > 0;

    if (!hasAnyMoreOption) {
      return (
        <p className="text-xs text-[#5C5852]">
          No additional filter options are available for this selection.
        </p>
      );
    }

    return (
      <div className="space-y-4">
        {supported.materials.length > 0 && (
          <div>
            <p className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-2">
              Material
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateFiltersAndResetBatch({ ...filters, material: 'all' })}
                className={`px-3 py-1.5 min-h-[38px] text-xs border cursor-pointer transition-colors ${
                  filters.material === 'all'
                    ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                    : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                Any
              </button>
              {supported.materials.map((mat) => {
                const active = filters.material === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() =>
                      updateFiltersAndResetBatch({
                        ...filters,
                        material: active ? 'all' : (mat.id as MaterialType),
                      })
                    }
                    className={`px-3 py-1.5 min-h-[38px] text-xs border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                        : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                    }`}
                  >
                    {mat.label}{' '}
                    <span className="font-mono text-[10px] opacity-65 tabular-nums">
                      ({mat.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {supported.patterns.length > 0 && (
            <label htmlFor={`${idPrefix}-pattern`} className="block">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                Pattern
              </span>
              <select
                id={`${idPrefix}-pattern`}
                value={filters.pattern ?? 'all'}
                onChange={(e) =>
                  updateFiltersAndResetBatch({
                    ...filters,
                    pattern: e.target.value as PatternId | 'all',
                  })
                }
                className="w-full min-h-[42px] bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-xs text-[#2B2B2B] focus:border-[#2B2B2B]"
              >
                <option value="all">Any pattern</option>
                {supported.patterns.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label} ({p.count})
                  </option>
                ))}
              </select>
            </label>
          )}

          {supported.techniques.length > 0 && (
            <label htmlFor={`${idPrefix}-technique`} className="block">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                Craft
              </span>
              <select
                id={`${idPrefix}-technique`}
                value={filters.technique ?? 'all'}
                onChange={(e) =>
                  updateFiltersAndResetBatch({
                    ...filters,
                    technique: e.target.value as TechniqueId | 'all',
                  })
                }
                className="w-full min-h-[42px] bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-xs text-[#2B2B2B] focus:border-[#2B2B2B]"
              >
                <option value="all">Any craft</option>
                {supported.techniques.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label} ({t.count})
                  </option>
                ))}
              </select>
            </label>
          )}

          {supported.weaves.length > 0 && (
            <label htmlFor={`${idPrefix}-weave`} className="block">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                Weave
              </span>
              <select
                id={`${idPrefix}-weave`}
                value={filters.weave ?? 'all'}
                onChange={(e) =>
                  updateFiltersAndResetBatch({
                    ...filters,
                    weave: e.target.value as WeavePattern | 'all',
                  })
                }
                className="w-full min-h-[42px] bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-xs text-[#2B2B2B] focus:border-[#2B2B2B]"
              >
                <option value="all">Any weave</option>
                {supported.weaves.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label} ({w.count})
                  </option>
                ))}
              </select>
            </label>
          )}

          {supported.widths.length > 0 && (
            <label htmlFor={`${idPrefix}-width`} className="block">
              <span className="block text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-1">
                Roll width
              </span>
              <select
                id={`${idPrefix}-width`}
                value={filters.widthTier ?? 'all'}
                onChange={(e) =>
                  updateFiltersAndResetBatch({
                    ...filters,
                    widthTier: e.target.value as CollectionFilters['widthTier'],
                  })
                }
                className="w-full min-h-[42px] bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-xs text-[#2B2B2B] focus:border-[#2B2B2B]"
              >
                <option value="all">All widths</option>
                {supported.widths.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label} ({w.count})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {(supported.performances.length > 0 || wishlistIds.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {supported.performances.map((perf) => {
              const active = filters.performance === perf.value;
              return (
                <button
                  key={perf.value}
                  type="button"
                  onClick={() =>
                    updateFiltersAndResetBatch({
                      ...filters,
                      performance: active ? 'all' : (perf.value as BrowsePerformance),
                    })
                  }
                  className={`px-3 py-1.5 min-h-[38px] text-xs border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                  }`}
                >
                  {perf.label}{' '}
                  <span className="font-mono text-[10px] opacity-65 tabular-nums">
                    ({perf.count})
                  </span>
                </button>
              );
            })}

            {wishlistIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSavedOnly(!savedOnly)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs border cursor-pointer transition-colors ${
                  savedOnly
                    ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                    : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={savedOnly ? 'currentColor' : 'none'} />
                <span>Saved only ({wishlistIds.length})</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderFabricCard = (
    fabric: Fabric,
    options?: {
      differenceLabel?: string;
      preferredVariantId?: string;
    }
  ) => {
    const activeVariant =
      (options?.preferredVariantId
        ? fabric.variants.find((v) => v.id === options.preferredVariantId)
        : undefined) ??
      (filters.colourFamily !== 'all'
        ? (fabric.variants.find((v) => v.colourFamily === filters.colourFamily) ??
          fabric.variants[0])
        : fabric.variants[0]);
    const isSaved = wishlistIds.includes(fabric.id);
    const sellingUnit = fabric.sellingUnit ?? 'metre';
    const unitShort =
      sellingUnit === 'metre' ? 'm' : sellingUnit === 'yard' ? 'yd' : 'pc';

    return (
      <article
        key={fabric.id}
        className={`group flex flex-col bg-[#FBF8F3] border transition-colors ${
          options?.differenceLabel
            ? 'border-[#B08D57] hover:border-[#2B2B2B]'
            : 'border-[#D9D1C4] hover:border-[#2B2B2B]'
        }`}
      >
        <div className="relative">
          <button
            type="button"
            onClick={() => onSelectFabric(fabric.id)}
            className="text-left w-full block cursor-pointer focus-visible:outline-2"
          >
            <div className="aspect-[4/5] w-full overflow-hidden bg-[#F7F2EA] border-b border-[#D9D1C4]">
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

          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(fabric.id);
              }}
              aria-label={
                isSaved ? `Remove ${fabric.name} from saved` : `Save ${fabric.name}`
              }
              title={isSaved ? 'Saved' : 'Save'}
              className={`absolute top-2 right-2 w-10 h-10 flex items-center justify-center border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                  : 'bg-[#FBF8F3]/95 text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
              }`}
            >
              <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        <div className="p-2.5 sm:p-3.5 flex flex-col flex-1 justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectFabric(fabric.id)}
            className="text-left cursor-pointer w-full min-w-0"
          >
            {options?.differenceLabel && (
              <p className="mb-1 text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.06em] text-[#7A1F32] leading-snug">
                {options.differenceLabel}
              </p>
            )}

            <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-0.5 md:gap-2">
              <h2 className="font-display font-bold text-xs sm:text-sm md:text-base uppercase text-[#2B2B2B] tracking-[-0.01em] group-hover:underline underline-offset-4 truncate">
                {fabric.name}
              </h2>
              <span className="font-mono text-xs font-medium tabular-nums text-[#2B2B2B] whitespace-nowrap shrink-0">
                {formatINR(fabric.pricePerMetre)}/{unitShort}
              </span>
            </div>
          </button>

          {/* Desktop details: colour dots + Save to room */}
          <div className="hidden md:flex pt-2.5 border-t border-[#D9D1C4] items-center justify-between gap-2">
            <div className="flex items-center gap-1 min-w-0 flex-wrap">
              {fabric.variants.slice(0, 5).map((v) => (
                <span
                  key={v.id}
                  title={v.name}
                  className="w-3.5 h-3.5 border border-black/20 shrink-0"
                  style={{ backgroundColor: v.hex }}
                />
              ))}
              {fabric.variants.length > 5 && (
                <span className="text-[10.5px] font-mono text-[#5C5852]">
                  +{fabric.variants.length - 5}
                </span>
              )}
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
                className="inline-flex items-center gap-1 border border-[#D9D1C4] hover:border-[#2B2B2B] bg-[#F7F2EA] hover:bg-[#FBF8F3] px-2.5 py-1.5 min-h-[34px] text-[10.5px] font-mono uppercase text-[#2B2B2B] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Save to room</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const activeColourMeta =
    filters.colourFamily !== 'all' ? COLOUR_FAMILY_META[filters.colourFamily] : null;
  const activeSortLabel =
    BROWSE_SORT_OPTIONS.find((s) => s.value === sortBy)?.label ?? 'Featured';

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-4 sm:pt-10 pb-28 md:pb-20 overflow-x-clip">
      {activeTargetRoom && (
        <div className="mb-4 px-3.5 py-2.5 bg-[#F7F2EA] border border-[#2B2B2B] flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="text-[#2B2B2B]">
            Selecting fabrics for <span className="font-semibold">{activeTargetRoom}</span>
          </p>
          {onClearTargetRoom && (
            <button
              type="button"
              onClick={onClearTargetRoom}
              className="text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 cursor-pointer min-h-[36px]"
            >
              Clear room context
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div className="pb-4 sm:pb-6 border-b border-[#B08D57]/55 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="hidden sm:block text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#5C5852] mb-1.5">
            Catalogue
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-4xl lg:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em] leading-[1.02]">
            {filters.usage !== 'all'
              ? BROWSE_CATEGORY_TITLES[filters.usage]
              : 'Browse Fabrics.'}
          </h1>
        </div>
        <p
          data-testid="browse-total-count"
          className="text-xs font-mono text-[#5C5852] tabular-nums uppercase tracking-[0.08em]"
        >
          {exactMatches.length}{' '}
          {exactMatches.length === 1 ? 'fabric' : 'fabrics'}
          {exactMatches.length < usagePoolCount && filters.usage !== 'all'
            ? ` of ${usagePoolCount}`
            : ''}
        </p>
      </div>

      {/* Top Controls: Search + Category Row + Desktop Colour/Price/Sort/More + Mobile Filter/Sort */}
      <div className="py-4 border-b border-[#D9D1C4] space-y-3">
        {/* Search Input */}
        <label className="relative block w-full lg:max-w-lg">
          <span className="sr-only">Search fabrics</span>
          <Search className="w-4 h-4 text-[#5C5852] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) =>
              updateFiltersAndResetBatch({ ...filters, search: e.target.value })
            }
            placeholder="Search fabric, linen, ikat, colour, SKU..."
            className="w-full min-h-[44px] bg-[#FBF8F3] border border-[#D9D1C4] pl-9 pr-10 py-2.5 text-sm text-[#2B2B2B] placeholder:text-[#5C5852] focus:border-[#2B2B2B] outline-none"
          />
          {filters.search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => updateFiltersAndResetBatch({ ...filters, search: '' })}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </label>

        {/* Single-row Category Chips */}
        <div
          role="group"
          aria-label="Fabric categories"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {supported.categories.map((cat) => {
            const active = filters.usage === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => handleUsageChange(cat.value)}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                    : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Mobile Two Buttons: Filter + Sort */}
        <div className="grid grid-cols-2 gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3 border text-xs font-medium uppercase tracking-[0.08em] cursor-pointer ${
              mobileSheetFilterCount > 0
                ? 'border-[#2B2B2B] bg-[#2B2B2B] text-[#FFFFFF]'
                : 'border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              Filter{mobileSheetFilterCount > 0 ? ` (${mobileSheetFilterCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileSortOpen(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3 border border-[#D9D1C4] bg-[#FBF8F3] text-[#2B2B2B] text-xs font-medium uppercase tracking-[0.08em] cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="truncate">Sort</span>
          </button>
        </div>

        {/* Desktop Visible Controls: Colour, Price, Sort, More filters */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Colour Popover */}
            {supported.colours.length > 0 && (
              <div ref={colourDropdownRef} className="relative">
                <button
                  type="button"
                  aria-expanded={desktopColourOpen}
                  onClick={() => setDesktopColourOpen((v) => !v)}
                  className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 border text-xs cursor-pointer transition-colors ${
                    activeColourMeta
                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                  }`}
                >
                  {activeColourMeta && (
                    <span
                      className="w-3 h-3 border border-white/40 shrink-0"
                      style={{ backgroundColor: activeColourMeta.swatch }}
                    />
                  )}
                  <span>
                    {activeColourMeta ? `Colour: ${activeColourMeta.label}` : 'Colour'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                </button>

                {desktopColourOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-30 w-64 bg-[#FBF8F3] border border-[#2B2B2B] p-3 shadow-lg">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          updateFiltersAndResetBatch({ ...filters, colourFamily: 'all' });
                          setDesktopColourOpen(false);
                        }}
                        className={`px-2.5 py-1.5 text-xs border cursor-pointer ${
                          filters.colourFamily === 'all'
                            ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                            : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4]'
                        }`}
                      >
                        Any colour
                      </button>
                      {supported.colours.map((cf) => {
                        const active = filters.colourFamily === cf.id;
                        return (
                          <button
                            key={cf.id}
                            type="button"
                            onClick={() => {
                              updateFiltersAndResetBatch({
                                ...filters,
                                colourFamily: active ? 'all' : (cf.id as ColourFamily),
                              });
                              setDesktopColourOpen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border cursor-pointer ${
                              active
                                ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 border border-black/20 shrink-0"
                              style={{ backgroundColor: cf.swatch }}
                            />
                            <span>{cf.label}</span>
                            <span className="font-mono text-[10px] opacity-65">
                              {cf.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Price Dropdown */}
            {supported.prices.length > 0 && (
              <label className="inline-flex items-center">
                <span className="sr-only">Price filter</span>
                <select
                  value={filters.priceRange ?? 'all'}
                  aria-label="Filter by price"
                  onChange={(e) =>
                    updateFiltersAndResetBatch({
                      ...filters,
                      priceRange: e.target.value as BrowsePriceRange,
                    })
                  }
                  className={`min-h-[42px] border px-3 py-2 text-xs cursor-pointer focus:border-[#2B2B2B] ${
                    filters.priceRange && filters.priceRange !== 'all'
                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4]'
                  }`}
                >
                  <option value="all" className="bg-[#FBF8F3] text-[#2B2B2B]">
                    Price: Any
                  </option>
                  {supported.prices.map((pr) => (
                    <option
                      key={pr.value}
                      value={pr.value}
                      className="bg-[#FBF8F3] text-[#2B2B2B]"
                    >
                      {pr.label} ({pr.count})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* More filters Toggle */}
            <button
              type="button"
              aria-expanded={desktopMoreOpen}
              onClick={() => setDesktopMoreOpen((v) => !v)}
              className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 border text-xs cursor-pointer transition-colors ${
                desktopMoreOpen || moreFiltersCount > 0
                  ? 'border-[#2B2B2B] bg-[#F7F2EA] text-[#2B2B2B] font-medium'
                  : 'border-[#D9D1C4] bg-[#FBF8F3] text-[#2B2B2B] hover:border-[#2B2B2B]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                More filters{moreFiltersCount > 0 ? ` (${moreFiltersCount})` : ''}
              </span>
            </button>
          </div>

          {/* Sort Dropdown */}
          <label className="inline-flex items-center gap-2 text-xs text-[#5C5852]">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.1em]">Sort</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setVisibleCount(BATCH_SIZE);
                setSortBy(e.target.value as BrowseSortKey);
              }}
              aria-label="Sort fabrics"
              className="min-h-[42px] bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-xs text-[#2B2B2B] focus:border-[#2B2B2B]"
            >
              {BROWSE_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Desktop Expanded "More filters" Drawer */}
        {desktopMoreOpen && (
          <div className="hidden md:block pt-4 mt-1 border-t border-[#D9D1C4] bg-[#F7F2EA] p-4 sm:p-5">
            {renderMoreFilterFields('desktop')}
          </div>
        )}
      </div>

      {/* Active Filter Chips + Result Count + Clear all */}
      {activeFilterChips.length > 0 && (
        <div className="py-3 border-b border-[#D9D1C4] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] bg-[#F7F2EA] border border-[#2B2B2B] text-xs text-[#2B2B2B] hover:bg-[#EDE6DA] cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs shrink-0">
            <span className="font-mono text-[#5C5852] tabular-nums">
              {exactMatches.length} {exactMatches.length === 1 ? 'result' : 'results'}
            </span>
            <button
              type="button"
              onClick={handleClearAll}
              className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#7A1F32] hover:underline underline-offset-4 cursor-pointer min-h-[34px]"
            >
              Clear all
            </button>
          </div>
        </div>
      )}

      {/* Results Section */}
      <div className="pt-5 sm:pt-7 space-y-10">
        {exactMatches.length === 0 ? (
          <div className="space-y-8">
            <div className="border border-[#D9D1C4] bg-[#F7F2EA] p-6 sm:p-8 text-center">
              <h2 className="font-display font-bold text-xl sm:text-2xl uppercase text-[#2B2B2B]">
                {closeOptions.length > 0
                  ? 'No exact match. Close options:'
                  : 'No matching fabrics found.'}
              </h2>
              <p className="mt-2 text-sm text-[#5C5852] max-w-xl mx-auto">
                {closeOptions.length > 0
                  ? 'Your category and key requirements are preserved below. Each close option is labelled with what differs.'
                  : 'Try clearing some filters or ask our textile team directly on WhatsApp.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-5 py-3 min-h-[44px] bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer"
                >
                  Clear filters
                </button>
                {onOpenWhatsAppEnquiry && (
                  <button
                    type="button"
                    onClick={() => onOpenWhatsAppEnquiry(buildWhatsAppPrefill())}
                    className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#EDE6DA] text-[#2B2B2B] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ask on WhatsApp</span>
                  </button>
                )}
              </div>
            </div>

            {closeOptions.length > 0 && (
              <section aria-label="Close options">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-4 border-b border-[#D9D1C4]">
                  <h2 className="font-display font-bold text-lg sm:text-2xl uppercase text-[#2B2B2B]">
                    Close options
                  </h2>
                  <span className="font-mono text-xs text-[#5C5852] tabular-nums">
                    Showing {visibleCloseOptions.length} of {closeOptions.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
                  {visibleCloseOptions.map((alt) =>
                    renderFabricCard(alt.fabric, {
                      differenceLabel: alt.differenceLabel,
                      preferredVariantId: alt.variant.id,
                    })
                  )}
                </div>

                {hasMoreClose && (
                  <div ref={closeSentinelRef} className="pt-8 flex flex-col items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCloseVisibleCount((prev) =>
                          Math.min(closeOptions.length, prev + BATCH_SIZE)
                        )
                      }
                      className="px-6 py-3 min-h-[44px] border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] cursor-pointer"
                    >
                      Load more ({closeOptions.length - closeVisibleCount} remaining)
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        ) : (
          <>
            <section aria-label="Matching fabrics">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
                {visibleExact.map((fabric) => renderFabricCard(fabric))}
              </div>

              <div className="mt-8 flex flex-col items-center gap-3">
                <p className="font-mono text-xs text-[#5C5852] tabular-nums">
                  Showing {visibleExact.length} of {exactMatches.length}{' '}
                  {exactMatches.length === 1 ? 'fabric' : 'fabrics'}
                </p>
                {hasMoreExact && (
                  <div ref={exactSentinelRef}>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCount(
                          Math.min(exactMatches.length, visibleCount + BATCH_SIZE)
                        )
                      }
                      className="px-6 py-3 min-h-[44px] border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] cursor-pointer"
                    >
                      Load more ({exactMatches.length - visibleExact.length} remaining)
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Separate Close options section when narrower filters exclude suitable alternatives */}
            {closeOptions.length > 0 && (
              <section
                aria-label="Close options"
                className="pt-8 border-t border-[#D9D1C4]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 mb-4 border-b border-[#D9D1C4]">
                  <div>
                    <h2 className="font-display font-bold text-lg sm:text-2xl uppercase text-[#2B2B2B]">
                      Close options
                    </h2>
                    <p className="text-xs text-[#5C5852] mt-0.5">
                      Similar fabrics outside one filter choice — each card notes what differs.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#5C5852] tabular-nums">
                    {visibleCloseOptions.length} of {closeOptions.length}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
                  {visibleCloseOptions.map((alt) =>
                    renderFabricCard(alt.fabric, {
                      differenceLabel: alt.differenceLabel,
                      preferredVariantId: alt.variant.id,
                    })
                  )}
                </div>

                {hasMoreClose && (
                  <div ref={closeSentinelRef} className="pt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={() =>
                        setCloseVisibleCount((prev) =>
                          Math.min(closeOptions.length, prev + BATCH_SIZE)
                        )
                      }
                      className="px-6 py-3 min-h-[44px] border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] cursor-pointer"
                    >
                      Load more close options ({closeOptions.length - closeVisibleCount}{' '}
                      remaining)
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {/* Mobile Filter Bottom Sheet: Colour & Price first, More filters below */}
      {mobileFilterOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter fabrics"
            className="fixed inset-0 z-[60] md:hidden bg-black/55 flex items-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileFilterOpen(false);
            }}
          >
            <div className="w-full max-h-[85dvh] bg-[#FBF8F3] border-t border-[#2B2B2B] flex flex-col shadow-2xl">
              <div className="px-4 py-3.5 border-b border-[#D9D1C4] flex items-center justify-between shrink-0">
                <h2 className="font-display font-bold text-lg uppercase text-[#2B2B2B]">
                  Filter
                </h2>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setMobileFilterOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#2B2B2B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                {/* Colour */}
                {supported.colours.length > 0 && (
                  <div>
                    <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5C5852] mb-2.5">
                      Colour
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateFiltersAndResetBatch({ ...filters, colourFamily: 'all' })
                        }
                        className={`px-3 py-2 min-h-[42px] text-xs border cursor-pointer ${
                          filters.colourFamily === 'all'
                            ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                            : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4]'
                        }`}
                      >
                        Any
                      </button>
                      {supported.colours.map((cf) => {
                        const active = filters.colourFamily === cf.id;
                        return (
                          <button
                            key={cf.id}
                            type="button"
                            onClick={() =>
                              updateFiltersAndResetBatch({
                                ...filters,
                                colourFamily: active ? 'all' : (cf.id as ColourFamily),
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] text-xs border cursor-pointer ${
                              active
                                ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4]'
                            }`}
                          >
                            <span
                              className="w-3 h-3 border border-black/20 shrink-0"
                              style={{ backgroundColor: cf.swatch }}
                            />
                            <span>{cf.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Price */}
                {supported.prices.length > 0 && (
                  <div className="pt-4 border-t border-[#D9D1C4]">
                    <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5C5852] mb-2.5">
                      Price
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateFiltersAndResetBatch({ ...filters, priceRange: 'all' })
                        }
                        className={`px-3 py-2 min-h-[42px] text-xs border cursor-pointer ${
                          !filters.priceRange || filters.priceRange === 'all'
                            ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                            : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4]'
                        }`}
                      >
                        Any
                      </button>
                      {supported.prices.map((pr) => {
                        const active = filters.priceRange === pr.value;
                        return (
                          <button
                            key={pr.value}
                            type="button"
                            onClick={() =>
                              updateFiltersAndResetBatch({
                                ...filters,
                                priceRange: active ? 'all' : pr.value,
                              })
                            }
                            className={`px-3 py-2 min-h-[42px] text-xs border cursor-pointer ${
                              active
                                ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4]'
                            }`}
                          >
                            {pr.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* More filters */}
                <div className="pt-4 border-t border-[#D9D1C4]">
                  <button
                    type="button"
                    aria-expanded={mobileMoreOpen}
                    onClick={() => setMobileMoreOpen((v) => !v)}
                    className="w-full min-h-[44px] flex items-center justify-between text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] cursor-pointer"
                  >
                    <span>
                      More filters{moreFiltersCount > 0 ? ` (${moreFiltersCount})` : ''}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${
                        mobileMoreOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {mobileMoreOpen && (
                    <div className="pt-3">{renderMoreFilterFields('mobile')}</div>
                  )}
                </div>
              </div>

              <div className="px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-[#D9D1C4] bg-[#F7F2EA] grid grid-cols-2 gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="min-h-[44px] border border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="min-h-[44px] bg-[#2B2B2B] text-[#FFFFFF] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer"
                >
                  Show results ({exactMatches.length})
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Sort Bottom Sheet */}
      {mobileSortOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sort fabrics"
            className="fixed inset-0 z-[60] md:hidden bg-black/55 flex items-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileSortOpen(false);
            }}
          >
            <div className="w-full max-h-[80dvh] bg-[#FBF8F3] border-t border-[#2B2B2B] flex flex-col shadow-2xl">
              <div className="px-4 py-3.5 border-b border-[#D9D1C4] flex items-center justify-between shrink-0">
                <h2 className="font-display font-bold text-lg uppercase text-[#2B2B2B]">
                  Sort ({activeSortLabel})
                </h2>
                <button
                  type="button"
                  aria-label="Close sort"
                  onClick={() => setMobileSortOpen(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#2B2B2B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] overflow-y-auto space-y-1">
                {BROWSE_SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setVisibleCount(BATCH_SIZE);
                        setSortBy(opt.value);
                        setMobileSortOpen(false);
                      }}
                      className={`w-full min-h-[44px] px-4 py-2.5 text-left text-sm flex items-center justify-between border cursor-pointer ${
                        active
                          ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                          : 'bg-[#FBF8F3] text-[#2B2B2B] border-transparent hover:border-[#D9D1C4]'
                      }`}
                    >
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
