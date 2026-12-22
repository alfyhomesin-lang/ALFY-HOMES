import type {
  CurtainLookId,
  CurtainMaterialId,
  Fabric,
  FabricCategoryId,
  FabricVariant,
  FinderColourBucket,
  FinderUsageId,
  LightUpholsteryFrequencyId,
  OpacityLevel,
  PatternId,
  SheerLookId,
  SheerTypeId,
  TaxonomyConfig,
  TechniqueId,
} from '../types';
import { MEDIA_ASSETS } from '../types';

export const DEFAULT_TAXONOMY_CONFIG: TaxonomyConfig = {
  fabricTypes: [
    {
      id: 'linen',
      label: 'Linen',
      explanation:
        'A fabric with a natural, relaxed appearance and visible texture. It gives furniture an understated and elegant look.',
      photoUrl: MEDIA_ASSETS.spaceLiving,
      enabled: true,
    },
    {
      id: 'leather',
      label: 'Leather',
      explanation:
        'A material with a distinctive leather surface. It can be genuine leather or a manufactured alternative.',
      photoUrl: MEDIA_ASSETS.heroPhoto,
      enabled: true,
    },
    {
      id: 'boucle',
      label: 'Bouclé',
      explanation:
        'A fabric with tiny loops and knots on its surface, creating a soft and textured appearance.',
      photoUrl: MEDIA_ASSETS.spaceLiving,
      enabled: true,
    },
    {
      id: 'velvet',
      label: 'Velvet',
      explanation:
        'A soft fabric with a short, smooth surface. It gives furniture a rich and luxurious appearance.',
      photoUrl: MEDIA_ASSETS.spaceUpholstery,
      enabled: true,
    },
    {
      id: 'suede',
      label: 'Suede',
      explanation:
        'A material with a soft, brushed, matte surface. It has a smooth, velvety appearance without a shiny finish.',
      photoUrl: MEDIA_ASSETS.spaceBedroom,
      enabled: true,
    },
    {
      id: 'chenille',
      label: 'Chenille',
      explanation:
        'A soft fabric made using fuzzy yarns, giving it a cosy feel and slightly raised texture.',
      photoUrl: MEDIA_ASSETS.spaceUpholstery,
      enabled: true,
    },
    {
      id: 'jacquard',
      label: 'Jacquard',
      explanation:
        'A fabric in which patterns are woven into the material instead of simply being printed on the surface.',
      photoUrl: MEDIA_ASSETS.spaceDining,
      enabled: true,
    },
    {
      id: 'cotton',
      label: 'Cotton',
      explanation:
        'A natural fibre known for its comfortable feel and breathable character. Its appearance depends on the weave and finish.',
      photoUrl: MEDIA_ASSETS.coverPhoto,
      enabled: true,
    },
    {
      id: 'blend',
      label: 'Textured Blends',
      explanation:
        'Architectural multi-fibre weaves such as herringbone and basketweave designed for crisp tailoring and everyday durability.',
      photoUrl: MEDIA_ASSETS.spaceDining,
      enabled: true,
    },
    {
      id: 'polyester',
      label: 'Easy-Care Performance',
      explanation:
        'Resilient modern weaves crafted to resist stains, coastal humidity, and everyday wear with simple wipe or wash upkeep.',
      photoUrl: MEDIA_ASSETS.heroPhoto,
      enabled: true,
    },
  ],
  techniques: [
    // Linen techniques
    { id: 'plain', label: 'Plain', categories: ['linen', 'velvet', 'suede', 'boucle', 'chenille', 'cotton', 'sheer', 'blend', 'polyester'], asksPattern: false, description: 'Clean, solid colour without surface prints or woven patterns.' },
    { id: 'printed', label: 'Printed', categories: ['linen', 'velvet', 'cotton', 'sheer'], asksPattern: true, description: 'Designs and motifs printed onto the finished fabric surface.' },
    { id: 'embroidered', label: 'Embroidered', categories: ['linen', 'cotton', 'sheer'], asksPattern: true, description: 'Raised needlework and decorative threads stitched onto the cloth.' },
    { id: 'jacquard', label: 'Jacquard', categories: ['linen', 'velvet', 'chenille', 'jacquard', 'cotton', 'sheer'], asksPattern: true, description: 'Patterns woven directly into the structure of the fabric.' },
    { id: 'textured', label: 'Textured / Woven', categories: ['linen', 'velvet', 'cotton', 'sheer', 'blend', 'polyester'], asksPattern: false, description: 'Subtle tactile surface weave, rib, or organic slub character.' },
    { id: 'multi-tone', label: 'Textured / Multi-tone', categories: ['boucle'], asksPattern: false, description: 'Blended light and dark twisted yarns creating sculptural depth.' },
    { id: 'embossed', label: 'Textured / Embossed', categories: ['suede'], asksPattern: false, description: 'Brushed suede pressed with a subtle pebble or surface grain.' },
    { id: 'patterned', label: 'Patterned', categories: ['velvet', 'chenille', 'sheer'], asksPattern: true, description: 'Coordinated woven or surface motifs ready for accent and statement pieces.' },
    { id: 'genuine', label: 'Genuine Leather', categories: ['leather'], asksPattern: false, description: 'Real animal hide with natural grain that breathes and develops patina over time.' },
    { id: 'pu-synthetic', label: 'PU / Synthetic Leather', categories: ['leather'], asksPattern: false, description: 'Polyurethane-coated textile backing — softer and more breathable than PVC or traditional rexine.' },
    { id: 'textured-leather', label: 'Textured Leather', categories: ['leather'], asksPattern: false, description: 'Pronounced tumbled pebble grain that conceals everyday scuffs.' },
  ],
  patterns: [
    { id: 'floral', label: 'Floral', techniques: ['printed', 'embroidered', 'jacquard', 'patterned'], description: 'Blooming petal and garden motifs scaled for curtains, cushions, or statement seating.' },
    { id: 'stripes', label: 'Stripes', techniques: ['jacquard', 'patterned', 'textured', 'multi-tone'], description: 'Vertical or woven pinstripes that add quiet height and architectural structure.' },
    { id: 'checks', label: 'Checks', techniques: ['printed', 'textured', 'jacquard'], description: 'Grid, gingham, or tartan geometry offering an approachable tailored charm.' },
    { id: 'geometric', label: 'Geometric', techniques: ['jacquard', 'embroidered', 'printed', 'patterned'], description: 'Crisp trellis, architectural fretwork, and repeating optical shapes.' },
    { id: 'abstract', label: 'Abstract', techniques: ['jacquard', 'printed', 'patterned'], description: 'Painterly brushed tones and organic asymmetric textures without rigid symmetry.' },
    { id: 'ikat', label: 'Ikat', techniques: ['jacquard', 'printed', 'patterned'], description: 'Traditional resist-dyed aesthetic with softly feathered edges woven into the cloth.' },
    { id: 'bukhara', label: 'Bukhara', techniques: ['jacquard', 'patterned'], description: 'Central Asian heritage medallions and warm heirloom tapestry geometry.' },
    { id: 'indian-traditional', label: 'Indian Traditional', techniques: ['embroidered', 'jacquard', 'printed'], description: 'Handcrafted motifs drawn from kantha, lotus borders, and regional Indian textile craft.' },
    { id: 'paisley', label: 'Paisley', techniques: ['embroidered', 'printed', 'jacquard'], description: 'Curved ambi / teardrop motifs rooted in kashida needlework and block traditions.' },
    { id: 'damask', label: 'Damask', techniques: ['jacquard', 'patterned'], description: 'Reversible matte-and-sheen heritage floral medallion woven directly on jacquard looms.' },
    { id: 'botanical', label: 'Botanical', techniques: ['printed', 'embroidered', 'jacquard'], description: 'Foliage, fronds, and organic leaf trails for breezy indoor-outdoor balance.' },
    { id: 'ethnic', label: 'Ethnic', techniques: ['embroidered', 'printed', 'jacquard'], description: 'Artisanal folk geometry and heritage border layouts with tactile character.' },
    { id: 'block-print', label: 'Block Print', techniques: ['printed'], description: 'Hand-carved wooden stamp look with crisp repeat rhythms and earthy dye character.' },
    { id: 'contemporary', label: 'Contemporary', techniques: ['jacquard', 'printed', 'patterned'], description: 'Clean modern repeat layouts tailored to minimalist rooms.' },
    { id: 'plain', label: 'Plain / Minimal', techniques: ['plain', 'textured', 'multi-tone', 'embossed', 'genuine', 'pu-synthetic', 'textured-leather'], description: 'Undecorated surface focusing purely on yarn texture, drape, or natural grain.' },
  ],
  colours: [
    { id: 'white-ivory', label: 'White / Ivory', swatch: '#F4F1EA' },
    { id: 'beige-cream', label: 'Beige / Cream', swatch: '#D6C7B2' },
    { id: 'brown', label: 'Brown', swatch: '#6E4A35' },
    { id: 'grey', label: 'Grey', swatch: '#7D7F7E' },
    { id: 'black', label: 'Black', swatch: '#1F1F1E' },
    { id: 'blue', label: 'Blue', swatch: '#35506A' },
    { id: 'green', label: 'Green', swatch: '#4B5D46' },
    { id: 'yellow-gold', label: 'Yellow / Gold', swatch: '#C29B4D' },
    { id: 'pink', label: 'Pink', swatch: '#C8928F' },
    { id: 'red', label: 'Red', swatch: '#8A3333' },
    { id: 'orange', label: 'Orange', swatch: '#C66D3B' },
    { id: 'multicolour', label: 'Multicolour', swatch: 'linear-gradient(135deg, #35506A 0%, #C29B4D 50%, #9E5448 100%)' },
    { id: 'other', label: 'Other colours', swatch: '#8E7D96' },
  ],
};

