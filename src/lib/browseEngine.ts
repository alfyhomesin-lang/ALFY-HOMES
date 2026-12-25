import {
  COLOUR_FAMILY_META,
  MATERIAL_LABELS,
  formatINR,
} from '../data/fabrics';
import {
  WEAVE_CONSTRUCTION_LABELS,
  getFabricPattern,
  getFabricTechnique,
  isFabricAvailable,
  matchesCollectionUsage,
} from '../data/finderTaxonomy';
import type {
  CollectionFilters,
  ColourFamily,
  Fabric,
  FabricVariant,
  FinderUsageId,
  MaterialType,
  PatternId,
  TechniqueId,
  WeavePattern,
} from '../types';

export type BrowseSortKey =
  | 'featured'
  | 'newest'
  | 'price-asc'
  | 'price-desc'
  | 'name-asc';

export type BrowsePriceRange = NonNullable<CollectionFilters['priceRange']>;
export type BrowsePerformance = NonNullable<CollectionFilters['performance']>;

export const BROWSE_CATEGORIES: { value: FinderUsageId | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'curtains', label: 'Curtains' },
  { value: 'sheers', label: 'Sheers' },
  { value: 'upholstery', label: 'Upholstery' },
  { value: 'light-upholstery', label: 'Light upholstery' },
];

export const BROWSE_CATEGORY_TITLES: Record<FinderUsageId, string> = {
  curtains: 'Curtain Fabrics',
  sheers: 'Sheer Fabrics',
  upholstery: 'Upholstery Fabrics',
  'light-upholstery': 'Light upholstery Fabrics',
};

export const BROWSE_SORT_OPTIONS: { value: BrowseSortKey; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'New arrivals' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name-asc', label: 'Name: A to Z' },
];

const COLOUR_ORDER: ColourFamily[] = [
  'ivory',
  'neutral',
  'grey',
  'blue',
  'green',
  'earth',
  'rose',
  'gold',
];

