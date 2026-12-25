import {
  BUDGET_BRACKETS,
  WEAVE_CONSTRUCTION_LABELS,
  getFabricCategory,
  getFabricPattern,
  getFabricTechnique,
  getVariantFinderColour,
  isFabricAvailable,
} from '../data/finderTaxonomy';
import { MATERIAL_LABELS, OPACITY_LABELS, formatINR } from '../data/fabrics';
import type {
  Fabric,
  FabricVariant,
  FinderColourBucket,
  OpacityLevel,
  SpaceRoom,
  TaxonomyConfig,
} from '../types';

export type FinderEntryMode =
  | 'choose'
  | 'search'
  | 'guided'
  | 'room-colour'
  | 'curtains';

export interface FinderLaunchPayload {
  mode: FinderEntryMode;
  initialSearch?: string;
  nonce: number;
}

export type FinderItemChoice =
  | 'curtains'
  | 'sheers'
  | 'upholstery'
  | 'light-upholstery';

export type FinderLookId = 'plain' | 'textured' | 'patterned' | 'embellished';

export type FinderNeedId =
  | 'daylight'
  | 'light-filtering'
  | 'dimout'
  | 'darkness'
  | 'privacy'
  | 'easy-care'
  | 'heavy-wear'
  | 'pets'
  | 'stains';

export type RoomHarmonyStyle = 'blend' | 'gentle-contrast' | 'bold';

export type FinderBudgetId =
  | 'any'
  | 'under-500'
  | '500-800'
  | '800-1200'
  | '1200-2000'
  | 'above-2000';

export interface FinderBudgetOption {
  id: Exclude<FinderBudgetId, 'any'>;
  label: string;
  detail: string;
  min?: number;
  max?: number;
  exclusiveMin?: boolean;
  exclusiveMax?: boolean;
}

const BUDGET_BOUNDS: Record<
  Exclude<FinderBudgetId, 'any'>,
  { min?: number; max?: number; exclusiveMin?: boolean; exclusiveMax?: boolean }
> = {
  'under-500': { max: 500, exclusiveMax: true },
  '500-800': { min: 500, max: 800 },
  '800-1200': { min: 800, max: 1200, exclusiveMin: true },
  '1200-2000': { min: 1200, max: 2000, exclusiveMin: true },
  'above-2000': { min: 2000, exclusiveMin: true },
};

export const FINDER_BUDGET_OPTIONS: FinderBudgetOption[] = BUDGET_BRACKETS.filter(
  (b): b is (typeof BUDGET_BRACKETS)[number] & { id: Exclude<FinderBudgetId, 'any'> } =>
    b.id in BUDGET_BOUNDS
).map((b) => ({
  id: b.id,
  label: b.label,
  detail: b.detail,
  ...BUDGET_BOUNDS[b.id],
}));

export function getBudgetOption(id: FinderBudgetId): FinderBudgetOption | undefined {
  if (id === 'any') return undefined;
  return FINDER_BUDGET_OPTIONS.find((b) => b.id === id);
}

export function matchesBudget(pricePerMetre: number, budgetId: FinderBudgetId): boolean {
  if (budgetId === 'any') return true;
  const opt = getBudgetOption(budgetId);
  if (!opt) return true;
  if (typeof opt.min === 'number') {
    if (opt.exclusiveMin ? pricePerMetre <= opt.min : pricePerMetre < opt.min) {
      return false;
    }
  }
  if (typeof opt.max === 'number') {
    if (opt.exclusiveMax ? pricePerMetre >= opt.max : pricePerMetre > opt.max) {
      return false;
    }
  }
  return true;
}

export function getBudgetDistance(
  pricePerMetre: number,
  budgetId: FinderBudgetId
): { distance: number; direction: 'below' | 'above' | 'exact' } {
  const opt = getBudgetOption(budgetId);
  if (!opt) return { distance: 0, direction: 'exact' };
  if (typeof opt.min === 'number' && (opt.exclusiveMin ? pricePerMetre <= opt.min : pricePerMetre < opt.min)) {
    return {
      distance: Math.max(1, opt.min - pricePerMetre),
      direction: 'below',
    };
  }
  if (typeof opt.max === 'number' && (opt.exclusiveMax ? pricePerMetre >= opt.max : pricePerMetre > opt.max)) {
    return {
      distance: Math.max(1, pricePerMetre - opt.max),
      direction: 'above',
    };
  }
  return { distance: 0, direction: 'exact' };
}

export interface UnifiedFinderState {
  entryMode: FinderEntryMode;
  // Entry 1: Search
  searchText: string;
  // Shared item / room / need / light / look / optional colour & budget filters
  item?: FinderItemChoice;
  room?: SpaceRoom | 'not-sure';
  needs: FinderNeedId[];
  lightLevel?: OpacityLevel | 'not-sure';
  looks: FinderLookId[];
  colours: string[]; // empty = Any
  budget: FinderBudgetId; // 'any' = Any
  // Entry 3: Match my room colours (curtains)
  wallColourId?: string;
  sofaColourId?: string; // 'no-sofa' or palette id
  harmonyStyle?: RoomHarmonyStyle;
  // Extra user-applied refinements inside "See more" (never override locked constraints)
  refineColours: string[];
  refineMaterials: string[];
  refineWeaves: string[];
  refineDesigns: string[];
  refineLooks: FinderLookId[];
  refineOpacities: OpacityLevel[];
  refineRooms: SpaceRoom[];
}

export const INITIAL_FINDER_STATE: UnifiedFinderState = {
  entryMode: 'choose',
  searchText: '',
  needs: [],
  looks: [],
  colours: [],
  budget: 'any',
  refineColours: [],
  refineMaterials: [],
  refineWeaves: [],
  refineDesigns: [],
  refineLooks: [],
  refineOpacities: [],
  refineRooms: [],
};

export interface FinderOptionMeta<T extends string = string> {
  id: T;
  label: string;
  detail: string;
}

export const FINDER_ITEMS: FinderOptionMeta<FinderItemChoice>[] = [
  {
    id: 'curtains',
    label: 'Curtains',
    detail: 'Full-length window drapery and privacy folds.',
  },
  {
    id: 'sheers',
    label: 'Sheers',
    detail: 'Airy translucent cloth for natural daylight.',
  },
  {
    id: 'upholstery',
    label: 'Sofa & Seating',
    detail: 'Durable fabrics suited to regular daily seating.',
  },
  {
    id: 'light-upholstery',
    label: 'Accent & Cushions',
    detail: 'Occasional chairs, headboards, and scatter cushions.',
  },
];

export const FINDER_ROOMS: FinderOptionMeta<SpaceRoom>[] = [
  { id: 'living', label: 'Living Room', detail: 'Daylight, guests, and everyday lounging.' },
  { id: 'bedroom', label: 'Bedroom', detail: 'Restful privacy and light control.' },
  { id: 'dining', label: 'Dining Room', detail: 'Tailored drape and easy upkeep.' },
  { id: 'study', label: 'Study', detail: 'Low screen glare and calm texture.' },
  { id: 'balcony', label: 'Balcony Door', detail: 'Breezy light and open views.' },
];

export const FINDER_LOOKS: FinderOptionMeta<FinderLookId>[] = [
  { id: 'plain', label: 'Plain', detail: 'Calm, solid surface with minimal visual noise.' },
  { id: 'textured', label: 'Textured', detail: 'Visible slub, bouclé loops, chevron, or woven grain.' },
  { id: 'patterned', label: 'Patterned', detail: 'Ikat, stripes, checks, florals, geometric, or jacquard motifs.' },
  { id: 'embellished', label: 'Embellished', detail: 'Raised embroidery or decorative stitched detail.' },
];

export const FINDER_NEEDS_META: Record<
  FinderNeedId,
  { label: string; detail: string; isSafetyOrCore: boolean; requiresTag?: 'petFriendly' | 'stainResistant' }