export const LEATHER_DIFFERENCE_EXPLANATION =
  'Genuine Leather is natural animal hide that breathes and ages with patina. PU (Polyurethane) Leather is a softer manufactured alternative with woven cloth backing, whereas PVC and rexine use heavier vinyl coatings. We verify every leather material directly from its recorded composition.';

export type BudgetBracketId =
  | 'under-500'
  | '500-800'
  | '800-1200'
  | '1200-2000'
  | 'above-2000'
  | 'flexible'
  | 'not-sure';

export const BUDGET_BRACKETS: {
  id: BudgetBracketId;
  label: string;
  detail: string;
  min?: number;
  max?: number;
}[] = [
  { id: 'under-500', label: 'Below ₹500', detail: 'Accessible cotton prints & crisp everyday voiles', max: 500 },
  { id: '500-800', label: '₹500 – ₹800', detail: 'Washed cottons, textured voiles & daily sheers', min: 500, max: 800 },
  { id: '800-1200', label: '₹800 – ₹1,200', detail: 'Thermal blackouts, durable twills, PU leather & tailored drapes', min: 800, max: 1200 },
  { id: '1200-2000', label: '₹1,200 – ₹2,000', detail: 'Belgian flax linens, chenilles, suedes & jacquards', min: 1200, max: 2000 },
  { id: 'above-2000', label: 'Above ₹2,000', detail: 'Heavyweight flax, damask velvets, bouclé & genuine leather', min: 2000 },
  { id: 'flexible', label: 'Flexible', detail: 'Open to the best match across any price tier' },
  { id: 'not-sure', label: 'Not sure', detail: 'Show me trusted options across price points' },
];

export type CurtainLightId =
  | 'plenty-daylight'
  | 'filter-daylight'
  | 'reduce-light'
  | 'block-most';

export type SheerLightId =
  | 'max-daylight'
  | 'soft-filtered'
  | 'more-privacy';

export interface FinderQuery {
  usage: FinderUsageId;
  // Upholstery / Light Upholstery selections
  usageFrequency?: LightUpholsteryFrequencyId;
  fabricCategory?: FabricCategoryId | 'no-preference';
  technique?: TechniqueId | 'no-preference';
  // Curtains selections
  curtainLook?: CurtainLookId | 'no-preference';
  curtainMaterial?: CurtainMaterialId;
  curtainLight?: CurtainLightId | 'no-preference';
  // Sheers selections
  sheerLook?: SheerLookId | 'no-preference';
  sheerType?: SheerTypeId;
  sheerLight?: SheerLightId | 'no-preference';
  // Shared pattern / colour / budget
  patterns: PatternId[]; // empty or ['no-preference'] = open
  colours: (FinderColourBucket | string)[]; // empty = open
  budget?: BudgetBracketId;
}

export const LIGHT_UPHOLSTERY_FREQUENCIES: {
  id: LightUpholsteryFrequencyId;
  label: string;
  detail: string;
  whatIsThis: string;
}[] = [
  {
    id: 'occasionally',
    label: 'Occasionally',
    detail: 'Accent chairs, dressing stools, and guest bedroom seating used a few times a week.',
    whatIsThis: 'Prioritises expressive textures and refined weaves suited to low-to-medium seated wear.',
  },
  {
    id: 'regularly',
    label: 'Regularly',
    detail: 'Everyday armchairs, padded headboards, or dining chairs with frequent contact.',
    whatIsThis: 'Filters strictly to harder-wearing upholstery cloths with verified rub durability — excluding delicate decorative-only weaves.',
  },
  {
    id: 'mostly-decorative',
    label: 'Mostly decorative',
    detail: 'Scatter cushions, bolster pillows, canopy pelmets, or framed panels.',
    whatIsThis: 'Opens delicate embroideries, luminous jacquards, and silk-like decorative finishes where abrasion resistance is secondary.',
  },
  {
    id: 'not-sure',
    label: 'Not sure yet',
    detail: 'Show suitable accent and multi-purpose fabrics with clear wear guidance.',
    whatIsThis: 'Displays both regular and light-decorative options side by side with suitability notes.',
  },
];

// ------------------------------------------------------------
// Verified product normalization & attribute derivation
// ------------------------------------------------------------

export const WEAVE_CONSTRUCTION_LABELS: Record<Fabric['weave'], string> = {
  'linen-slub': 'Plain Slub Weave',
  velvet: 'Cut-Pile Weave',
  'sheer-voile': 'Open Sheer Voile',
  herringbone: 'Herringbone Twill',
  boucle: 'Looped Bouclé Weave',
  twill: 'Diagonal Twill',
  jacquard: 'Jacquard Loom Weave',
  stripe: 'Woven Stripe',
  check: 'Woven Check',
  botanical: 'Woven Motif Loom',
  chenille: 'Plush Chenille Yarn',
  satin: 'Sateen / Satin Weave',
  canvas: 'Matte Plain Weave',
  ikat: 'Woven Ikat Loom',
  basketweave: 'Basketweave',
};

export function getFabricCategory(f: Fabric): FabricCategoryId {
  return f.fabricCategory ?? f.material;
}

export function getFabricMaterialLabel(f: Fabric, taxonomy: TaxonomyConfig): string {
  const cat = getFabricCategory(f);
  if (cat === 'jacquard') {
    const comp = f.composition.toLowerCase();
    if (comp.includes('linen')) return 'Linen Blend';
    if (comp.includes('cotton') && comp.includes('viscose')) return 'Cotton-Viscose Blend';
    if (comp.includes('cotton')) return 'Cotton-Rich Blend';
    return 'Woven Jacquard Blend';
  }
  return taxonomy.fabricTypes.find((t) => t.id === cat)?.label ?? cat;
}

export function getFabricConstructionLabel(f: Fabric): string {
  return WEAVE_CONSTRUCTION_LABELS[f.weave] ?? f.weave;
}

export function getFabricTechnique(f: Fabric): TechniqueId {
  if (f.technique) return f.technique;
  if (f.weave === 'jacquard' || f.weave === 'ikat') return 'jacquard';
  if (f.weave === 'boucle') return 'plain';
  if (f.weave === 'herringbone' || f.weave === 'basketweave') return 'textured';
  return 'plain';
}

export function getFabricPattern(f: Fabric): PatternId {
  if (f.pattern) return f.pattern;
  if (f.weave === 'stripe') return 'stripes';
  if (f.weave === 'check') return 'checks';
  if (f.weave === 'botanical') return 'botanical';
  if (f.weave === 'ikat') return 'ikat';
  if (f.weave === 'jacquard') return 'geometric';
  return 'plain';
}

export function getPatternDescription(
  patternId: PatternId,
  taxonomy: TaxonomyConfig
): string {
  const fromTaxonomy = taxonomy.patterns.find((p) => p.id === patternId)?.description;
  if (fromTaxonomy) return fromTaxonomy;
  return (
    DEFAULT_TAXONOMY_CONFIG.patterns.find((p) => p.id === patternId)?.description ??
    'Visual pattern woven, stitched, or printed onto the cloth.'
  );
}

export function getTechniqueDescription(
  techId: TechniqueId,
  taxonomy: TaxonomyConfig
): string {
  const fromTaxonomy = taxonomy.techniques.find((t) => t.id === techId)?.description;
  if (fromTaxonomy) return fromTaxonomy;
  return (
    DEFAULT_TAXONOMY_CONFIG.techniques.find((t) => t.id === techId)?.description ??
    ''
  );
}