const MATERIAL_ORDER: MaterialType[] = [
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

export const PRICE_BRACKETS: {
  value: Exclude<BrowsePriceRange, 'all'>;
  label: string;
  min?: number;
  max?: number;
  exclusiveMin?: boolean;
}[] = [
  { value: 'under-800', label: 'Under ₹800/m', max: 799 },
  { value: '800-1500', label: '₹800 – ₹1,500/m', min: 800, max: 1500 },
  { value: '1500-2200', label: '₹1,500 – ₹2,200/m', min: 1500, max: 2200, exclusiveMin: true },
  { value: 'above-2200', label: 'Above ₹2,200/m', min: 2200, exclusiveMin: true },
];

export const PATTERN_LABELS: Record<string, string> = {
  plain: 'Plain & Solids',
  stripes: 'Stripes',
  checks: 'Checks',
  floral: 'Floral',
  botanical: 'Botanical',
  geometric: 'Geometric',
  abstract: 'Abstract',
  ikat: 'Ikat',
  bukhara: 'Bukhara',
  'indian-traditional': 'Indian Traditional',
  paisley: 'Paisley',
  damask: 'Damask',
  ethnic: 'Ethnic',
  'block-print': 'Block Print',
  contemporary: 'Contemporary',
};

export const TECHNIQUE_LABELS: Record<string, string> = {
  plain: 'Solid / Plain',
  textured: 'Textured Weave',
  jacquard: 'Woven Jacquard',
  embroidered: 'Embroidered',
  printed: 'Printed',
  'multi-tone': 'Multi-tone',
  embossed: 'Embossed',
  patterned: 'Patterned',
  genuine: 'Genuine Leather',
  'pu-synthetic': 'PU / Synthetic',
  'textured-leather': 'Textured Leather',
};

const PERFORMANCE_CATALOG: { value: Exclude<BrowsePerformance, 'all'>; label: string }[] = [
  { value: 'easy-care', label: 'Easy-care' },
  { value: 'blackout', label: 'Dimout & Blackout' },
  { value: 'pet-friendly', label: 'Pet-friendly' },
  { value: 'stain-resistant', label: 'Stain-resistant' },
  { value: 'high-martindale', label: '50k+ Martindale Rubs' },
];

const COLOUR_SEARCH_MAP: Record<string, ColourFamily[]> = {
  white: ['ivory'],
  ivory: ['ivory'],
  chalk: ['ivory'],
  milk: ['ivory'],
  cream: ['ivory', 'neutral'],
  beige: ['neutral'],
  sand: ['neutral'],
  oatmeal: ['neutral'],
  stone: ['neutral', 'grey'],
  taupe: ['neutral'],
  grey: ['grey'],
  gray: ['grey'],
  slate: ['grey'],
  charcoal: ['grey'],
  black: ['grey'],
  blue: ['blue'],
  indigo: ['blue'],
  navy: ['blue'],
  cobalt: ['blue'],
  green: ['green'],
  olive: ['green'],
  moss: ['green'],
  sage: ['green'],
  emerald: ['green'],
  brown: ['earth'],
  earth: ['earth'],
  clay: ['earth'],
  walnut: ['earth'],
  espresso: ['earth'],
  terracotta: ['earth'],
  rust: ['earth'],
  pink: ['rose'],
  rose: ['rose'],
  blush: ['rose'],
  plum: ['rose'],
  red: ['rose', 'earth'],
  maroon: ['rose'],
  burgundy: ['rose'],
  gold: ['gold'],
  ochre: ['gold'],
  yellow: ['gold'],
  brass: ['gold'],
  mustard: ['gold'],
};

const STOP_WORDS = new Set([
  'for',
  'in',
  'with',
  'and',
  'or',
  'the',
  'a',
  'an',
  'of',
  'to',
  'fabric',
  'fabrics',
  'cloth',
  'per',
  'metre',
  'meter',
]);

export function matchesPriceBracket(
  pricePerMetre: number,
  priceRange?: BrowsePriceRange
): boolean {
  if (!priceRange || priceRange === 'all') return true;
  if (priceRange === 'under-800') return pricePerMetre < 800;
  if (priceRange === '800-1500') return pricePerMetre >= 800 && pricePerMetre <= 1500;
  if (priceRange === '1500-2200') return pricePerMetre > 1500 && pricePerMetre <= 2200;
  if (priceRange === 'above-2200') return pricePerMetre > 2200;
  return true;
}

export function getPriceBracketDifference(
  pricePerMetre: number,
  priceRange?: BrowsePriceRange
): { differs: boolean; delta: number; label: string | null } {
  if (!priceRange || priceRange === 'all') {
    return { differs: false, delta: 0, label: null };
  }
  if (priceRange === 'under-800' && pricePerMetre >= 800) {
    const diff = Math.max(1, Math.round(pricePerMetre - 800));
    return { differs: true, delta: diff, label: `${formatINR(diff)} more per metre` };
  }
  if (priceRange === '800-1500') {
    if (pricePerMetre < 800) {
      const diff = Math.max(1, Math.round(800 - pricePerMetre));
      return { differs: true, delta: diff, label: `${formatINR(diff)} less per metre` };
    }
    if (pricePerMetre > 1500) {
      const diff = Math.max(1, Math.round(pricePerMetre - 1500));
      return { differs: true, delta: diff, label: `${formatINR(diff)} more per metre` };
    }
  }
  if (priceRange === '1500-2200') {
    if (pricePerMetre <= 1500) {
      const diff = Math.max(1, Math.round(1500 - pricePerMetre));
      return { differs: true, delta: diff, label: `${formatINR(diff)} less per metre` };
    }
    if (pricePerMetre > 2200) {
      const diff = Math.max(1, Math.round(pricePerMetre - 2200));
      return { differs: true, delta: diff, label: `${formatINR(diff)} more per metre` };
    }
  }
  if (priceRange === 'above-2200' && pricePerMetre <= 2200) {
    const diff = Math.max(1, Math.round(2200 - pricePerMetre));
    return { differs: true, delta: diff, label: `${formatINR(diff)} less per metre` };
  }
  return { differs: false, delta: 0, label: null };
}

export function matchesBrowsePerformance(
  f: Fabric,
  performance?: BrowsePerformance
): boolean {
  if (!performance || performance === 'all') return true;
  if (performance === 'easy-care') return Boolean(f.easyCare);
  if (performance === 'blackout') {
    return f.opacity === 'blackout' || f.opacity === 'dimout';
  }
  if (performance === 'pet-friendly') return f.petFriendly === true;
  if (performance === 'stain-resistant') return f.stainResistant === true;
  if (performance === 'high-martindale') {
    return typeof f.martindale === 'number' && f.martindale >= 50000;
  }
  return true;
}

export function buildFabricSearchHaystack(f: Fabric): string {
  const matLabel = MATERIAL_LABELS[f.material] ?? f.material;
  const pat = getFabricPattern(f);
  const tech = getFabricTechnique(f);
  const weaveLabel = WEAVE_CONSTRUCTION_LABELS[f.weave] ?? f.weave;
  return [
    f.name,
    f.sku,
    f.tagline,
    f.composition,
    f.material,
    matLabel,
    f.fabricCategory ?? '',
    tech,
    TECHNIQUE_LABELS[tech] ?? '',
    pat,
    PATTERN_LABELS[pat] ?? '',
    f.weave,
    weaveLabel,
    f.opacity,
    f.collectionName ?? '',
    f.decoration ?? '',
    f.careNote ?? '',
    f.petFriendly ? 'pet friendly pet-friendly' : '',
    f.stainResistant ? 'stain resistant stain-resistant' : '',
    f.easyCare ? 'easy care easy-care' : '',
    ...(f.finderTags ?? []),
    ...f.variants.flatMap((v) => [
      v.name,
      COLOUR_FAMILY_META[v.colourFamily]?.label ?? v.colourFamily,
    ]),
  ]
    .join(' ')
    .toLowerCase();
}

export function tokenizeBrowseSearch(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/pet[\s-]+friendly/g, 'pet-friendly')
    .replace(/stain[\s-]+resistant/g, 'stain-resistant')
    .replace(/black[\s-]+out/g, 'blackout')
    .replace(/dim[\s-]+out/g, 'dimout')
    .replace(/easy[\s-]+care/g, 'easy-care')
    .replace(/[^a-z0-9\-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function tokenMatchesFabric(f: Fabric, token: string, haystack: string): boolean {
  if (token === 'pet-friendly' || token === 'pet' || token === 'pets') {
    return f.petFriendly === true;
  }
  if (token === 'stain-resistant' || token === 'stain' || token === 'stains') {
    return f.stainResistant === true;
  }
  if (token === 'blackout') {
    return f.opacity === 'blackout';
  }
  if (token === 'dimout') {
    return f.opacity === 'dimout';
  }
  if (haystack.includes(token)) return true;
  if (token.endsWith('s') && token.length > 3 && haystack.includes(token.slice(0, -1))) {
    return true;
  }
  const colFams = COLOUR_SEARCH_MAP[token];
  if (colFams && colFams.length > 0) {
    return (
      colFams.includes(f.colourFamily) ||
      f.variants.some((v) => colFams.includes(v.colourFamily))
    );
  }
  return false;
}

export function matchesBrowseSearch(f: Fabric, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const hay = buildFabricSearchHaystack(f);
  if (hay.includes(q)) return true;
  const tokens = tokenizeBrowseSearch(q);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => tokenMatchesFabric(f, tok, hay));
}

export function matchesBrowseFilters(
  f: Fabric,
  filters: CollectionFilters,
  savedOnly: boolean,
  wishlistIds: string[]
): boolean {
  if (!matchesCollectionUsage(f, filters.usage)) return false;
  if (!matchesBrowseSearch(f, filters.search)) return false;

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

  if (!matchesPriceBracket(f.pricePerMetre, filters.priceRange)) return false;

  if (filters.widthTier && filters.widthTier !== 'all') {
    if (filters.widthTier === 'wide' && f.widthCm < 200) return false;
    if (filters.widthTier === 'standard' && f.widthCm >= 200) return false;
  }

  if (!matchesBrowsePerformance(f, filters.performance)) return false;

  if (savedOnly && !wishlistIds.includes(f.id)) return false;

  return true;
}

export function sortBrowseFabrics(
  list: Fabric[],
  sortBy: BrowseSortKey
): Fabric[] {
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
}

export interface BrowseSupportedOptions {
  categories: { value: FinderUsageId | 'all'; label: string; count: number }[];
  colours: { id: ColourFamily; label: string; swatch: string; count: number }[];
  prices: { value: Exclude<BrowsePriceRange, 'all'>; label: string; count: number }[];
  materials: { id: MaterialType; label: string; count: number }[];
  patterns: { value: PatternId; label: string; count: number }[];
  techniques: { value: TechniqueId; label: string; count: number }[];
  weaves: { value: WeavePattern; label: string; count: number }[];
  widths: { value: 'wide' | 'standard'; label: string; count: number }[];
  performances: { value: Exclude<BrowsePerformance, 'all'>; label: string; count: number }[];
}

export function getBrowseSupportedOptions(
  fabrics: Fabric[],
  usage: FinderUsageId | 'all'
): BrowseSupportedOptions {
  const categories = BROWSE_CATEGORIES.map((cat) => ({
    ...cat,
    count: fabrics.filter((f) => matchesCollectionUsage(f, cat.value)).length,
  })).filter((c) => c.value === 'all' || c.count > 0);

  const usagePool = fabrics.filter((f) => matchesCollectionUsage(f, usage));

  const colours = COLOUR_ORDER.map((cf) => ({
    id: cf,
    ...COLOUR_FAMILY_META[cf],
    count: usagePool.filter(
      (f) =>
        f.colourFamily === cf ||
        f.variants.some((v) => v.colourFamily === cf)
    ).length,
  })).filter((c) => c.count > 0);

  const prices = PRICE_BRACKETS.map((pr) => ({
    value: pr.value,
    label: pr.label,
    count: usagePool.filter((f) => matchesPriceBracket(f.pricePerMetre, pr.value)).length,
  })).filter((p) => p.count > 0);

  const materials = MATERIAL_ORDER.map((mat) => ({
    id: mat,
    label: MATERIAL_LABELS[mat],
    count: usagePool.filter(
      (f) => f.material === mat || f.fabricCategory === mat
    ).length,
  })).filter((m) => m.count > 0);

  const patternCounts = new Map<PatternId, number>();
  const techCounts = new Map<TechniqueId, number>();
  const weaveCounts = new Map<WeavePattern, number>();

  for (const f of usagePool) {
    const pat = getFabricPattern(f);
    patternCounts.set(pat, (patternCounts.get(pat) ?? 0) + 1);
    const tech = getFabricTechnique(f);
    techCounts.set(tech, (techCounts.get(tech) ?? 0) + 1);
    weaveCounts.set(f.weave, (weaveCounts.get(f.weave) ?? 0) + 1);
  }

  const patterns = Array.from(patternCounts.entries())
    .map(([value, count]) => ({
      value,
      label: PATTERN_LABELS[value] ?? value,
      count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const techniques = Array.from(techCounts.entries())
    .map(([value, count]) => ({
      value,
      label: TECHNIQUE_LABELS[value] ?? value,
      count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const weaves = Array.from(weaveCounts.entries())
    .map(([value, count]) => ({
      value,
      label: WEAVE_CONSTRUCTION_LABELS[value] ?? value,
      count,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const widths: { value: 'wide' | 'standard'; label: string; count: number }[] = [
    {
      value: 'wide' as const,
      label: 'Wide-width (200 cm+)',
      count: usagePool.filter((f) => f.widthCm >= 200).length,
    },
    {
      value: 'standard' as const,
      label: 'Standard roll (135 – 155 cm)',
      count: usagePool.filter((f) => f.widthCm < 200).length,
    },
  ].filter((w) => w.count > 0);

  const performances = PERFORMANCE_CATALOG.map((p) => ({
    ...p,
    count: usagePool.filter((f) => matchesBrowsePerformance(f, p.value)).length,
  })).filter((p) => p.count > 0);

  return {
    categories,
    colours,
    prices,
    materials,
    patterns,
    techniques,
    weaves,
    widths,
    performances,
  };
}

export interface BrowseCloseOption {
  fabric: Fabric;
  variant: FabricVariant;
  differenceLabel: string;
  relaxedCount: number;
  priorityTier: number;
  priceDelta: number;
}

export function findBrowseCloseOptions(
  fabrics: Fabric[],
  filters: CollectionFilters,
  exactMatches: Fabric[],
  savedOnly: boolean,
  wishlistIds: string[]
): BrowseCloseOption[] {
  const exactIds = new Set(exactMatches.map((f) => f.id));

  const hasFilterConstraint =
    filters.colourFamily !== 'all' ||
    (filters.priceRange !== undefined && filters.priceRange !== 'all') ||
    (filters.pattern !== undefined && filters.pattern !== 'all') ||
    (filters.weave !== undefined && filters.weave !== 'all') ||
    (filters.technique !== undefined && filters.technique !== 'all') ||
    filters.material !== 'all' ||
    (filters.widthTier !== undefined && filters.widthTier !== 'all') ||
    filters.search.trim().length > 0;

  if (!hasFilterConstraint) {
    return [];
  }

  const tokens = tokenizeBrowseSearch(filters.search);
  const needsPet =
    filters.performance === 'pet-friendly' ||
    tokens.some((t) => t === 'pet-friendly' || t === 'pet' || t === 'pets');
  const needsStain =
    filters.performance === 'stain-resistant' ||
    tokens.some((t) => t === 'stain-resistant' || t === 'stain' || t === 'stains');
  const needsBlackout =
    filters.performance === 'blackout' || tokens.some((t) => t === 'blackout');
  const needsDimout = tokens.some((t) => t === 'dimout');
  const needsEasyCare = filters.performance === 'easy-care';
  const needsHighMartindale = filters.performance === 'high-martindale';

  const nonSafetyTokens = tokens.filter(
    (t) =>
      t !== 'pet-friendly' &&
      t !== 'pet' &&
      t !== 'pets' &&
      t !== 'stain-resistant' &&
      t !== 'stain' &&
      t !== 'stains' &&
      t !== 'blackout' &&
      t !== 'dimout'
  );
  const colourTokens = nonSafetyTokens.filter((t) => Boolean(COLOUR_SEARCH_MAP[t]));
  const designOrOtherTokens = nonSafetyTokens.filter((t) => !COLOUR_SEARCH_MAP[t]);

  const candidates: BrowseCloseOption[] = [];

  for (const f of fabrics) {
    if (exactIds.has(f.id)) continue;
    if (!isFabricAvailable(f)) continue;
    if (!matchesCollectionUsage(f, filters.usage)) continue;
    if (savedOnly && !wishlistIds.includes(f.id)) continue;

    // Strict locks: NEVER relax pet-friendly, stain-resistant, blackout/dimout, or active safety/care filter
    if (needsPet && f.petFriendly !== true) continue;
    if (needsStain && f.stainResistant !== true) continue;
    if (needsBlackout && f.opacity !== 'blackout' && f.opacity !== 'dimout') continue;
    if (filters.performance === 'blackout' && f.opacity !== 'blackout' && f.opacity !== 'dimout') continue;
    if (needsDimout && f.opacity !== 'dimout' && f.opacity !== 'blackout') continue;
    if (needsEasyCare && f.easyCare !== true) continue;
    if (needsHighMartindale && (!f.martindale || f.martindale < 50000)) continue;

    const hay = buildFabricSearchHaystack(f);
    const diffs: string[] = [];
    let tier = 0; // lower is closer (1=price, 2=colour, 3=pattern/weave, 4=other)
    let relaxedCount = 0;
    let priceDelta = 0;

    // Step 1: Price check
    const priceDiff = getPriceBracketDifference(f.pricePerMetre, filters.priceRange);
    if (priceDiff.differs && priceDiff.label) {
      diffs.push(priceDiff.label);
      relaxedCount++;
      tier = Math.max(tier, 1);
      priceDelta = priceDiff.delta;
    }

    // Step 2: Colour check (explicit colour filter OR colour tokens in search)
    let matchedVariant = f.variants[0];
    let colourDiffers = false;

    if (filters.colourFamily !== 'all') {
      const colVar = f.variants.find((v) => v.colourFamily === filters.colourFamily);
      if (colVar) {
        matchedVariant = colVar;
      } else {
        colourDiffers = true;
      }
    }

    if (colourTokens.length > 0) {
      const allColTokMatch = colourTokens.every((t) => tokenMatchesFabric(f, t, hay));
      if (!allColTokMatch) {
        colourDiffers = true;
      }
    }

    if (colourDiffers) {
      diffs.push('Different colour');
      relaxedCount++;
      tier = tier === 0 ? 2 : Math.max(tier, 2);
    }

    // Step 3: Pattern or Weave check (+ craft / material / width / search attributes)
    if (filters.pattern && filters.pattern !== 'all' && getFabricPattern(f) !== filters.pattern) {
      diffs.push('Different pattern');
      relaxedCount++;
      tier = Math.max(tier, 3);
    }

    if (filters.weave && filters.weave !== 'all' && f.weave !== filters.weave) {
      diffs.push('Different weave');
      relaxedCount++;
      tier = Math.max(tier, 3);
    }

    if (filters.technique && filters.technique !== 'all' && getFabricTechnique(f) !== filters.technique) {
      diffs.push('Different craft');
      relaxedCount++;
      tier = Math.max(tier, 4);
    }

    if (
      filters.material !== 'all' &&
      f.material !== filters.material &&
      f.fabricCategory !== filters.material
    ) {
      diffs.push(`In ${MATERIAL_LABELS[f.material] ?? f.material}`);
      relaxedCount++;
      tier = Math.max(tier, 4);
    }

    if (filters.widthTier && filters.widthTier !== 'all') {
      const widthOk =
        (filters.widthTier === 'wide' && f.widthCm >= 200) ||
        (filters.widthTier === 'standard' && f.widthCm < 200);
      if (!widthOk) {
        diffs.push(filters.widthTier === 'wide' ? 'Standard roll width' : 'Wide-width roll');
        relaxedCount++;
        tier = Math.max(tier, 4);
      }
    }

    // Check remaining search tokens
    if (designOrOtherTokens.length > 0) {
      const matchedTokens = designOrOtherTokens.filter((t) => tokenMatchesFabric(f, t, hay));
      const missedCount = designOrOtherTokens.length - matchedTokens.length;
      if (missedCount > 0) {
        const hasColourMatchInSearch =
          colourTokens.length > 0 && colourTokens.every((t) => tokenMatchesFabric(f, t, hay));
        const hasExplicitFilter =
          filters.colourFamily !== 'all' ||
          (filters.priceRange !== undefined && filters.priceRange !== 'all') ||
          (filters.pattern !== undefined && filters.pattern !== 'all') ||
          (filters.weave !== undefined && filters.weave !== 'all') ||
          (filters.technique !== undefined && filters.technique !== 'all') ||
          filters.material !== 'all' ||
          (filters.widthTier !== undefined && filters.widthTier !== 'all');
        const hasNeedLock = needsPet || needsStain || needsBlackout || needsDimout;
        if (
          matchedTokens.length === 0 &&
          !hasColourMatchInSearch &&
          !hasNeedLock &&
          !hasExplicitFilter
        ) {
          continue;
        }
        const searchDiff =
          matchedTokens.length > 0
            ? `Matches "${matchedTokens[0]}"`
            : 'Closest match in category';
        diffs.push(searchDiff);
        relaxedCount += missedCount;
        tier = Math.max(tier, 3);
      }
    }

    if (diffs.length === 0) continue;

    // Limit alternative sprawl when user searched nonsense with zero token overlap & no active category/safety constraint
    candidates.push({
      fabric: f,
      variant: matchedVariant,
      differenceLabel: diffs.slice(0, 2).join(' · '),
      relaxedCount,
      priorityTier: tier,
      priceDelta,
    });
  }

  // Sort: 1) fewest relaxed filters, 2) relaxation order (Price first -> Colour -> Pattern/Weave -> Secondary),
  // 3) closest price delta, 4) featured & lower price
  candidates.sort((a, b) => {
    if (a.relaxedCount !== b.relaxedCount) return a.relaxedCount - b.relaxedCount;
    if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
    if (a.priceDelta !== b.priceDelta) return a.priceDelta - b.priceDelta;
    const aFeat = a.fabric.featuredRibbon ? 1 : 0;
    const bFeat = b.fabric.featuredRibbon ? 1 : 0;
    if (bFeat !== aFeat) return bFeat - aFeat;
    return a.fabric.pricePerMetre - b.fabric.pricePerMetre;
  });

  return candidates;
}