> = {
  daylight: {
    label: 'Natural daylight',
    detail: 'Sheer or light-filtering fabrics that keep rooms bright.',
    isSafetyOrCore: true,
  },
  'light-filtering': {
    label: 'Soft light filtering',
    detail: 'Diffuses harsh glare without plunging rooms into shade.',
    isSafetyOrCore: true,
  },
  dimout: {
    label: 'Dimout glare control',
    detail: 'Tighter weave that cuts bright sun and screen glare.',
    isSafetyOrCore: true,
  },
  darkness: {
    label: 'Block most light',
    detail: 'Blackout-rated cloths for deeper bedroom darkness.',
    isSafetyOrCore: true,
  },
  privacy: {
    label: 'Extra privacy',
    detail: 'Dimout/blackout curtains, or sheers verified for softer daytime privacy.',
    isSafetyOrCore: true,
  },
  'easy-care': {
    label: 'Easy care',
    detail: 'Only fabrics marked easy care in the catalogue.',
    isSafetyOrCore: true,
  },
  'heavy-wear': {
    label: 'Daily heavy wear',
    detail: 'Upholstery rated 35,000+ Martindale rubs.',
    isSafetyOrCore: true,
  },
  pets: {
    label: 'Pet-friendly',
    detail: 'Requires a saved pet-friendly tag on the fabric.',
    isSafetyOrCore: true,
    requiresTag: 'petFriendly',
  },
  stains: {
    label: 'Stain-resistant',
    detail: 'Requires a saved stain-resistant tag on the fabric.',
    isSafetyOrCore: true,
    requiresTag: 'stainResistant',
  },
};

export function getNeedsForItem(item?: FinderItemChoice): FinderNeedId[] {
  switch (item) {
    case 'sheers':
      return ['daylight', 'privacy', 'easy-care'];
    case 'upholstery':
      return ['heavy-wear', 'easy-care', 'pets', 'stains'];
    case 'light-upholstery':
      return ['easy-care', 'heavy-wear', 'pets', 'stains'];
    case 'curtains':
    default:
      return ['daylight', 'privacy', 'darkness', 'easy-care', 'pets', 'stains'];
  }
}

export const LIGHT_LEVEL_OPTIONS: {
  id: OpacityLevel;
  label: string;
  detail: string;
}[] = [
  { id: 'sheer', label: 'Sheer', detail: 'Airy, translucent weave for maximum daylight.' },
  { id: 'light-filtering', label: 'Light-filtering', detail: 'Softens direct sunlight while keeping rooms bright.' },
  { id: 'dimout', label: 'Dimout', detail: 'Reduces strong glare and offers evening privacy.' },
  { id: 'blackout', label: 'Blackout', detail: 'Blocks most incoming light for restful rooms.' },
];

// ---------------------------------------------------------------------------
// Flat Room-Colour Table (derived from staff-editable taxonomy colour buckets)
// No photos, no AI — flat architectural colour blocks only.
// ---------------------------------------------------------------------------

export interface RoomPaletteSwatch {
  id: string;
  label: string;
  hex: string;
  bucket: FinderColourBucket;
  toneGroup: 'neutral-light' | 'neutral-warm' | 'neutral-dark' | 'cool' | 'warm' | 'earthy';
}

const DEFAULT_ROOM_PALETTE: RoomPaletteSwatch[] = [
  { id: 'white-ivory', label: 'White / Ivory', hex: '#F4F1EA', bucket: 'white-ivory', toneGroup: 'neutral-light' },
  { id: 'beige-cream', label: 'Beige / Cream', hex: '#D6C7B2', bucket: 'beige-cream', toneGroup: 'neutral-warm' },
  { id: 'grey', label: 'Grey / Stone', hex: '#8A8D8C', bucket: 'grey', toneGroup: 'neutral-dark' },
  { id: 'black', label: 'Charcoal / Black', hex: '#2B2B29', bucket: 'black', toneGroup: 'neutral-dark' },
  { id: 'blue', label: 'Blue', hex: '#35506A', bucket: 'blue', toneGroup: 'cool' },
  { id: 'green', label: 'Green', hex: '#4B5D46', bucket: 'green', toneGroup: 'cool' },
  { id: 'brown', label: 'Brown / Wood', hex: '#6E4A35', bucket: 'brown', toneGroup: 'earthy' },
  { id: 'yellow-gold', label: 'Ochre / Gold', hex: '#C29B4D', bucket: 'yellow-gold', toneGroup: 'warm' },
  { id: 'pink', label: 'Blush / Rose', hex: '#C8928F', bucket: 'pink', toneGroup: 'warm' },
  { id: 'orange', label: 'Terracotta', hex: '#C66D3B', bucket: 'orange', toneGroup: 'earthy' },
  { id: 'red', label: 'Deep Red', hex: '#8A3333', bucket: 'red', toneGroup: 'warm' },
];

export function getRoomPalette(taxonomy: TaxonomyConfig): RoomPaletteSwatch[] {
  return DEFAULT_ROOM_PALETTE.map((entry) => {
    const fromTax = taxonomy.colours.find((c) => c.id === entry.id);
    if (fromTax && fromTax.swatch && !fromTax.swatch.startsWith('linear-gradient')) {
      return {
        ...entry,
        label: fromTax.label || entry.label,
        hex: fromTax.swatch,
      };
    }
    return entry;
  });
}

const HARMONY_RULES: Record<
  FinderColourBucket,
  { blend: FinderColourBucket[]; gentle: FinderColourBucket[]; bold: FinderColourBucket[] }
> = {
  'white-ivory': {
    blend: ['white-ivory', 'beige-cream'],
    gentle: ['grey', 'brown', 'yellow-gold'],
    bold: ['blue', 'green', 'black', 'red'],
  },
  'beige-cream': {
    blend: ['beige-cream', 'white-ivory'],
    gentle: ['brown', 'grey', 'green'],
    bold: ['blue', 'black', 'orange', 'red'],
  },
  grey: {
    blend: ['grey', 'white-ivory'],
    gentle: ['blue', 'beige-cream', 'pink'],
    bold: ['yellow-gold', 'orange', 'green', 'red'],
  },
  black: {
    blend: ['black', 'grey'],
    gentle: ['beige-cream', 'white-ivory', 'brown'],
    bold: ['yellow-gold', 'orange', 'red', 'green'],
  },
  blue: {
    blend: ['blue', 'grey'],
    gentle: ['white-ivory', 'beige-cream', 'green'],
    bold: ['orange', 'yellow-gold', 'brown', 'pink'],
  },
  green: {
    blend: ['green', 'beige-cream'],
    gentle: ['white-ivory', 'brown', 'grey'],
    bold: ['pink', 'orange', 'yellow-gold', 'red'],
  },
  brown: {
    blend: ['brown', 'beige-cream'],
    gentle: ['white-ivory', 'green', 'yellow-gold'],
    bold: ['blue', 'black', 'orange'],
  },
  'yellow-gold': {
    blend: ['yellow-gold', 'beige-cream'],
    gentle: ['white-ivory', 'brown', 'grey'],
    bold: ['blue', 'green', 'black'],
  },
  pink: {
    blend: ['pink', 'white-ivory'],
    gentle: ['beige-cream', 'grey', 'brown'],
    bold: ['green', 'blue', 'black'],
  },
  orange: {
    blend: ['orange', 'brown'],
    gentle: ['beige-cream', 'white-ivory', 'yellow-gold'],
    bold: ['blue', 'green', 'black'],
  },
  red: {
    blend: ['red', 'brown'],
    gentle: ['beige-cream', 'white-ivory', 'grey'],
    bold: ['green', 'blue', 'yellow-gold'],
  },
  multicolour: {
    blend: ['beige-cream', 'white-ivory'],
    gentle: ['grey', 'brown'],
    bold: ['blue', 'green', 'yellow-gold'],
  },
  other: {
    blend: ['beige-cream', 'white-ivory'],
    gentle: ['grey', 'brown'],
    bold: ['blue', 'green'],
  },
};