export function getFabricApplications(f: Fabric): FinderUsageId[] {
  if (f.applications && f.applications.length > 0) return f.applications;
  const apps: FinderUsageId[] = [];
  if (f.opacity === 'sheer') apps.push('sheers');
  if (f.use === 'curtains' || f.use === 'both') apps.push('curtains');
  if (f.use === 'upholstery' || f.use === 'both') {
    apps.push('upholstery', 'light-upholstery');
  }
  return apps;
}

export function isFabricAvailable(f: Fabric): boolean {
  if (f.available === false) return false;
  if (f.stockStatus === 'unavailable') return false;
  const totalStock = f.variants.reduce((sum, v) => sum + v.stockMetres, 0);
  if (totalStock <= 0 && f.stockStatus !== 'made-to-order') return false;
  return true;
}

/**
 * Checks Leather composition strictly without conflating PU, PVC, and Rexine.
 */
export function getVerifiedLeatherTechnique(f: Fabric): TechniqueId {
  const comp = f.composition.toLowerCase();
  const explicit = f.technique;
  if (explicit === 'textured-leather' || comp.includes('pebble')) return 'textured-leather';
  if (comp.includes('genuine') || comp.includes('full-grain') || comp.includes('bovine')) {
    return explicit === 'textured-leather' ? 'textured-leather' : 'genuine';
  }
  if (comp.includes('polyurethane') || /\bpu\b/.test(comp)) {
    return 'pu-synthetic';
  }
  return explicit ?? 'pu-synthetic';
}

export function getVariantFinderColour(v: FabricVariant): FinderColourBucket {
  if (v.finderColour) return v.finderColour;
  const name = v.name.toLowerCase();
  if (name.includes('multi')) return 'multicolour';
  if (
    name.includes('black') ||
    name.includes('obsidian') ||
    name.includes('onyx') ||
    name.includes('carbon')
  ) {
    return 'black';
  }
  if (
    name.includes('espresso') ||
    name.includes('walnut') ||
    name.includes('umber') ||
    name.includes('cognac') ||
    name.includes('teak') ||
    name.includes('cocoa') ||
    name.includes('saddle') ||
    name.includes('brown') ||
    name.includes('chestnut') ||
    name.includes('bronze') ||
    name.includes('bark')
  ) {
    return 'brown';
  }
  if (
    name.includes('oxblood') ||
    name.includes('ruby') ||
    name.includes('garnet') ||
    name.includes('crimson') ||
    name.includes('madder') ||
    name.includes('maroon') ||
    name.includes('red')
  ) {
    return 'red';
  }
  if (
    name.includes('terracotta') ||
    name.includes('saffron') ||
    name.includes('marigold') ||
    name.includes('orange') ||
    name.includes('brick') ||
    name.includes('rust')
  ) {
    return 'orange';
  }
  if (
    name.includes('blush') ||
    name.includes('rose') ||
    name.includes('pink') ||
    name.includes('lotus') ||
    name.includes('mulberry') ||
    name.includes('mauve') ||
    name.includes('fig') ||
    name.includes('plum')
  ) {
    return 'pink';
  }
  if (
    name.includes('oat') ||
    name.includes('sand') ||
    name.includes('beige') ||
    name.includes('cream') ||
    name.includes('parchment') ||
    name.includes('dune') ||
    name.includes('taupe') ||
    name.includes('sesame') ||
    name.includes('biscuit') ||
    name.includes('putty') ||
    name.includes('khaki') ||
    name.includes('greige') ||
    name.includes('mushroom') ||
    name.includes('travertine') ||
    name.includes('camel') ||
    name.includes('wheat') ||
    name.includes('shell') ||
    name.includes('flax') ||
    name.includes('driftwood')
  ) {
    return 'beige-cream';
  }

  switch (v.colourFamily) {
    case 'ivory':
      return 'white-ivory';
    case 'neutral':
      return 'beige-cream';
    case 'grey':
      return 'grey';
    case 'blue':
      return 'blue';
    case 'green':
      return 'green';
    case 'gold':
      return 'yellow-gold';
    case 'earth':
      return 'brown';
    case 'rose':
      return 'pink';
    default:
      return 'other';
  }
}

export function isFabricEligibleForUsage(
  f: Fabric,
  usage: FinderUsageId,
  allowLightDecorativeInHeavy = false,
  usageFrequency?: LightUpholsteryFrequencyId
): boolean {
  if (!isFabricAvailable(f)) return false;
  const apps = getFabricApplications(f);

  if (usage === 'sheers') {
    return f.opacity === 'sheer' || apps.includes('sheers');
  }
  if (usage === 'curtains') {
    return apps.includes('curtains') || f.use === 'curtains' || f.use === 'both';
  }
  if (usage === 'upholstery') {
    const canUpholster = apps.includes('upholstery') || f.use === 'upholstery' || f.use === 'both';
    if (!canUpholster) return false;
    if (!allowLightDecorativeInHeavy && f.usageIntensity === 'light-decorative') {
      return false;
    }
    return true;
  }
  // light-upholstery
  const canLightUpholster =
    apps.includes('light-upholstery') ||
    apps.includes('upholstery') ||
    f.use === 'upholstery' ||
    f.use === 'both';
  if (!canLightUpholster) return false;
  if (usageFrequency === 'regularly' && f.usageIntensity === 'light-decorative') {
    return false;
  }
  return true;
}

// ------------------------------------------------------------
// Dynamic Catalogue-Driven Option Builders (Zero unsupported options)
// ------------------------------------------------------------

export function getSupportedCategoriesForUsage(
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig,
  usage: FinderUsageId,
  usageFrequency?: LightUpholsteryFrequencyId
) {
  const pool = fabrics.filter((f) =>
    isFabricEligibleForUsage(f, usage, false, usageFrequency)
  );
  return taxonomy.fabricTypes
    .filter((ft) => ft.enabled)
    .map((ft) => {
      const matching = pool.filter((f) => getFabricCategory(f) === ft.id);
      return {
        ...ft,
        count: matching.length,
        sampleFabric: matching[0],
      };
    })
    .filter((ft) => ft.count > 0);
}

/**
 * Custom wording required per Part 3 A–H
 */
export function getCategoryFollowUpCopy(category: FabricCategoryId): {
  title: string;
  subtitle: string;
  skipsTechniqueToPattern?: boolean;
} {
  switch (category) {
    case 'linen':
      return {
        title: 'What kind of linen fabric are you looking for?',
        subtitle: 'Select the finish or surface craft that suits your furniture.',
      };
    case 'velvet':
      return {
        title: 'What kind of velvet do you prefer?',
        subtitle: 'Choose between smooth solid velvet, woven jacquard velvet, printed motifs, or textured pile.',
      };
    case 'suede':
      return {
        title: 'What kind of suede look do you prefer?',
        subtitle: 'A quick choice between smooth matte suede and textured embossed suede.',
      };
    case 'boucle':
      return {
        title: 'What kind of bouclé do you prefer?',
        subtitle: 'Choose solid tonal bouclé or multi-tone sculptural loops.',
      };
    case 'leather':
      return {
        title: 'Which type of leather are you looking for?',
        subtitle: 'Genuine animal hides and breathable PU alternatives are verified directly by composition.',
      };
    case 'chenille':
      return {
        title: 'What kind of chenille are you looking for?',
        subtitle: 'Pick solid cosy chenille, woven jacquard chenille, or patterned weaves.',
      };
    case 'jacquard':
      return {
        title: 'What kind of jacquard design do you prefer?',
        subtitle: 'Every pattern shown below is woven directly into fabrics currently available.',
        skipsTechniqueToPattern: true,
      };
    case 'cotton':
      return {
        title: 'What kind of cotton fabric are you looking for?',
        subtitle: 'Choose from breathable plain weaves, artisan prints, embroidery, or jacquard cottons.',
      };
    default:
      return {
        title: 'Which finish or weave style do you prefer?',
        subtitle: 'Only options backed by our live collection are displayed.',
      };
  }
}

export function getTechniqueLabelForCategory(
  techId: TechniqueId,
  category: FabricCategoryId,
  taxonomy: TaxonomyConfig
): string {
  const catLabel =
    taxonomy.fabricTypes.find((t) => t.id === category)?.label ?? category;

  if (category === 'linen') {
    const map: Record<string, string> = {
      plain: 'Plain Linen',
      printed: 'Printed Linen',
      embroidered: 'Embroidered Linen',
      jacquard: 'Jacquard Linen',
      textured: 'Textured / Woven Linen',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'velvet') {
    const map: Record<string, string> = {
      plain: 'Plain Velvet',
      jacquard: 'Jacquard Velvet',
      printed: 'Printed / Patterned Velvet',
      patterned: 'Printed / Patterned Velvet',
      textured: 'Textured Velvet',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'suede') {
    const map: Record<string, string> = {
      plain: 'Plain Suede',
      embossed: 'Textured / Embossed Suede',
      textured: 'Textured / Embossed Suede',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'boucle') {
    const map: Record<string, string> = {
      plain: 'Plain Bouclé',
      'multi-tone': 'Textured / Multi-tone Bouclé',
      textured: 'Textured / Multi-tone Bouclé',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'leather') {
    const map: Record<string, string> = {
      genuine: 'Genuine Leather',
      'pu-synthetic': 'PU / Synthetic Leather',
      'textured-leather': 'Textured Leather',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'chenille') {
    const map: Record<string, string> = {
      plain: 'Plain Chenille',
      jacquard: 'Jacquard Chenille',
      printed: 'Printed / Patterned Chenille',
      patterned: 'Printed / Patterned Chenille',
    };
    if (map[techId]) return map[techId];
  }
  if (category === 'cotton') {
    const map: Record<string, string> = {
      plain: 'Plain Cotton',
      printed: 'Printed Cotton',
      embroidered: 'Embroidered Cotton',
      jacquard: 'Jacquard Cotton',
    };
    if (map[techId]) return map[techId];
  }

  const found = taxonomy.techniques.find((t) => t.id === techId);
  return found ? `${found.label} ${catLabel}` : `${techId} ${catLabel}`;
}

export function getSupportedTechniquesForCategory(
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig,
  usage: FinderUsageId,
  category: FabricCategoryId,
  usageFrequency?: LightUpholsteryFrequencyId
) {
  const pool = fabrics.filter(
    (f) =>
      isFabricEligibleForUsage(f, usage, false, usageFrequency) &&
      getFabricCategory(f) === category
  );

  // Order according to taxonomy.techniques while checking exact live product support
  const results: {
    id: TechniqueId;
    label: string;
    description: string;
    asksPattern: boolean;
    count: number;
    sampleFabric: Fabric;
  }[] = [];

  for (const tech of taxonomy.techniques) {
    if (!tech.categories.includes(category)) continue;
    const matching = pool.filter((f) => {
      const fTech =
        category === 'leather'
          ? getVerifiedLeatherTechnique(f)
          : getFabricTechnique(f);
      // Allow printed-or-patterned synonym in Velvet and Chenille
      if (
        (category === 'velvet' && tech.id === 'printed') ||
        (category === 'chenille' && tech.id === 'patterned')
      ) {
        return fTech === 'printed' || fTech === 'patterned';
      }
      if (category === 'suede' && tech.id === 'embossed') {
        return fTech === 'embossed' || fTech === 'textured';
      }
      if (category === 'boucle' && tech.id === 'multi-tone') {
        return fTech === 'multi-tone' || fTech === 'textured';
      }
      return fTech === tech.id;
    });

    if (matching.length > 0) {
      results.push({
        id: tech.id,
        label: getTechniqueLabelForCategory(tech.id, category, taxonomy),
        description: getTechniqueDescription(tech.id, taxonomy),
        asksPattern: tech.asksPattern,
        count: matching.length,
        sampleFabric: matching[0],
      });
    }
  }

  return results;
}

// Determine whether a Curtain Look matches a Fabric
export function matchesCurtainLook(f: Fabric, look: CurtainLookId): boolean {
  const tech = getFabricTechnique(f);
  const pat = getFabricPattern(f);
  switch (look) {
    case 'plain-elegant':
      return tech === 'plain' && pat === 'plain';
    case 'textured':
      return (
        tech === 'textured' ||
        f.weave === 'herringbone' ||
        f.weave === 'linen-slub' ||
        f.weave === 'basketweave'
      );
    case 'rich-textured':
      return (
        tech === 'textured' ||
        tech === 'multi-tone' ||
        tech === 'jacquard' ||
        f.material === 'velvet' ||
        f.weave === 'herringbone' ||
        f.weave === 'linen-slub' ||
        f.weave === 'boucle'
      );
    case 'printed':
      return tech === 'printed';
    case 'embroidered':
      return tech === 'embroidered';
    case 'traditional':
      return (
        pat === 'indian-traditional' ||
        pat === 'damask' ||
        pat === 'ikat' ||
        pat === 'paisley' ||
        pat === 'bukhara' ||
        pat === 'ethnic' ||
        pat === 'block-print'
      );
    case 'modern':
      return (
        pat === 'geometric' ||
        pat === 'abstract' ||
        pat === 'stripes' ||
        (tech === 'textured' && pat === 'plain')
      );
    case 'not-sure':
      return true;
    default:
      return true;
  }
}

export function matchesCurtainMaterial(f: Fabric, mat: CurtainMaterialId): boolean {
  if (!mat || mat === 'no-preference') return true;
  const cat = getFabricCategory(f);
  if (cat === mat || f.material === mat) return true;
  const comp = f.composition.toLowerCase();
  if (mat === 'linen') return comp.includes('linen') || comp.includes('flax');
  if (mat === 'cotton') return comp.includes('cotton');
  if (mat === 'polyester') return comp.includes('polyester') || comp.includes('trevira');
  return false;
}

export function matchesCurtainLight(f: Fabric, light: CurtainLightId): boolean {
  switch (light) {
    case 'plenty-daylight':
      return f.opacity === 'sheer' || (f.opacity === 'light-filtering' && f.gsm <= 220);
    case 'filter-daylight':
      return f.opacity === 'light-filtering' && f.gsm > 220;
    case 'reduce-light':
      return f.opacity === 'dimout';
    case 'block-most':
      return f.opacity === 'blackout';
    default:
      return true;
  }
}

export function getSupportedCurtainLooks(fabrics: Fabric[]) {
  const pool = fabrics.filter((f) => isFabricEligibleForUsage(f, 'curtains'));
  const defs: { id: CurtainLookId; label: string; detail: string }[] = [
    { id: 'plain-elegant', label: 'Plain and Elegant', detail: 'Calm solid drapes in raw flax, washed cotton, or smooth matte weaves.' },
    { id: 'textured', label: 'Textured', detail: 'Organic linen slubs, architectural basketweaves, and tactile herringbones.' },
    { id: 'rich-textured', label: 'Rich and Decorative', detail: 'Plush cut-pile velvets, luminous jacquards, and sculptural statement drapes.' },
    { id: 'printed', label: 'Printed', detail: 'Botanical florals and artisanal hand-block inspired prints.' },
    { id: 'embroidered', label: 'Embroidered', detail: 'Detailed crewel and threadwork stitched on natural curtain cloths.' },
    { id: 'traditional', label: 'Traditional', detail: 'Heritage ikat, paisley, damask, and classic Indian motifs.' },
    { id: 'modern', label: 'Modern', detail: 'Crisp architectural geometrics, pinstripes, and clean dimouts.' },
  ];

  return defs
    .map((d) => {
      const matching = pool.filter((f) => matchesCurtainLook(f, d.id));
      return { ...d, count: matching.length, sampleFabric: matching[0] };
    })
    .filter((d) => d.count > 0);
}

export function getSupportedCurtainMaterials(
  fabrics: Fabric[],
  look?: CurtainLookId | 'no-preference'
) {
  const pool = fabrics.filter(
    (f) =>
      isFabricEligibleForUsage(f, 'curtains') &&
      (!look || look === 'no-preference' || look === 'not-sure' || matchesCurtainLook(f, look))
  );

  const defs: {
    id: CurtainMaterialId;
    label: string;
    whatIsThis: string;
  }[] = [
    {
      id: 'linen',
      label: 'Linen & Flax Blends',
      whatIsThis:
        'Relaxed natural drape with subtle slub grain. Lets breezes pass cleanly while lending effortless coastal warmth.',
    },
    {
      id: 'cotton',
      label: 'Cotton',
      whatIsThis:
        'Crisp, breathable matte weave that showcases printed motifs and fine embroidery cleanly.',
    },
    {
      id: 'polyester',
      label: 'Easy-Care & Dimout Weaves',
      whatIsThis:
        'Humidity-stable yarns built for floor-to-ceiling tracks, triple-weave blackouts, and low-shrinkage washing.',
    },
    {
      id: 'blend',
      label: 'Textured Architectural Blends',
      whatIsThis:
        'Combined cotton, linen, and synthetic fibres engineered for fuller pleats and long vertical drops.',
    },
    {
      id: 'velvet',
      label: 'Velvet',
      whatIsThis:
        'Plush, sound-absorbing drape pile that blocks glare dramatically and feels opulent in bedrooms or lounges.',
    },
    {
      id: 'jacquard',
      label: 'Woven Jacquard',
      whatIsThis:
        'Designs woven directly into the cloth so subtle light-and-shadow motifs flow smoothly across folds.',
    },
  ];

  return defs
    .map((d) => {
      const matching = pool.filter((f) => matchesCurtainMaterial(f, d.id));
      return {
        ...d,
        count: matching.length,
        sampleFabric: matching[0],
      };
    })
    .filter((d) => d.count > 0);
}

export function getSupportedCurtainLights(
  fabrics: Fabric[],
  look?: CurtainLookId | 'no-preference',
  material?: CurtainMaterialId
) {
  const pool = fabrics.filter(
    (f) =>
      isFabricEligibleForUsage(f, 'curtains') &&
      (!look || look === 'no-preference' || look === 'not-sure' || matchesCurtainLook(f, look)) &&
      (!material || material === 'no-preference' || matchesCurtainMaterial(f, material))
  );

  const defs: {
    id: CurtainLightId;
    label: string;
    detail: string;
    note: string;
    whatIsThis: string;
  }[] = [
    {
      id: 'plenty-daylight',
      label: 'Let in plenty of daylight',
      detail: 'Airy translucent voiles and lighter breathable cotton drapes (up to 220 gsm).',
      note: 'Translucent & lightweight weaves',
      whatIsThis:
        'Allows natural brightness across the whole room while softening sharp window edges.',
    },
    {
      id: 'filter-daylight',
      label: 'Softly filter the light',
      detail: 'Medium-weight linens and prints (above 220 gsm) that cut coastal glare cleanly.',
      note: 'Verified medium-weight light-filtering',
      whatIsThis:
        'Softens harsh afternoon sun without plunging the room into shadow during the day.',
    },
    {
      id: 'reduce-light',
      label: 'Reduce incoming light',
      detail: 'Dense dimout cloths for television glare control and evening privacy.',
      note: 'Verified dimout density',
      whatIsThis:
        'Dimout weaves use tighter dark-core or high-density yarns to reduce 75–90% of glare while keeping natural drape.',
    },
    {
      id: 'block-most',
      label: 'Block most light',
      detail: 'Bedroom blackout weaves and heavy velvets for restful sleep.',
      note: 'Verified blackout construction',
      whatIsThis:
        'Triple-weave or dense coated pile engineered to block up to 98% of exterior sunlight and streetlights.',
    },
  ];

  return defs
    .map((d) => {
      const matching = pool.filter((f) => matchesCurtainLight(f, d.id));
      return { ...d, count: matching.length };
    })
    .filter((d) => d.count > 0);
}

export function matchesSheerLook(f: Fabric, look: SheerLookId): boolean {
  const tech = getFabricTechnique(f);
  const pat = getFabricPattern(f);
  switch (look) {
    case 'plain-minimal':
      return tech === 'plain' && pat === 'plain';
    case 'soft-textured':
      return (tech === 'textured' || f.weave === 'linen-slub' || f.weave === 'basketweave') && pat === 'plain';
    case 'embroidered':
      return tech === 'embroidered';
    case 'patterned':
      return tech === 'jacquard' || tech === 'printed' || tech === 'patterned' || pat !== 'plain';
    case 'elegant-decorative':
      return tech === 'embroidered' || tech === 'jacquard' || f.pricePerMetre >= 1000;
    case 'not-sure':
      return true;
    default:
      return true;
  }
}

export function matchesSheerType(f: Fabric, sheerType: SheerTypeId): boolean {
  if (!sheerType || sheerType === 'no-preference') return true;
  const comp = f.composition.toLowerCase();
  switch (sheerType) {
    case 'voile':
      return f.weave === 'sheer-voile' || f.name.toLowerCase().includes('voile') || comp.includes('cotton');
    case 'linen-look':
      return comp.includes('linen') || f.weave === 'linen-slub';
    case 'polyester-sheer':
      return comp.includes('polyester') || comp.includes('trevira');
    case 'organza':
      return comp.includes('organza') || f.name.toLowerCase().includes('organza');
    default:
      return true;
  }
}

export function matchesSheerLight(f: Fabric, light: SheerLightId): boolean {
  if (light === 'max-daylight') return f.gsm <= 105;
  if (light === 'soft-filtered') return f.gsm >= 70 && f.gsm <= 140;
  if (light === 'more-privacy') return Boolean(f.sheerPrivacyVerified);
  return true;
}

export function getSupportedSheerLooks(fabrics: Fabric[]) {
  const pool = fabrics.filter((f) => isFabricEligibleForUsage(f, 'sheers'));
  const defs: { id: SheerLookId; label: string; detail: string }[] = [
    { id: 'plain-minimal', label: 'Plain and Minimal', detail: 'Clean whisper-smooth voiles for understated light diffusion.' },
    { id: 'soft-textured', label: 'Soft Textured', detail: 'Organic linen slubs and crisp architectural gauze.' },
    { id: 'embroidered', label: 'Embroidered', detail: 'Delicate botanical & trellis threadwork on translucent voile.' },
    { id: 'patterned', label: 'Patterned', detail: 'Fil-coupé woven shadow motifs and delicate sheer jacquards.' },
    { id: 'elegant-decorative', label: 'Elegant and Decorative', detail: 'Statement wide-width embroidered & jacquard luxury sheers.' },
  ];

  return defs
    .map((d) => {
      const matching = pool.filter((f) => matchesSheerLook(f, d.id));
      return { ...d, count: matching.length, sampleFabric: matching[0] };
    })
    .filter((d) => d.count > 0);
}

export function getSupportedSheerTypes(
  fabrics: Fabric[],
  look?: SheerLookId | 'no-preference'
) {
  const pool = fabrics.filter(
    (f) =>
      isFabricEligibleForUsage(f, 'sheers') &&
      (!look || look === 'no-preference' || look === 'not-sure' || matchesSheerLook(f, look))
  );

  const defs: {
    id: SheerTypeId;
    label: string;
    detail: string;
    whatIsThis: string;
  }[] = [
    {
      id: 'voile',
      label: 'Voile',
      detail: 'Crisp, open plain-weave cloth that catches daylight and coastal breeze effortlessly.',
      whatIsThis:
        'A fine, lightly twisted open weave (typically cotton or cotton-spun yarns) giving clean translucency and soft movement.',
    },
    {
      id: 'linen-look',
      label: 'Linen & Linen-Look Sheer',
      detail: 'Organic slub texture with natural flax character woven into airy sheer drops.',
      whatIsThis:
        'Blends Belgian flax or natural-slub yarns to preserve tactile linen depth while keeping windows luminous.',
    },
    {
      id: 'polyester-sheer',
      label: 'Performance / Trevira Sheer',
      detail: 'Low-creasing, humidity-stable wide-width sheers suited to tall living room windows.',
      whatIsThis:
        'Engineered architectural polyester or flame-retardant Trevira CS yarns that resist monsoon moisture and sag.',
    },
    {
      id: 'organza',
      label: 'Organza',
      detail: 'Crisp, sculptural high-twist translucent weave with tailored pleats.',
      whatIsThis:
        'Ultra-sheer, slightly stiffer weave that holds dramatic tailored folds with subtle natural sheen.',
    },
  ];

  return defs
    .map((d) => {
      const matching = pool.filter((f) => matchesSheerType(f, d.id));
      return {
        ...d,
        count: matching.length,
        sampleFabric: matching[0],
      };
    })
    .filter((d) => d.count > 0);
}

export function getSupportedSheerLights(
  fabrics: Fabric[],
  look?: SheerLookId | 'no-preference',
  sheerType?: SheerTypeId
) {
  const pool = fabrics.filter(
    (f) =>
      isFabricEligibleForUsage(f, 'sheers') &&
      (!look || look === 'no-preference' || look === 'not-sure' || matchesSheerLook(f, look)) &&
      (!sheerType || sheerType === 'no-preference' || matchesSheerType(f, sheerType))
  );

  const defs: {
    id: SheerLightId;
    label: string;
    detail: string;
    whatIsThis: string;
  }[] = [
    {
      id: 'max-daylight',
      label: 'Maximum daylight',
      detail: 'Open, ultra-airy weaves that preserve outdoor views and sea breeze.',
      whatIsThis:
        'Crisp 65–105 gsm voiles that stay nearly transparent from indoors so views and light stay unobstructed.',
    },
    {
      id: 'soft-filtered',
      label: 'Soft filtered daylight',
      detail: 'Balanced translucency that diffuses harsh noon glare gently.',
      whatIsThis:
        'Fine 70–140 gsm slubs and gauze that mellow bright sun rays without darkening the room.',
    },
    {
      id: 'more-privacy',
      label: 'More privacy with some light',
      detail: 'Only higher-density or finely embroidered sheers verified for daytime privacy.',
      whatIsThis:
        'Tighter weft yarns or denser embroidered grounds that blur outside view lines during daylight hours.',
    },
  ];

  return defs
    .map((d) => ({
      ...d,
      count: pool.filter((f) => matchesSheerLight(f, d.id)).length,
    }))
    .filter((d) => d.count > 0);
}

/**
 * Computes strictly supported patterns for the customer's exact selection slice.
 * Automatically returns [] (signalling "skip pattern step") when:
 * - Plain, Bouclé, Genuine/PU Leather, Textured without patterns, or only Plain products match.
 */
export function getSupportedPatternsForSelection(
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig,
  query: Partial<FinderQuery>
) {
  const usage = query.usage ?? 'upholstery';

  // Bouclé explicitly skips pattern selection
  if (query.fabricCategory === 'boucle') return [];
  // Plain explicitly skips pattern selection
  if (query.technique === 'plain') return [];
  // Plain / Genuine / PU / Textured Leather skip pattern
  if (
    query.fabricCategory === 'leather' &&
    query.technique !== 'printed' &&
    query.technique !== 'embossed'
  ) {
    return [];
  }
  // If selected technique does not ask for pattern (e.g. Textured Velvet, Textured Linen, Multi-tone, Embossed), skip pattern step
  if (
    (usage === 'upholstery' || usage === 'light-upholstery') &&
    query.technique &&
    query.technique !== 'no-preference'
  ) {
    const techSpec = taxonomy.techniques.find((t) => t.id === query.technique);
    if (techSpec && !techSpec.asksPattern) {
      return [];
    }
  }

  // Filter catalogue strictly to current selections
  const matching = fabrics.filter((f) => {
    if (!isFabricEligibleForUsage(f, usage, false, query.usageFrequency)) return false;

    if (usage === 'upholstery' || usage === 'light-upholstery') {
      if (
        query.fabricCategory &&
        query.fabricCategory !== 'no-preference' &&
        getFabricCategory(f) !== query.fabricCategory
      ) {
        return false;
      }
      if (query.technique && query.technique !== 'no-preference') {
        const fTech =
          query.fabricCategory === 'leather'
            ? getVerifiedLeatherTechnique(f)
            : getFabricTechnique(f);
        if (
          (query.fabricCategory === 'velvet' && query.technique === 'printed') ||
          (query.fabricCategory === 'chenille' && query.technique === 'patterned')
        ) {
          if (fTech !== 'printed' && fTech !== 'patterned') return false;
        } else if (fTech !== query.technique) {
          return false;
        }
      }
    } else if (usage === 'curtains') {
      if (query.curtainLook === 'plain-elegant') return false;
      if (
        query.curtainLook &&
        query.curtainLook !== 'no-preference' &&
        query.curtainLook !== 'not-sure' &&
        !matchesCurtainLook(f, query.curtainLook)
      ) {
        return false;
      }
      if (
        query.curtainMaterial &&
        query.curtainMaterial !== 'no-preference' &&
        !matchesCurtainMaterial(f, query.curtainMaterial)
      ) {
        return false;
      }
      if (
        query.curtainLight &&
        query.curtainLight !== 'no-preference' &&
        !matchesCurtainLight(f, query.curtainLight)
      ) {
        return false;
      }
    } else if (usage === 'sheers') {
      if (query.sheerLook === 'plain-minimal' || query.sheerLook === 'soft-textured') {
        return false;
      }
      if (
        query.sheerLook &&
        query.sheerLook !== 'no-preference' &&
        query.sheerLook !== 'not-sure' &&
        !matchesSheerLook(f, query.sheerLook)
      ) {
        return false;
      }
      if (
        query.sheerType &&
        query.sheerType !== 'no-preference' &&
        !matchesSheerType(f, query.sheerType)
      ) {
        return false;
      }
      if (
        query.sheerLight &&
        query.sheerLight !== 'no-preference' &&
        !matchesSheerLight(f, query.sheerLight)
      ) {
        return false;
      }
    }

    return true;
  });

  // Collect patterns actually present on non-plain matching products
  const presentPatterns = new Set<PatternId>();
  matching.forEach((f) => {
    const p = getFabricPattern(f);
    if (p && p !== 'plain') presentPatterns.add(p);
  });

  // If no non-plain patterns exist, skip cleanly
  if (presentPatterns.size === 0) return [];

  // For Jacquard category specifically (Part 3G), show Plain/Textured too if catalogue has one
  const includePlainOpt = query.fabricCategory === 'jacquard';

  return taxonomy.patterns
    .filter((p) => {
      if (p.id === 'plain') {
        return includePlainOpt && matching.some((f) => getFabricPattern(f) === 'plain');
      }
      if (!presentPatterns.has(p.id)) return false;
      if (query.technique && query.technique !== 'no-preference') {
        return matching.some((f) => getFabricPattern(f) === p.id);
      }
      return true;
    })
    .map((p) => {
      const sample = matching.find((f) => getFabricPattern(f) === p.id);
      return {
        ...p,
        description: getPatternDescription(p.id, taxonomy),
        count: matching.filter((f) => getFabricPattern(f) === p.id).length,
        sampleFabric: sample,
      };
    })
    .filter((p) => p.count > 0);
}

/**
 * Balanced Adaptive Decision Check:
 * Only ask the pattern question if the customer has at least 2 distinct pattern choices to decide between.
 */
export function shouldAskPatternStep(
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig,
  query: Partial<FinderQuery>
): boolean {
  if (
    query.usage === 'curtains' &&
    (!query.curtainLook ||
      query.curtainLook === 'plain-elegant' ||
      query.curtainLook === 'no-preference')
  ) {
    return false;
  }
  if (
    query.usage === 'sheers' &&
    (!query.sheerLook ||
      query.sheerLook === 'plain-minimal' ||
      query.sheerLook === 'soft-textured' ||
      query.sheerLook === 'no-preference')
  ) {
    return false;
  }

  if (query.fabricCategory === 'boucle') return false;
  if (query.technique === 'plain') return false;

  const patterns = getSupportedPatternsForSelection(fabrics, taxonomy, query);
  return patterns.length >= 2;
}

function filterPoolForQuerySlice(
  fabrics: Fabric[],
  query: Partial<FinderQuery>,
  options: { includePatterns?: boolean; includeColours?: boolean } = {}
): Fabric[] {
  const usage = query.usage ?? 'upholstery';
  const wantedPatterns = (query.patterns ?? []).filter((p) => p !== 'no-preference');
  const wantedColours = (query.colours ?? []).filter((c) => c !== 'no-preference');

  return fabrics.filter((f) => {
    if (!isFabricEligibleForUsage(f, usage, false, query.usageFrequency)) return false;

    if (usage === 'upholstery' || usage === 'light-upholstery') {
      if (
        query.fabricCategory &&
        query.fabricCategory !== 'no-preference' &&
        getFabricCategory(f) !== query.fabricCategory
      ) {
        return false;
      }
      if (query.technique && query.technique !== 'no-preference') {
        const fTech =
          query.fabricCategory === 'leather'
            ? getVerifiedLeatherTechnique(f)
            : getFabricTechnique(f);
        if (query.fabricCategory === 'velvet' && query.technique === 'printed') {
          if (fTech !== 'printed' && fTech !== 'patterned') return false;
        } else if (fTech !== query.technique) {
          return false;
        }
      }
    } else if (usage === 'curtains') {
      if (
        query.curtainLook &&
        query.curtainLook !== 'no-preference' &&
        query.curtainLook !== 'not-sure' &&
        !matchesCurtainLook(f, query.curtainLook)
      ) {
        return false;
      }
      if (
        query.curtainMaterial &&
        query.curtainMaterial !== 'no-preference' &&
        !matchesCurtainMaterial(f, query.curtainMaterial)
      ) {
        return false;
      }
      if (
        query.curtainLight &&
        query.curtainLight !== 'no-preference' &&
        !matchesCurtainLight(f, query.curtainLight)
      ) {
        return false;
      }
    } else if (usage === 'sheers') {
      if (
        query.sheerLook &&
        query.sheerLook !== 'no-preference' &&
        query.sheerLook !== 'not-sure' &&
        !matchesSheerLook(f, query.sheerLook)
      ) {
        return false;
      }
      if (
        query.sheerType &&
        query.sheerType !== 'no-preference' &&
        !matchesSheerType(f, query.sheerType)
      ) {
        return false;
      }
      if (
        query.sheerLight &&
        query.sheerLight !== 'no-preference' &&
        !matchesSheerLight(f, query.sheerLight)
      ) {
        return false;
      }
    }

    if (options.includePatterns && wantedPatterns.length > 0) {
      if (!wantedPatterns.includes(getFabricPattern(f))) return false;
    }

    if (options.includeColours && wantedColours.length > 0) {
      const wantedSet = new Set(wantedColours);
      const hasCol = f.variants.some((v) => wantedSet.has(getVariantFinderColour(v)));
      if (!hasCol) return false;
    }

    return true;
  });
}

export function getSupportedColoursForSelection(
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig,
  query: Partial<FinderQuery>
) {
  const activePool = filterPoolForQuerySlice(fabrics, query, {
    includePatterns: true,
    includeColours: false,
  });

  return taxonomy.colours
    .map((col) => {
      const count = activePool.filter((f) =>
        f.variants.some((v) => getVariantFinderColour(v) === col.id)
      ).length;
      return { ...col, count };
    })
    .filter((col) => col.count > 0);
}

export function getSupportedBudgetBracketsForSelection(
  fabrics: Fabric[],
  query: Partial<FinderQuery>
) {
  const activePool = filterPoolForQuerySlice(fabrics, query, {
    includePatterns: true,
    includeColours: true,
  });

  const pricedBrackets = BUDGET_BRACKETS.filter(
    (b) => b.id !== 'flexible' && b.id !== 'not-sure'
  )
    .map((b) => {
      const count = activePool.filter((f) => matchesBudget(f.pricePerMetre, b.id)).length;
      return { ...b, count };
    })
    .filter((b) => b.count > 0);

  return {
    pricedBrackets,
    totalInSlice: activePool.length,
    flexibleBracket: {
      id: 'flexible' as BudgetBracketId,
      label: 'No preference',
      detail: `Show all ${activePool.length} matching ${activePool.length === 1 ? 'fabric' : 'fabrics'} across any price tier`,
      count: activePool.length,
    },
  };
}

// ------------------------------------------------------------
// Recommendation Engine (Part 9 & 10)
// Zero fake match percentages — authentic reasoning only
// ------------------------------------------------------------

export interface FabricRecommendation {
  fabric: Fabric;
  matchedVariant: FabricVariant;
  reason: string;
  differenceNote?: string;
}

export interface RecommendationBundle {
  bestMatches: FabricRecommendation[];
  similarAlternatives: FabricRecommendation[];
  discoverNew: FabricRecommendation[];
  strictBudgetMissed: boolean;
  strictBudgetLabel?: string;
}

function matchesBudget(price: number, budget?: BudgetBracketId): boolean {
  if (!budget || budget === 'flexible' || budget === 'not-sure') return true;
  const spec = BUDGET_BRACKETS.find((b) => b.id === budget);
  if (!spec) return true;
  if (spec.min !== undefined && price < spec.min) return false;
  if (spec.max !== undefined && price > spec.max) return false;
  return true;
}

function formatVerifiedSuitability(f: Fabric, usage: FinderUsageId): string {
  if (usage === 'sheers') {
    return f.sheerPrivacyVerified
      ? `${f.widthCm} cm sheer · Verified softer daytime privacy`
      : `${f.widthCm} cm sheer · Airy daylight gauze`;
  }
  if (usage === 'curtains') {
    const opMap: Record<OpacityLevel, string> = {
      sheer: 'Translucent sheer drape',
      'light-filtering': 'Light-filtering drape',
      dimout: 'Dimout privacy drape',
      blackout: 'Blackout light-blocking drape',
    };
    return `${opMap[f.opacity]} · ${f.widthCm} cm width`;
  }
  if (usage === 'upholstery') {
    return f.martindale
      ? `Regular upholstery · ${f.martindale.toLocaleString('en-IN')} rubs`
      : `Regular upholstery · ${f.gsm} gsm`;
  }
  return f.martindale
    ? `Light & accent upholstery · ${f.martindale.toLocaleString('en-IN')} rubs`
    : `Light decorative upholstery · ${f.gsm} gsm`;
}

function pickBestVariantForColours(
  f: Fabric,
  wantedColours: string[]
): { variant: FabricVariant; matched: boolean } {
  if (wantedColours.length === 0) {
    return { variant: f.variants[0], matched: true };
  }
  const wantedSet = new Set(wantedColours);
  const direct = f.variants.find(
    (v) =>
      wantedSet.has(getVariantFinderColour(v)) &&
      (v.stockMetres > 0 || f.stockStatus === 'made-to-order')
  );
  if (direct) return { variant: direct, matched: true };
  const anyShade = f.variants.find((v) => wantedSet.has(getVariantFinderColour(v)));
  if (anyShade) return { variant: anyShade, matched: true };
  return { variant: f.variants[0], matched: false };
}

export function recommendFabrics(
  query: FinderQuery,
  fabrics: Fabric[],
  taxonomy: TaxonomyConfig
): RecommendationBundle {
  const usage = query.usage;
  const wantedColours = query.colours.filter((c) => c !== 'no-preference');
  const wantedPatterns = query.patterns.filter((p) => p !== 'no-preference');

  const budgetSpec = query.budget ? BUDGET_BRACKETS.find((b) => b.id === query.budget) : undefined;
  const strictBudget =
    query.budget && query.budget !== 'flexible' && query.budget !== 'not-sure'
      ? query.budget
      : undefined;

  const eligibleStrict = fabrics.filter((f) =>
    isFabricEligibleForUsage(f, usage, false, query.usageFrequency)
  );
  const eligibleBroad =
    usage === 'upholstery' || (usage === 'light-upholstery' && query.usageFrequency === 'regularly')
      ? fabrics.filter((f) => isFabricEligibleForUsage(f, usage, true))
      : eligibleStrict;

  const matchesCategory = (f: Fabric) =>
    !query.fabricCategory ||
    query.fabricCategory === 'no-preference' ||
    getFabricCategory(f) === query.fabricCategory;

  const matchesTechnique = (f: Fabric) => {
    if (!query.technique || query.technique === 'no-preference') return true;
    const cat = getFabricCategory(f);
    const fTech =
      cat === 'leather' ? getVerifiedLeatherTechnique(f) : getFabricTechnique(f);
    if (query.fabricCategory === 'velvet' && query.technique === 'printed') {
      return fTech === 'printed' || fTech === 'patterned';
    }
    if (query.fabricCategory === 'suede' && query.technique === 'embossed') {
      return fTech === 'embossed' || fTech === 'textured';
    }
    if (query.fabricCategory === 'boucle' && query.technique === 'multi-tone') {
      return fTech === 'multi-tone' || fTech === 'textured';
    }
    return fTech === query.technique;
  };

  const matchesPatterns = (f: Fabric) => {
    if (wantedPatterns.length === 0) return true;
    return wantedPatterns.includes(getFabricPattern(f));
  };

  const matchesLookAndLight = (f: Fabric) => {
    if (usage === 'curtains') {
      if (
        query.curtainLook &&
        query.curtainLook !== 'no-preference' &&
        query.curtainLook !== 'not-sure' &&
        !matchesCurtainLook(f, query.curtainLook)
      ) {
        return false;
      }
      if (
        query.curtainMaterial &&
        query.curtainMaterial !== 'no-preference' &&
        !matchesCurtainMaterial(f, query.curtainMaterial)
      ) {
        return false;
      }
      if (
        query.curtainLight &&
        query.curtainLight !== 'no-preference' &&
        !matchesCurtainLight(f, query.curtainLight)
      ) {
        return false;
      }
    }
    if (usage === 'sheers') {
      if (
        query.sheerLook &&
        query.sheerLook !== 'no-preference' &&
        query.sheerLook !== 'not-sure' &&
        !matchesSheerLook(f, query.sheerLook)
      ) {
        return false;
      }
      if (
        query.sheerType &&
        query.sheerType !== 'no-preference' &&
        !matchesSheerType(f, query.sheerType)
      ) {
        return false;
      }
      if (
        query.sheerLight &&
        query.sheerLight !== 'no-preference' &&
        !matchesSheerLight(f, query.sheerLight)
      ) {
        return false;
      }
    }
    return true;
  };

  const buildReason = (f: Fabric, variant: FabricVariant, matchedCol: boolean) => {
    const catLabel =
      taxonomy.fabricTypes.find((t) => t.id === getFabricCategory(f))?.label ??
      getFabricCategory(f);
    const techLabel = getTechniqueLabelForCategory(
      getFabricTechnique(f),
      getFabricCategory(f),
      taxonomy
    );
    const patLabel =
      taxonomy.patterns.find((p) => p.id === getFabricPattern(f))?.label ??
      getFabricPattern(f);

    const parts: string[] = [];
    if (usage === 'curtains' || usage === 'sheers') {
      parts.push(formatVerifiedSuitability(f, usage));
      if (getFabricPattern(f) !== 'plain') parts.push(`${patLabel} ${techLabel.toLowerCase()}`);
      else parts.push(`${catLabel} (${techLabel.toLowerCase()})`);
    } else {
      parts.push(techLabel);
      if (getFabricPattern(f) !== 'plain') parts.push(`${patLabel} design`);
      parts.push(formatVerifiedSuitability(f, usage));
    }
    if (matchedCol && wantedColours.length > 0) {
      parts.push(`available in ${variant.name}`);
    }
    return parts.join(' · ');
  };

  const bestMatches: FabricRecommendation[] = [];
  const bestIds = new Set<string>();

  // 1. Exact Best Matches
  for (const f of eligibleStrict) {
    if (!matchesCategory(f)) continue;
    if (!matchesTechnique(f)) continue;
    if (!matchesPatterns(f)) continue;
    if (!matchesLookAndLight(f)) continue;
    if (!matchesBudget(f.pricePerMetre, strictBudget)) continue;

    const { variant, matched } = pickBestVariantForColours(f, wantedColours);
    if (!matched) continue;

    bestIds.add(f.id);
    bestMatches.push({
      fabric: f,
      matchedVariant: variant,
      reason: buildReason(f, variant, true),
    });
  }

  // Sort Best Matches cleanly by stock / price helpfulness
  bestMatches.sort((a, b) => a.fabric.pricePerMetre - b.fabric.pricePerMetre);

  // Check if strict budget blocked otherwise matching fabrics
  const matchingIgnoringBudget = eligibleStrict.filter(
    (f) =>
      matchesCategory(f) &&
      matchesTechnique(f) &&
      matchesPatterns(f) &&
      matchesLookAndLight(f) &&
      pickBestVariantForColours(f, wantedColours).matched
  );
  const strictBudgetMissed = Boolean(
    strictBudget && bestMatches.length === 0 && matchingIgnoringBudget.length > 0
  );

  // 2. Similar Alternatives (relaxed colour, relaxed budget, or closely related technique/light)
  const similarAlternatives: FabricRecommendation[] = [];
  const simIds = new Set<string>(bestIds);

  const addAlt = (f: Fabric, diffNote: string, forceVariant?: FabricVariant) => {
    if (simIds.has(f.id)) return;
    simIds.add(f.id);
    const { variant, matched } = pickBestVariantForColours(f, wantedColours);
    similarAlternatives.push({
      fabric: f,
      matchedVariant: forceVariant ?? variant,
      reason: buildReason(f, forceVariant ?? variant, matched),
      differenceNote: diffNote,
    });
  };

  // Priority A: Exact technical & design fit, outside budget or in another shade
  for (const f of eligibleStrict) {
    if (simIds.has(f.id)) continue;
    if (!matchesCategory(f) || !matchesTechnique(f) || !matchesPatterns(f) || !matchesLookAndLight(f)) {
      continue;
    }
    const { variant, matched } = pickBestVariantForColours(f, wantedColours);
    const budgetOk = matchesBudget(f.pricePerMetre, strictBudget);
    if (!budgetOk && matched && budgetSpec) {
      addAlt(f, `Outside ${budgetSpec.label}/m budget at ₹${f.pricePerMetre.toLocaleString('en-IN')}/m`, variant);
    } else if (!matched && budgetOk) {
      addAlt(f, `Available in ${variant.name} instead of your selected colour`, variant);
    } else if (!matched && !budgetOk && budgetSpec) {
      addAlt(f, `In ${variant.name} · ₹${f.pricePerMetre.toLocaleString('en-IN')}/m`, variant);
    }
  }

  // Priority B: Same fabric category / look, closely related technique or pattern
  for (const f of eligibleStrict) {
    if (simIds.has(f.id) || similarAlternatives.length >= 6) break;
    if (usage === 'upholstery' || usage === 'light-upholstery') {
      if (query.fabricCategory && query.fabricCategory !== 'no-preference' && getFabricCategory(f) === query.fabricCategory) {
        const { variant } = pickBestVariantForColours(f, wantedColours);
        const techLabel = getTechniqueLabelForCategory(getFabricTechnique(f), getFabricCategory(f), taxonomy);
        addAlt(f, `Same ${query.fabricCategory} family in ${techLabel}`, variant);
      }
    } else if (usage === 'curtains') {
      if (query.curtainLook && query.curtainLook !== 'no-preference' && matchesCurtainLook(f, query.curtainLook)) {
        const { variant } = pickBestVariantForColours(f, wantedColours);
        addAlt(f, `Matches your curtain style (${f.opacity.replace('-', ' ')})`, variant);
      }
    } else if (usage === 'sheers') {
      if (f.opacity === 'sheer') {
        const { variant } = pickBestVariantForColours(f, wantedColours);
        addAlt(f, `Alternative sheer weave (${f.gsm} gsm)`, variant);
      }
    }
  }

  // Priority C: If upholstery had zero in category, surface close light-decorative options clearly marked
  if (usage === 'upholstery' && bestMatches.length === 0 && similarAlternatives.length < 4) {
    for (const f of eligibleBroad) {
      if (simIds.has(f.id) || similarAlternatives.length >= 6) break;
      if (matchesCategory(f) && matchesTechnique(f)) {
        const { variant } = pickBestVariantForColours(f, wantedColours);
        addAlt(
          f,
          'Suited for lighter decorative upholstery or accent cushions rather than heavy daily seating',
          variant
        );
      }
    }
  }

  // 3. Discover Something New (complementary verified options from other categories/weaves for the same usage)
  const discoverNew: FabricRecommendation[] = [];
  const usedIds = new Set<string>(simIds);

  const discoverCandidates = eligibleStrict.filter((f) => !usedIds.has(f.id));
  // Prefer a varied mix of fabric categories & styles within budget if possible
  const seenCategories = new Set<string>();
  const prioritized = [...discoverCandidates].sort((a, b) => {
    const aBudget = matchesBudget(a.pricePerMetre, strictBudget) ? 1 : 0;
    const bBudget = matchesBudget(b.pricePerMetre, strictBudget) ? 1 : 0;
    if (bBudget !== aBudget) return bBudget - aBudget;
    return Number(Boolean(b.featuredRibbon)) - Number(Boolean(a.featuredRibbon));
  });

  for (const f of prioritized) {
    if (discoverNew.length >= 4) break;
    const cat = getFabricCategory(f);
    if (seenCategories.has(cat) && prioritized.length > 6) continue;
    seenCategories.add(cat);
    const { variant } = pickBestVariantForColours(f, wantedColours);
    const catLabel =
      taxonomy.fabricTypes.find((t) => t.id === cat)?.label ?? cat;
    discoverNew.push({
      fabric: f,
      matchedVariant: variant,
      reason: buildReason(f, variant, false),
      differenceNote: `Explore ${catLabel} for ${usage.replace('-', ' ')}`,
    });
  }

  return {
    bestMatches,
    similarAlternatives: similarAlternatives.slice(0, 6),
    discoverNew,
    strictBudgetMissed,
    strictBudgetLabel: strictBudget ? budgetSpec?.label : undefined,
  };
}

export function matchesCollectionUsage(
  f: Fabric,
  usage: FinderUsageId | 'all'
): boolean {
  if (usage === 'all') return true;
  const apps = getFabricApplications(f);
  if (usage === 'sheers') {
    return f.opacity === 'sheer' || apps.includes('sheers');
  }
  if (usage === 'curtains') {
    return apps.includes('curtains') || f.use === 'curtains' || f.use === 'both';
  }
  if (usage === 'upholstery') {
    const canUpholster =
      apps.includes('upholstery') || f.use === 'upholstery' || f.use === 'both';
    return canUpholster && f.usageIntensity !== 'light-decorative';
  }
  // light-upholstery
  return (
    apps.includes('light-upholstery') ||
    apps.includes('upholstery') ||
    f.use === 'upholstery' ||
    f.use === 'both'
  );
}