export interface HarmonyPreview {
  style: RoomHarmonyStyle;
  label: string;
  description: string;
  buckets: FinderColourBucket[];
  previewHexes: string[];
  matchCount: number;
}

export function getRoomHarmonyPreviews(
  wallId: string | undefined,
  sofaId: string | undefined,
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig
): HarmonyPreview[] {
  const palette = getRoomPalette(taxonomy);
  const wallSwatch =
    palette.find((p) => p.id === wallId) ?? palette[0];
  const sofaSwatch =
    sofaId && sofaId !== 'no-sofa'
      ? palette.find((p) => p.id === sofaId)
      : undefined;

  const wallRule = HARMONY_RULES[wallSwatch.bucket] ?? HARMONY_RULES['white-ivory'];
  const sofaRule = sofaSwatch ? HARMONY_RULES[sofaSwatch.bucket] : undefined;

  const mergeUnique = (primary: FinderColourBucket[], secondary?: FinderColourBucket[]) => {
    const out: FinderColourBucket[] = [];
    for (const b of primary) {
      if (!out.includes(b)) out.push(b);
    }
    if (secondary) {
      for (const b of secondary) {
        if (!out.includes(b) && out.length < 4) out.push(b);
      }
    }
    return out;
  };

  const blendBuckets = sofaSwatch
    ? mergeUnique(wallRule.blend, [sofaSwatch.bucket])
    : wallRule.blend;

  const gentleBuckets = sofaRule
    ? mergeUnique(wallRule.gentle, sofaRule.gentle)
    : wallRule.gentle;

  const sofaBucket = sofaSwatch?.bucket;
  const boldBuckets = sofaRule && sofaBucket
    ? mergeUnique(
        wallRule.bold.filter((b) => b !== wallSwatch.bucket && b !== sofaBucket),
        sofaRule.bold.filter((b) => b !== wallSwatch.bucket && b !== sofaBucket)
      )
    : wallRule.bold.filter((b) => b !== wallSwatch.bucket);

  const curtainPool = fabrics.filter((f) => isFabricEligibleForItem(f, 'curtains'));

  const toHexes = (buckets: FinderColourBucket[]) =>
    buckets
      .slice(0, 3)
      .map((b) => palette.find((p) => p.bucket === b)?.hex ?? '#D6C7B2');

  const countFor = (buckets: FinderColourBucket[]) =>
    curtainPool.filter((f) =>
      f.variants.some((v) => buckets.includes(getVariantFinderColour(v)))
    ).length;

  return [
    {
      style: 'blend',
      label: 'Blend',
      description: sofaSwatch
        ? `Soft tonal shades close to ${wallSwatch.label} walls and ${sofaSwatch.label} seating.`
        : `Calm tonal drapes that melt quietly into ${wallSwatch.label} walls.`,
      buckets: blendBuckets,
      previewHexes: toHexes(blendBuckets),
      matchCount: countFor(blendBuckets),
    },
    {
      style: 'gentle-contrast',
      label: 'Gentle contrast',
      description: sofaSwatch
        ? `Balanced mid-tones that bridge ${wallSwatch.label} walls with ${sofaSwatch.label} seating.`
        : `Subtle contrast that frames ${wallSwatch.label} walls without shouting.`,
      buckets: gentleBuckets,
      previewHexes: toHexes(gentleBuckets),
      matchCount: countFor(gentleBuckets),
    },
    {
      style: 'bold',
      label: 'Bold',
      description: sofaSwatch
        ? `Confident curtain tones that stand apart from both ${wallSwatch.label} and ${sofaSwatch.label}.`
        : `Distinct curtain colours that anchor ${wallSwatch.label} walls as a focal point.`,
      buckets: boldBuckets,
      previewHexes: toHexes(boldBuckets),
      matchCount: countFor(boldBuckets),
    },
  ];
}

// ---------------------------------------------------------------------------
// Saved Fabric Attribute Helpers (strict — zero invented values)
// ---------------------------------------------------------------------------

export function getFabricLooks(f: Fabric): FinderLookId[] {
  const tech = getFabricTechnique(f);
  const pat = getFabricPattern(f);
  const looks: FinderLookId[] = [];

  if (tech === 'plain' && pat === 'plain') {
    looks.push('plain');
  }
  if (
    tech === 'textured' ||
    tech === 'multi-tone' ||
    tech === 'embossed' ||
    tech === 'textured-leather' ||
    f.weave === 'linen-slub' ||
    f.weave === 'boucle' ||
    f.weave === 'herringbone' ||
    f.weave === 'basketweave' ||
    f.weave === 'chenille'
  ) {
    looks.push('textured');
  }
  if (
    pat !== 'plain' ||
    tech === 'printed' ||
    tech === 'jacquard' ||
    tech === 'patterned'
  ) {
    looks.push('patterned');
  }
  if (tech === 'embroidered' || Boolean(f.decoration?.trim())) {
    looks.push('embellished');
  }
  return looks;
}

export function isFabricEligibleForItem(f: Fabric, item?: FinderItemChoice): boolean {
  if (!isFabricAvailable(f)) return false;
  if (!item) return true;
  const apps = f.applications ?? [];

  switch (item) {
    case 'sheers':
      return f.opacity === 'sheer' || apps.includes('sheers');
    case 'curtains':
      return apps.includes('curtains') || f.use === 'curtains' || f.use === 'both';
    case 'upholstery': {
      const canUpholster =
        apps.includes('upholstery') || f.use === 'upholstery' || f.use === 'both';
      return canUpholster && f.usageIntensity !== 'light-decorative';
    }
    case 'light-upholstery':
      return (
        apps.includes('light-upholstery') ||
        apps.includes('upholstery') ||
        f.use === 'upholstery' ||
        f.use === 'both'
      );
    default:
      return true;
  }
}

export function matchesNeedStrict(
  f: Fabric,
  need: FinderNeedId,
  item?: FinderItemChoice
): boolean {
  switch (need) {
    case 'daylight':
      return f.opacity === 'sheer' || f.opacity === 'light-filtering';
    case 'light-filtering':
      return f.opacity === 'light-filtering';
    case 'dimout':
      return f.opacity === 'dimout';
    case 'darkness':
      return f.opacity === 'blackout';
    case 'privacy':
      if (item === 'sheers') return f.sheerPrivacyVerified === true;
      return f.opacity === 'dimout' || f.opacity === 'blackout';
    case 'easy-care':
      return f.easyCare === true;
    case 'heavy-wear':
      return typeof f.martindale === 'number' && f.martindale >= 35000;
    case 'pets':
      // Never invent — only match explicitly saved petFriendly tag
      return f.petFriendly === true;
    case 'stains':
      // Never invent — only match explicitly saved stainResistant tag
      return f.stainResistant === true;
    default:
      return true;
  }
}

export function countNeedMatches(
  fabrics: Fabric[],
  item: FinderItemChoice | undefined,
  room: SpaceRoom | 'not-sure' | undefined,
  need: FinderNeedId
): number {
  return fabrics.filter((f) => {
    if (!isFabricEligibleForItem(f, item)) return false;
    if (room && room !== 'not-sure' && !f.rooms.includes(room)) return false;
    return matchesNeedStrict(f, need, item);
  }).length;
}

export function countGuidedColourMatches(
  fabrics: Fabric[],
  state: UnifiedFinderState,
  colourId: string
): number {
  const isCurtain = state.item === 'curtains' || state.entryMode === 'curtains';
  return fabrics.filter((f) => {
    if (!isFabricAvailable(f)) return false;
    if (state.item && !isFabricEligibleForItem(f, state.item)) return false;
    if (!isCurtain && state.lightLevel && state.lightLevel !== 'not-sure' && f.opacity !== state.lightLevel) {
      return false;
    }
    if (!isCurtain && state.needs.length > 0 && !state.needs.every((n) => matchesNeedStrict(f, n, state.item))) {
      return false;
    }
    if (state.looks.length > 0) {
      const fl = getFabricLooks(f);
      if (!state.looks.some((lk) => fl.includes(lk))) return false;
    }
    return f.variants.some((v) => getVariantFinderColour(v) === colourId);
  }).length;
}

export function countGuidedBudgetMatches(
  fabrics: Fabric[],
  state: UnifiedFinderState,
  budgetId: FinderBudgetId
): number {
  const isCurtain = state.item === 'curtains' || state.entryMode === 'curtains';
  return fabrics.filter((f) => {
    if (!isFabricAvailable(f)) return false;
    if (state.item && !isFabricEligibleForItem(f, state.item)) return false;
    if (!isCurtain && state.lightLevel && state.lightLevel !== 'not-sure' && f.opacity !== state.lightLevel) {
      return false;
    }
    if (!isCurtain && state.needs.length > 0 && !state.needs.every((n) => matchesNeedStrict(f, n, state.item))) {
      return false;
    }
    if (state.looks.length > 0) {
      const fl = getFabricLooks(f);
      if (!state.looks.some((lk) => fl.includes(lk))) return false;
    }
    if (state.colours.length > 0) {
      if (!f.variants.some((v) => state.colours.includes(getVariantFinderColour(v)))) {
        return false;
      }
    }
    return matchesBudget(f.pricePerMetre, budgetId);
  }).length;
}

// ---------------------------------------------------------------------------
// Search Tokenization for Entry 1 ("I know what I want")
// ---------------------------------------------------------------------------

const STOP_WORDS = new Set([
  'for',
  'in',
  'with',
  'and',
  'or',
  'the',
  'a',
  'an',
  'my',
  'of',
  'to',
  'on',
  'fabric',
  'fabrics',
  'cloth',
  'material',
  'looking',
  'want',
  'need',
]);

const COLOUR_SYNONYMS: Record<string, FinderColourBucket[]> = {
  white: ['white-ivory'],
  ivory: ['white-ivory'],
  chalk: ['white-ivory'],
  milk: ['white-ivory'],
  ecru: ['white-ivory'],
  cream: ['beige-cream'],
  beige: ['beige-cream'],
  oat: ['beige-cream'],
  oatmeal: ['beige-cream'],
  sand: ['beige-cream'],
  taupe: ['beige-cream'],
  linen: [], // material word, not colour
  brown: ['brown'],
  walnut: ['brown'],
  espresso: ['brown'],
  cognac: ['brown'],
  chocolate: ['brown'],
  wood: ['brown'],
  grey: ['grey'],
  gray: ['grey'],
  slate: ['grey'],
  charcoal: ['grey', 'black'],
  ash: ['grey'],
  stone: ['grey', 'beige-cream'],
  black: ['black'],
  obsidian: ['black'],
  onyx: ['black'],
  blue: ['blue'],
  navy: ['blue'],
  indigo: ['blue'],
  neel: ['blue'],
  cobalt: ['blue'],
  denim: ['blue'],
  teal: ['blue'],
  sky: ['blue'],
  green: ['green'],
  olive: ['green'],
  moss: ['green'],
  sage: ['green'],
  emerald: ['green'],
  forest: ['green'],
  yellow: ['yellow-gold'],
  gold: ['yellow-gold'],
  ochre: ['yellow-gold'],
  mustard: ['yellow-gold'],
  brass: ['yellow-gold'],
  amber: ['yellow-gold'],
  pink: ['pink'],
  blush: ['pink'],
  rose: ['pink'],
  mauve: ['pink'],
  plum: ['pink'],
  red: ['red'],
  maroon: ['red'],
  crimson: ['red'],
  oxblood: ['red'],
  burgundy: ['red'],
  orange: ['orange'],
  rust: ['orange'],
  terracotta: ['orange'],
  saffron: ['orange'],
  brick: ['orange'],
  multi: ['multicolour'],
  multicolour: ['multicolour'],
  multicolor: ['multicolour'],
};

const ROOM_SYNONYMS: Record<string, SpaceRoom> = {
  living: 'living',
  lounge: 'living',
  bedroom: 'bedroom',
  dining: 'dining',
  study: 'study',
  office: 'study',
  balcony: 'balcony',
};

export function tokenizeSearchQuery(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/light[\s-]+filtering/g, 'light-filtering')
    .replace(/dim[\s-]+out/g, 'dimout')
    .replace(/black[\s-]+out/g, 'blackout')
    .replace(/light[\s-]+upholstery/g, 'light-upholstery')
    .replace(/easy[\s-]+care/g, 'easy-care')
    .replace(/[^a-z0-9\-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function fabricMatchesToken(
  f: Fabric,
  token: string,
  taxonomy: TaxonomyConfig
): { matched: boolean; variant?: FabricVariant; field?: string } {
  // 1. Exact SKU/code match
  if (f.sku.toLowerCase().includes(token)) {
    return { matched: true, field: 'code' };
  }

  // 2. Colour synonym match -> pick exact matching variant
  const synBuckets = COLOUR_SYNONYMS[token];
  if (synBuckets && synBuckets.length > 0) {
    const matchedVar = f.variants.find(
      (v) =>
        synBuckets.includes(getVariantFinderColour(v)) ||
        v.name.toLowerCase().includes(token)
    );
    if (matchedVar) {
      return { matched: true, variant: matchedVar, field: 'colour' };
    }
    return { matched: false };
  }

  // 3. Variant name direct match
  const directVar = f.variants.find((v) => v.name.toLowerCase().includes(token));
  if (directVar) {
    return { matched: true, variant: directVar, field: 'colour' };
  }

  // 4. Room synonym match
  const roomKey = ROOM_SYNONYMS[token];
  if (roomKey) {
    return {
      matched: f.rooms.includes(roomKey),
      field: 'room',
    };
  }

  // 5. Usage / application terms
  if (['curtain', 'curtains', 'drape', 'drapes', 'drapery'].includes(token)) {
    return {
      matched: isFabricEligibleForItem(f, 'curtains'),
      field: 'use',
    };
  }
  if (['sheer', 'sheers'].includes(token)) {
    return {
      matched: isFabricEligibleForItem(f, 'sheers') || f.opacity === 'sheer',
      field: 'use',
    };
  }
  if (['upholstery', 'sofa', 'couch', 'seating'].includes(token)) {
    return {
      matched: isFabricEligibleForItem(f, 'upholstery'),
      field: 'use',
    };
  }
  if (['light-upholstery', 'cushion', 'cushions', 'headboard', 'accent'].includes(token)) {
    return {
      matched: isFabricEligibleForItem(f, 'light-upholstery'),
      field: 'use',
    };
  }

  // 6. Opacity / light level terms
  if (token === 'light-filtering' || token === 'dimout' || token === 'blackout') {
    return { matched: f.opacity === token, field: 'light' };
  }
  if (token === 'easy-care' || token === 'washable') {
    return { matched: f.easyCare === true, field: 'care' };
  }

  // 7. Look terms
  const looks = getFabricLooks(f);
  if (token === 'plain' || token === 'solid') {
    return { matched: looks.includes('plain'), field: 'look' };
  }
  if (token === 'textured' || token === 'texture') {
    return { matched: looks.includes('textured'), field: 'look' };
  }
  if (token === 'patterned' || token === 'pattern') {
    return { matched: looks.includes('patterned'), field: 'look' };
  }
  if (token === 'embellished' || token === 'embroidered' || token === 'embroidery') {
    return {
      matched:
        getFabricTechnique(f) === 'embroidered' ||
        Boolean(f.decoration?.toLowerCase().includes('embroider')),
      field: 'design',
    };
  }

  // 8. Structured material, weave, technique, pattern, name, composition, tags
  const cat = getFabricCategory(f);
  const tech = getFabricTechnique(f);
  const pat = getFabricPattern(f);
  const matLabel = (MATERIAL_LABELS[f.material] ?? f.material).toLowerCase();
  const catLabel = (taxonomy.fabricTypes.find((t) => t.id === cat)?.label ?? cat).toLowerCase();
  const weaveLabel = (WEAVE_CONSTRUCTION_LABELS[f.weave] ?? f.weave).toLowerCase();
  const patLabel = (taxonomy.patterns.find((p) => p.id === pat)?.label ?? pat).toLowerCase();
  const techLabel = (taxonomy.techniques.find((t) => t.id === tech)?.label ?? tech).toLowerCase();

  const haystack = [
    f.name,
    f.tagline,
    f.composition,
    matLabel,
    f.material,
    catLabel,
    f.weave,
    weaveLabel,
    pat,
    patLabel,
    tech,
    techLabel,
    f.decoration ?? '',
    f.collectionName ?? '',
    ...(f.finderTags ?? []),
  ]
    .join(' ')
    .toLowerCase();

  if (haystack.includes(token)) {
    return { matched: true, field: 'attribute' };
  }
  // Handle simple plural ("stripes"/"stripe", "florals"/"floral", "linens"/"linen")
  if (token.endsWith('s') && token.length > 3 && haystack.includes(token.slice(0, -1))) {
    return { matched: true, field: 'attribute' };
  }
  if (token === 'boucle' && haystack.includes('bouclé')) {
    return { matched: true, field: 'material' };
  }
  if (token === 'voile' && f.weave === 'sheer-voile') {
    return { matched: true, field: 'weave' };
  }
  if (token === 'floral' && (pat === 'floral' || pat === 'botanical')) {
    return { matched: true, field: 'design' };
  }

  return { matched: false };
}

// ---------------------------------------------------------------------------
// Unified Recommendation Result
// ---------------------------------------------------------------------------

export interface FinderPick {
  fabric: Fabric;
  matchedVariant: FabricVariant;
  reason: string;
  matchedLooks: FinderLookId[];
  matchedAllLooks: boolean;
}

export interface FilterBucketCount {
  id: string;
  label: string;
  count: number;
  swatch?: string;
}

export interface ClosestBudgetPick {
  pick: FinderPick;
  priceDelta: number;
  direction: 'below' | 'above';
  label: string;
}

export interface FinderCloseOption {
  pick: FinderPick;
  differenceLabel: string;
  relaxedCount: number;
  priorityTier: number;
  priceDelta: number;
}

export interface UnifiedFinderFilterCounts {
  colours: FilterBucketCount[];
  budgets: FilterBucketCount[];
  materials: FilterBucketCount[];
  weaves: FilterBucketCount[];
  designs: FilterBucketCount[];
  looks: FilterBucketCount[];
  rooms: FilterBucketCount[];
  opacities: FilterBucketCount[];
}

export interface UnifiedFinderResult {
  bestPicks: FinderPick[];
  moreMatches: FinderPick[];
  totalBeforeRefinement: number;
  totalAfterRefinement: number;
  lockedConstraints: { label: string; value: string }[];
  harmonyPreview?: HarmonyPreview;
  wallSwatch?: RoomPaletteSwatch;
  sofaSwatch?: RoomPaletteSwatch;
  noMatchReason: string | null;
  missingTagNote: string | null;
  tokenBreakdown: { token: string; count: number }[];
  filterCounts: UnifiedFinderFilterCounts;
  hasActiveRefinements: boolean;
  hasActiveBudget: boolean;
  budgetNoMatch: boolean;
  closestBudgetPicks: ClosestBudgetPick[];
  closeOptions: FinderCloseOption[];
}

function buildOneLineReason(
  f: Fabric,
  variant: FabricVariant,
  state: UnifiedFinderState,
  matchedLooks: FinderLookId[],
  taxonomy: TaxonomyConfig
): string {
  const parts: string[] = [];

  if (state.looks.length >= 2) {
    if (matchedLooks.length === state.looks.length) {
      parts.push(
        `Matches both ${matchedLooks.map(lookLabel).join(' & ')}`
      );
    } else if (matchedLooks.length > 0) {
      parts.push(
        `Matches ${matchedLooks.map(lookLabel).join(', ')} only`
      );
    }
  } else if (matchedLooks.length === 1 && state.looks.length === 1) {
    parts.push(`${lookLabel(matchedLooks[0])} look`);
  }

  parts.push(MATERIAL_LABELS[f.material] ?? f.material);

  const pat = getFabricPattern(f);
  if (pat !== 'plain') {
    parts.push(taxonomy.patterns.find((p) => p.id === pat)?.label ?? pat);
  }

  if (
    state.item === 'curtains' ||
    state.item === 'sheers' ||
    (!state.item && f.use === 'curtains')
  ) {
    parts.push(OPACITY_LABELS[f.opacity]);
  } else if (typeof f.martindale === 'number') {
    parts.push(`${Math.round(f.martindale / 1000)}k rubs`);
  }

  if (state.room && state.room !== 'not-sure' && f.rooms.includes(state.room)) {
    const rLabel = FINDER_ROOMS.find((r) => r.id === state.room)?.label;
    if (rLabel) parts.push(rLabel);
  } else if (state.entryMode === 'room-colour' || state.searchText.trim()) {
    parts.push(variant.name);
  }

  return parts.filter(Boolean).slice(0, 4).join(' · ');
}

function lookLabel(id: FinderLookId): string {
  return FINDER_LOOKS.find((l) => l.id === id)?.label ?? id;
}

export function runUnifiedFinder(
  state: UnifiedFinderState,
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig
): UnifiedFinderResult {
  const lockedConstraints: { label: string; value: string }[] = [];

  const isCurtainFlow = state.item === 'curtains' || state.entryMode === 'curtains';

  // Determine locked item
  if (state.item) {
    const itemMeta = FINDER_ITEMS.find((i) => i.id === state.item);
    if (itemMeta) lockedConstraints.push({ label: 'Item', value: itemMeta.label });
  }

  // Determine locked light level (not used in curtain flow)
  if (!isCurtainFlow && state.lightLevel && state.lightLevel !== 'not-sure') {
    lockedConstraints.push({
      label: 'Light',
      value: OPACITY_LABELS[state.lightLevel],
    });
  }

  // Determine locked needs (not used in curtain flow)
  if (!isCurtainFlow) {
    for (const need of state.needs) {
      lockedConstraints.push({
        label: 'Need',
        value: FINDER_NEEDS_META[need].label,
      });
    }
  }

  // Room-colour harmony resolution (Entry 3)
  const palette = getRoomPalette(taxonomy);
  const wallSwatch =
    state.entryMode === 'room-colour' && state.wallColourId
      ? palette.find((p) => p.id === state.wallColourId)
      : undefined;
  const sofaSwatch =
    state.entryMode === 'room-colour' && state.sofaColourId && state.sofaColourId !== 'no-sofa'
      ? palette.find((p) => p.id === state.sofaColourId)
      : undefined;

  let harmonyPreview: HarmonyPreview | undefined;
  if (state.entryMode === 'room-colour' && state.wallColourId && state.harmonyStyle) {
    const previews = getRoomHarmonyPreviews(
      state.wallColourId,
      state.sofaColourId,
      fabrics,
      taxonomy
    );
    harmonyPreview = previews.find((p) => p.style === state.harmonyStyle);
  }

  // Tokenize search query (Entry 1)
  const searchTokens =
    state.searchText.trim().length > 0 ? tokenizeSearchQuery(state.searchText) : [];
  const tokenBreakdown = searchTokens.map((token) => ({
    token,
    count: fabrics.filter(
      (f) => isFabricAvailable(f) && fabricMatchesToken(f, token, taxonomy).matched
    ).length,
  }));

  // Track if any chosen need relies on a missing/blank tag across the catalogue
  const missingTagNeeds = state.needs.filter((n) => {
    const reqTag = FINDER_NEEDS_META[n].requiresTag;
    if (!reqTag) return false;
    return !fabrics.some((f) => f[reqTag] === true);
  });
  const missingTagNote =
    missingTagNeeds.length > 0
      ? `No fabrics in our saved catalogue currently have a verified tag for: ${missingTagNeeds
          .map((n) => FINDER_NEEDS_META[n].label)
          .join(', ')}. We never guess these properties — ask our team on WhatsApp to confirm suitable rolls.`
      : null;

  // Step 1: Hard-filter strictly (NEVER silently drop item, lightLevel, needs, or search tokens)
  const coreMatchesIgnoringBudget: {
    fabric: Fabric;
    variant: FabricVariant;
    matchedLooks: FinderLookId[];
    matchedAllLooks: boolean;
  }[] = [];
  const colourCountPool: Fabric[] = [];

  for (const f of fabrics) {
    if (!isFabricAvailable(f)) continue;

    // Item lock
    if (state.item && !isFabricEligibleForItem(f, state.item)) continue;

    // Light level lock (skipped for curtains)
    if (!isCurtainFlow && state.lightLevel && state.lightLevel !== 'not-sure' && f.opacity !== state.lightLevel) {
      continue;
    }

    // Safety / Care needs lock (skipped for curtains)
    if (!isCurtainFlow && state.needs.length > 0) {
      const ok = state.needs.every((need) => matchesNeedStrict(f, need, state.item));
      if (!ok) continue;
    }

    // Search AND-matching (Entry 1)
    let searchMatchedVariant: FabricVariant | undefined;
    if (searchTokens.length > 0) {
      let allMatched = true;
      for (const tok of searchTokens) {
        const res = fabricMatchesToken(f, tok, taxonomy);
        if (!res.matched) {
          allMatched = false;
          break;
        }
        if (res.variant && !searchMatchedVariant) {
          searchMatchedVariant = res.variant;
        }
      }
      if (!allMatched) continue;
    }

    // Room-colour harmony matching (Entry 3)
    let colourMatchedVariant: FabricVariant | undefined;
    if (harmonyPreview && harmonyPreview.buckets.length > 0) {
      const v = f.variants.find((vr) =>
        harmonyPreview!.buckets.includes(getVariantFinderColour(vr))
      );
      if (!v) continue;
      colourMatchedVariant = v;
    }

    // Look matching (multi-select: fabrics with ALL chosen looks ranked first, then each)
    const fabricLooks = getFabricLooks(f);
    let matchedLooks: FinderLookId[] = [];
    let matchedAllLooks = true;
    if (state.looks.length > 0) {
      matchedLooks = state.looks.filter((lk) => fabricLooks.includes(lk));
      if (matchedLooks.length === 0) continue;
      matchedAllLooks = matchedLooks.length === state.looks.length;
    }

    // Eligible for colour filter count pool (before optional state.colours filter)
    if (state.budget === 'any' || matchesBudget(f.pricePerMetre, state.budget)) {
      colourCountPool.push(f);
    }

    // Optional guided colour choice (Entry 2)
    let guidedColourVariant: FabricVariant | undefined;
    if (state.colours.length > 0) {
      const v = f.variants.find((vr) =>
        state.colours.includes(getVariantFinderColour(vr))
      );
      if (!v) continue;
      guidedColourVariant = v;
    }

    const pickedVariant =
      searchMatchedVariant ?? colourMatchedVariant ?? guidedColourVariant ?? f.variants[0];
    if (!pickedVariant) continue;

    coreMatchesIgnoringBudget.push({
      fabric: f,
      variant: pickedVariant,
      matchedLooks,
      matchedAllLooks,
    });
  }

  const hasActiveBudget = state.budget !== 'any';
  const budgetMeta = getBudgetOption(state.budget);

  // Separate budget-filtered pool while keeping pre-budget pool for closest-price fallback & budget counts
  const coreMatches = hasActiveBudget
    ? coreMatchesIgnoringBudget.filter((row) =>
        matchesBudget(row.fabric.pricePerMetre, state.budget)
      )
    : coreMatchesIgnoringBudget;

  // Build filter counts strictly from locked core matches (budget counts come from pre-budget pool so users can always switch budget tiers!)
  const colourMap = new Map<string, number>();
  const materialMap = new Map<string, number>();
  const weaveMap = new Map<string, number>();
  const designMap = new Map<string, number>();
  const lookMap = new Map<FinderLookId, number>();
  const roomMap = new Map<SpaceRoom, number>();
  const opacityMap = new Map<OpacityLevel, number>();

  const colourPoolSource =
    state.colours.length > 0 && colourCountPool.length > 0
      ? colourCountPool
      : (coreMatches.length > 0 ? coreMatches : coreMatchesIgnoringBudget).map((r) => r.fabric);
  for (const f of colourPoolSource) {
    const seenCols = new Set<string>();
    for (const v of f.variants) {
      const c = getVariantFinderColour(v);
      if (!seenCols.has(c)) {
        seenCols.add(c);
        colourMap.set(c, (colourMap.get(c) ?? 0) + 1);
      }
    }
  }

  const filterCountSource = coreMatches.length > 0 ? coreMatches : coreMatchesIgnoringBudget;
  for (const row of filterCountSource) {
    const f = row.fabric;
    materialMap.set(f.material, (materialMap.get(f.material) ?? 0) + 1);
    weaveMap.set(f.weave, (weaveMap.get(f.weave) ?? 0) + 1);
    const pat = getFabricPattern(f);
    if (pat) {
      designMap.set(pat, (designMap.get(pat) ?? 0) + 1);
    }
    for (const lk of getFabricLooks(f)) {
      lookMap.set(lk, (lookMap.get(lk) ?? 0) + 1);
    }
    for (const r of f.rooms) {
      roomMap.set(r, (roomMap.get(r) ?? 0) + 1);
    }
    opacityMap.set(f.opacity, (opacityMap.get(f.opacity) ?? 0) + 1);
  }

  const budgetFilterCounts: FilterBucketCount[] = [
    {
      id: 'any',
      label: 'Any',
      count: coreMatchesIgnoringBudget.length,
    },
    ...FINDER_BUDGET_OPTIONS.map((b) => ({
      id: b.id,
      label: b.label,
      count: coreMatchesIgnoringBudget.filter((row) =>
        matchesBudget(row.fabric.pricePerMetre, b.id)
      ).length,
    })),
  ];

  const filterCounts: UnifiedFinderFilterCounts = {
    colours: taxonomy.colours
      .filter((c) => (colourMap.get(c.id) ?? 0) > 0)
      .map((c) => ({
        id: c.id,
        label: c.label,
        count: colourMap.get(c.id) ?? 0,
        swatch: c.swatch,
      })),
    budgets: budgetFilterCounts,
    materials: Array.from(materialMap.entries())
      .map(([id, count]) => ({
        id,
        label: MATERIAL_LABELS[id as Fabric['material']] ?? id,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    weaves: Array.from(weaveMap.entries())
      .map(([id, count]) => ({
        id,
        label: WEAVE_CONSTRUCTION_LABELS[id as Fabric['weave']] ?? id,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    designs: Array.from(designMap.entries())
      .map(([id, count]) => ({
        id,
        label: taxonomy.patterns.find((p) => p.id === id)?.label ?? id,
        count,
      }))
      .sort((a, b) => b.count - a.count),
    looks: FINDER_LOOKS.filter((l) => (lookMap.get(l.id) ?? 0) > 0).map((l) => ({
      id: l.id,
      label: l.label,
      count: lookMap.get(l.id) ?? 0,
    })),
    rooms: FINDER_ROOMS.filter((r) => (roomMap.get(r.id) ?? 0) > 0).map((r) => ({
      id: r.id,
      label: r.label,
      count: roomMap.get(r.id) ?? 0,
    })),
    opacities: LIGHT_LEVEL_OPTIONS.filter((o) => (opacityMap.get(o.id) ?? 0) > 0).map(
      (o) => ({
        id: o.id,
        label: o.label,
        count: opacityMap.get(o.id) ?? 0,
      })
    ),
  };

  // Step 2: Apply user refinements inside "See more"
  const hasActiveRefinements =
    state.refineColours.length > 0 ||
    state.refineMaterials.length > 0 ||
    state.refineWeaves.length > 0 ||
    state.refineDesigns.length > 0 ||
    state.refineLooks.length > 0 ||
    state.refineOpacities.length > 0 ||
    state.refineRooms.length > 0;

  const matchesRefinements = (f: Fabric): boolean => {
    if (state.refineColours.length > 0) {
      const hasCol = f.variants.some((v) =>
        state.refineColours.includes(getVariantFinderColour(v))
      );
      if (!hasCol) return false;
    }
    if (state.refineMaterials.length > 0 && !state.refineMaterials.includes(f.material)) {
      return false;
    }
    if (state.refineWeaves.length > 0 && !state.refineWeaves.includes(f.weave)) {
      return false;
    }
    if (state.refineDesigns.length > 0 && !state.refineDesigns.includes(getFabricPattern(f))) {
      return false;
    }
    if (state.refineLooks.length > 0) {
      const fl = getFabricLooks(f);
      if (!state.refineLooks.some((lk) => fl.includes(lk))) return false;
    }
    if (state.refineOpacities.length > 0 && !state.refineOpacities.includes(f.opacity)) {
      return false;
    }
    if (state.refineRooms.length > 0 && !state.refineRooms.some((r) => f.rooms.includes(r))) {
      return false;
    }
    return true;
  };

  const toPick = ({
    fabric,
    variant,
    matchedLooks,
    matchedAllLooks,
  }: (typeof coreMatches)[number]): FinderPick => {
    let resolvedVariant = variant;
    if (state.refineColours.length > 0) {
      const refinedVar = fabric.variants.find((v) =>
        state.refineColours.includes(getVariantFinderColour(v))
      );
      if (refinedVar) resolvedVariant = refinedVar;
    }
    return {
      fabric,
      matchedVariant: resolvedVariant,
      matchedLooks,
      matchedAllLooks,
      reason: buildOneLineReason(
        fabric,
        resolvedVariant,
        state,
        matchedLooks,
        taxonomy
      ),
    };
  };

  const refined = coreMatches
    .filter(({ fabric }) => matchesRefinements(fabric))
    .map(toPick);

  // Sort: ALL chosen looks first, then count of matched looks desc, then featuredRibbon, then price asc
  const sortPicks = (list: FinderPick[]) =>
    list.sort((a, b) => {
      if (state.looks.length >= 2) {
        if (a.matchedAllLooks !== b.matchedAllLooks) {
          return a.matchedAllLooks ? -1 : 1;
        }
        if (b.matchedLooks.length !== a.matchedLooks.length) {
          return b.matchedLooks.length - a.matchedLooks.length;
        }
      }
      const aFeat = a.fabric.featuredRibbon ? 1 : 0;
      const bFeat = b.fabric.featuredRibbon ? 1 : 0;
      if (bFeat !== aFeat) return bFeat - aFeat;
      return a.fabric.pricePerMetre - b.fabric.pricePerMetre;
    });

  sortPicks(refined);

  // Closest-price fallback when budget excludes all otherwise-matching fabrics
  let budgetNoMatch = false;
  let closestBudgetPicks: ClosestBudgetPick[] = [];
  if (hasActiveBudget && budgetMeta && refined.length === 0) {
    const preBudgetRefined = coreMatchesIgnoringBudget
      .filter(({ fabric }) => matchesRefinements(fabric))
      .map(toPick);

    if (preBudgetRefined.length > 0) {
      budgetNoMatch = true;
      closestBudgetPicks = preBudgetRefined
        .map((pick) => {
          const dist = getBudgetDistance(pick.fabric.pricePerMetre, state.budget);
          const dir: 'below' | 'above' = dist.direction === 'below' ? 'below' : 'above';
          const boundaryPrice = dir === 'below' ? budgetMeta.min : budgetMeta.max;
          const boundaryText =
            typeof boundaryPrice === 'number'
              ? formatINR(boundaryPrice)
              : budgetMeta.label;
          return {
            pick,
            priceDelta: dist.distance,
            direction: dir,
            label: `${formatINR(dist.distance)}/m ${dir} ${boundaryText}`,
          };
        })
        .sort((a, b) => {
          if (a.priceDelta !== b.priceDelta) return a.priceDelta - b.priceDelta;
          return a.pick.fabric.pricePerMetre - b.pick.fabric.pricePerMetre;
        });
    }
  }

  // Build unlimited suitable Close Options (preserving item, safety/care needs, and light constraints)
  const exactIds = new Set(refined.map((r) => r.fabric.id));
  const closeOptions: FinderCloseOption[] = [];

  const hasRelaxablePreference =
    hasActiveBudget ||
    state.colours.length > 0 ||
    state.looks.length > 0 ||
    Boolean(harmonyPreview) ||
    hasActiveRefinements ||
    searchTokens.length > 0;

  if (hasRelaxablePreference) {
    const searchRequiresPet = searchTokens.some(
      (t) => t === 'pet' || t === 'pets' || t === 'pet-friendly'
    );
    const searchRequiresStain = searchTokens.some(
      (t) => t === 'stain' || t === 'stains' || t === 'stain-resistant'
    );
    const searchRequiresBlackout = searchTokens.some((t) => t === 'blackout');
    const searchRequiresDimout = searchTokens.some((t) => t === 'dimout');

    const nonSafetyTokens = searchTokens.filter(
      (t) =>
        t !== 'pet' &&
        t !== 'pets' &&
        t !== 'pet-friendly' &&
        t !== 'stain' &&
        t !== 'stains' &&
        t !== 'stain-resistant' &&
        t !== 'blackout' &&
        t !== 'dimout'
    );

    for (const f of fabrics) {
      if (exactIds.has(f.id)) continue;
      if (!isFabricAvailable(f)) continue;
      if (state.item && !isFabricEligibleForItem(f, state.item)) continue;
      if (
        !isCurtainFlow &&
        state.lightLevel &&
        state.lightLevel !== 'not-sure' &&
        f.opacity !== state.lightLevel
      ) {
        continue;
      }
      if (!isCurtainFlow && state.needs.length > 0) {
        const ok = state.needs.every((need) => matchesNeedStrict(f, need, state.item));
        if (!ok) continue;
      }
      if (searchRequiresPet && f.petFriendly !== true) continue;
      if (searchRequiresStain && f.stainResistant !== true) continue;
      if (
        searchRequiresBlackout &&
        f.opacity !== 'blackout' &&
        f.opacity !== 'dimout'
      ) {
        continue;
      }
      if (
        searchRequiresDimout &&
        f.opacity !== 'dimout' &&
        f.opacity !== 'blackout'
      ) {
        continue;
      }

      const diffs: string[] = [];
      let relaxedCount = 0;
      let priorityTier = 0;
      let priceDelta = 0;

      // 1. Price / Budget check
      if (hasActiveBudget && budgetMeta && !matchesBudget(f.pricePerMetre, state.budget)) {
        const dist = getBudgetDistance(f.pricePerMetre, state.budget);
        const dir = dist.direction === 'below' ? 'below' : 'above';
        priceDelta = dist.distance;
        diffs.push(`${formatINR(dist.distance)}/m ${dir} budget`);
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 1);
      }

      // 2. Colour check (guided colours, harmony colours, refine colours, or colour search tokens)
      let pickedVariant = f.variants[0];
      if (!pickedVariant) continue;
      let colourDiffers = false;

      if (state.colours.length > 0) {
        const v = f.variants.find((vr) =>
          state.colours.includes(getVariantFinderColour(vr))
        );
        if (v) pickedVariant = v;
        else colourDiffers = true;
      }

      if (harmonyPreview && harmonyPreview.buckets.length > 0) {
        const v = f.variants.find((vr) =>
          harmonyPreview.buckets.includes(getVariantFinderColour(vr))
        );
        if (v) pickedVariant = v;
        else colourDiffers = true;
      }

      if (state.refineColours.length > 0) {
        const v = f.variants.find((vr) =>
          state.refineColours.includes(getVariantFinderColour(vr))
        );
        if (v) pickedVariant = v;
        else colourDiffers = true;
      }

      const colourTokens = nonSafetyTokens.filter((t) => Boolean(COLOUR_SYNONYMS[t]));
      const attrTokens = nonSafetyTokens.filter((t) => !COLOUR_SYNONYMS[t]);

      if (colourTokens.length > 0) {
        let anyColMatched = false;
        for (const tok of colourTokens) {
          const res = fabricMatchesToken(f, tok, taxonomy);
          if (res.matched) {
            anyColMatched = true;
            if (res.variant) pickedVariant = res.variant;
          } else {
            colourDiffers = true;
          }
        }
        if (!anyColMatched) colourDiffers = true;
      }

      if (colourDiffers) {
        diffs.push(`Different colour (${pickedVariant.name})`);
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 2);
      }

      // 3. Look / Refinements / Search attribute check
      const fLooks = getFabricLooks(f);
      let matchedLooks: FinderLookId[] = [];
      let matchedAllLooks = true;
      if (state.looks.length > 0) {
        matchedLooks = state.looks.filter((lk) => fLooks.includes(lk));
        matchedAllLooks = matchedLooks.length === state.looks.length;
        if (matchedLooks.length === 0) {
          diffs.push('Different look');
          relaxedCount++;
          priorityTier = Math.max(priorityTier, 3);
        }
      }

      if (
        state.refineDesigns.length > 0 &&
        !state.refineDesigns.includes(getFabricPattern(f))
      ) {
        diffs.push('Different pattern');
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 3);
      }
      if (state.refineWeaves.length > 0 && !state.refineWeaves.includes(f.weave)) {
        diffs.push('Different weave');
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 3);
      }
      if (state.refineMaterials.length > 0 && !state.refineMaterials.includes(f.material)) {
        diffs.push(`In ${MATERIAL_LABELS[f.material] ?? f.material}`);
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 4);
      }
      if (state.refineLooks.length > 0 && !state.refineLooks.some((lk) => fLooks.includes(lk))) {
        diffs.push('Different look');
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 3);
      }
      if (
        state.refineOpacities.length > 0 &&
        !state.refineOpacities.includes(f.opacity)
      ) {
        diffs.push(`${OPACITY_LABELS[f.opacity]}`);
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 4);
      }
      if (
        state.refineRooms.length > 0 &&
        !state.refineRooms.some((r) => f.rooms.includes(r))
      ) {
        diffs.push('Other room fit');
        relaxedCount++;
        priorityTier = Math.max(priorityTier, 4);
      }

      if (attrTokens.length > 0) {
        const matchedAttrTokens = attrTokens.filter(
          (t) => fabricMatchesToken(f, t, taxonomy).matched
        );
        const missed = attrTokens.length - matchedAttrTokens.length;
        if (missed > 0) {
          const hasSafetyLock =
            searchRequiresPet ||
            searchRequiresStain ||
            searchRequiresBlackout ||
            searchRequiresDimout ||
            state.needs.length > 0;
          const hasColMatch =
            colourTokens.length > 0 &&
            colourTokens.some((t) => fabricMatchesToken(f, t, taxonomy).matched);
          if (matchedAttrTokens.length === 0 && !hasColMatch && !hasSafetyLock) {
            continue;
          }
          diffs.push(
            matchedAttrTokens.length > 0
              ? `Matches "${matchedAttrTokens[0]}"`
              : 'Closest match in catalogue'
          );
          relaxedCount += missed;
          priorityTier = Math.max(priorityTier, 3);
        }
      }

      if (diffs.length === 0) continue;

      const uniqueDiffs = Array.from(new Set(diffs)).slice(0, 2);
      closeOptions.push({
        pick: {
          fabric: f,
          matchedVariant: pickedVariant,
          matchedLooks,
          matchedAllLooks,
          reason: buildOneLineReason(
            f,
            pickedVariant,
            state,
            matchedLooks,
            taxonomy
          ),
        },
        differenceLabel: uniqueDiffs.join(' · '),
        relaxedCount,
        priorityTier,
        priceDelta,
      });
    }

    closeOptions.sort((a, b) => {
      if (a.relaxedCount !== b.relaxedCount) return a.relaxedCount - b.relaxedCount;
      if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
      if (a.priceDelta !== b.priceDelta) return a.priceDelta - b.priceDelta;
      const aFeat = a.pick.fabric.featuredRibbon ? 1 : 0;
      const bFeat = b.pick.fabric.featuredRibbon ? 1 : 0;
      if (bFeat !== aFeat) return bFeat - aFeat;
      return a.pick.fabric.pricePerMetre - b.pick.fabric.pricePerMetre;
    });
  }

  // Plain-language no-match explanation (zero silent substitution)
  let noMatchReason: string | null = null;
  if (refined.length === 0) {
    if (budgetNoMatch && budgetMeta) {
      const closest = closestBudgetPicks[0];
      noMatchReason = `Nothing fits your budget of ${budgetMeta.label} per metre for your chosen options. The closest saved price is ${formatINR(closest.pick.fabric.pricePerMetre)}/m (${closest.label}), shown clearly labelled below.`;
    } else if (missingTagNote) {
      noMatchReason = missingTagNote;
    } else if (searchTokens.length > 0) {
      const details = tokenBreakdown
        .map((t) => `${t.token} (${t.count})`)
        .join(', ');
      noMatchReason = `No saved fabric matched all words in "${state.searchText.trim()}" together. Individual matches: ${details}.`;
    } else if (hasActiveRefinements) {
      noMatchReason =
        'No fabrics match these extra filter refinements together. Clear a filter below to see your locked results again.';
    } else if (state.entryMode === 'room-colour' && harmonyPreview) {
      noMatchReason = `No curtains currently match the ${harmonyPreview.label} colour group for your selected wall${sofaSwatch ? ' and sofa' : ''} colours.`;
    } else {
      const lockedText = lockedConstraints.map((c) => `${c.label}: ${c.value}`).join(' · ');
      const curtainOnly = state.item === 'curtains' || state.entryMode === 'curtains';
      noMatchReason = lockedText
        ? `No saved fabric matches ${lockedText}${state.colours.length > 0 ? ' in the chosen colour' : ''}${budgetMeta ? ` within ${budgetMeta.label}/m` : ''}.${curtainOnly ? ' We kept your curtain and look choices locked.' : ' We kept your chosen item and needs locked.'}`
        : 'No saved fabrics matched your selections.';
    }
  }

  return {
    bestPicks: refined,
    moreMatches: [],
    totalBeforeRefinement: coreMatches.length,
    totalAfterRefinement: refined.length,
    lockedConstraints,
    harmonyPreview,
    wallSwatch,
    sofaSwatch,
    noMatchReason,
    missingTagNote,
    tokenBreakdown,
    filterCounts,
    hasActiveRefinements,
    hasActiveBudget,
    budgetNoMatch,
    closestBudgetPicks,
    closeOptions,
  };
}
