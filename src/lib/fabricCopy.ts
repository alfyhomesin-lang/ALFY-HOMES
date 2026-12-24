import {
  MATERIAL_LABELS,
  OPACITY_LABELS,
  USE_LABELS,
} from '../data/fabrics';
import { getFabricPattern } from '../data/finderTaxonomy';
import type { Fabric, FabricPhoto, WeavePattern } from '../types';

export const WEAVE_LABELS: Record<WeavePattern, string> = {
  'linen-slub': 'Linen slub',
  velvet: 'Velvet pile',
  'sheer-voile': 'Sheer voile',
  herringbone: 'Herringbone',
  boucle: 'Bouclé loop',
  twill: 'Twill rib',
  jacquard: 'Jacquard',
  stripe: 'Stripe',
  check: 'Check',
  botanical: 'Botanical',
  chenille: 'Chenille',
  satin: 'Matte sateen',
  canvas: 'Canvas duck',
  ikat: 'Ikat',
  basketweave: 'Basketweave',
};

const PATTERN_LABELS: Record<string, string> = {
  plain: 'Plain / Solid',
  stripes: 'Stripes',
  checks: 'Checks',
  floral: 'Floral',
  botanical: 'Botanical',
  geometric: 'Geometric',
  ikat: 'Ikat',
  bukhara: 'Bukhara',
  textured: 'Textured',
};

const ROOM_LABELS: Record<string, string> = {
  living: 'living rooms',
  bedroom: 'bedrooms',
  dining: 'dining spaces',
  study: 'studies',
  balcony: 'balconies',
};

const APPLICATION_LABELS: Record<string, string> = {
  curtains: 'Curtains',
  sheers: 'Sheers',
  upholstery: 'Upholstery',
  'light-upholstery': 'Light upholstery',
};

const FEEL_BY_MATERIAL: Partial<Record<Fabric['material'], string>> = {
  linen: 'dry, breathable slubbed hand',
  cotton: 'soft, matte natural feel',
  velvet: 'plush, smooth pile surface',
  boucle: 'looped, tactile texture',
  chenille: 'soft, velvety woven face',
  jacquard: 'structured, patterned weave',
  suede: 'brushed, matte soft touch',
  leather: 'smooth, structured surface',
  sheer: 'light, airy drape',
  polyester: 'smooth, steady everyday finish',
  blend: 'balanced woven handle',
};

function formatUses(fabric: Fabric): string[] {
  if (fabric.applications && fabric.applications.length > 0) {
    return fabric.applications.map((a) => APPLICATION_LABELS[a] ?? a);
  }
  const fallback = USE_LABELS[fabric.use];
  return fallback ? [fallback] : [];
}

/**
 * Generates a plain-language 2–3 sentence draft strictly from saved fabric data.
 * Never invents claims. Always saved to descriptionDraft until staff approves it.
 */
export function draftPlainDescription(fabric: Fabric): string {
  const mat = MATERIAL_LABELS[fabric.material];
  const weave = WEAVE_LABELS[fabric.weave];
  const feel = FEEL_BY_MATERIAL[fabric.material];
  const opacity = OPACITY_LABELS[fabric.opacity];
  const patternKey = getFabricPattern(fabric);
  const patternLabel = patternKey && patternKey !== 'plain'
    ? PATTERN_LABELS[patternKey]
    : undefined;

  // Sentence 1: how it looks and feels
  const parts1: string[] = [];
  if (fabric.composition?.trim()) {
    parts1.push(fabric.composition.trim());
  } else if (mat) {
    parts1.push(mat);
  }
  const lookDesc = [
    weave ? weave.toLowerCase() : null,
    patternLabel ? `${patternLabel.toLowerCase()} design` : null,
  ]
    .filter(Boolean)
    .join(', ');

  let sentence1 = '';
  if (parts1.length > 0 && lookDesc && feel) {
    sentence1 = `A ${parts1[0]} fabric woven in a ${lookDesc} with a ${feel}.`;
  } else if (parts1.length > 0 && lookDesc) {
    sentence1 = `A ${parts1[0]} fabric in a ${lookDesc}.`;
  } else if (mat) {
    sentence1 = `A ${mat.toLowerCase()} fabric with a ${opacity ? opacity.toLowerCase() : 'balanced'} finish.`;
  }

  // Sentence 2: where it suits
  const uses = formatUses(fabric).map((u) => u.toLowerCase());
  const rooms = (fabric.rooms ?? [])
    .map((r) => ROOM_LABELS[r])
    .filter(Boolean)
    .slice(0, 3);
  let sentence2 = '';
  if (uses.length > 0 && rooms.length > 0) {
    sentence2 = `Suited for ${uses.join(' and ')} in ${rooms.join(', ')}.`;
  } else if (uses.length > 0) {
    sentence2 = `Suited for ${uses.join(' and ')}.`;
  } else if (rooms.length > 0) {
    sentence2 = `Best placed in ${rooms.join(', ')}.`;
  }

  // Sentence 3: one practical thing to know before buying (strictly from saved fields)
  let sentence3 = '';
  if (fabric.stockStatus === 'made-to-order') {
    sentence3 = 'Good to know: this fabric is made to order, so confirm lead time before placing your order.';
  } else if (fabric.careNote?.trim()) {
    const cleanCare = fabric.careNote.trim().replace(/\.$/, '');
    sentence3 = `Good to know: ${cleanCare.charAt(0).toLowerCase()}${cleanCare.slice(1)}.`;
  } else if (typeof fabric.martindale === 'number' && fabric.martindale > 0) {
    sentence3 = `Good to know: rated to ${fabric.martindale.toLocaleString('en-IN')} Martindale rubs.`;
  } else if (fabric.widthCm >= 260) {
    sentence3 = `Good to know: comes in a wide ${fabric.widthCm} cm roll width.`;
  }

  return [sentence1, sentence2, sentence3].filter(Boolean).join(' ');
}

/**
 * Returns up to 3 bold, plain-language highlights built ONLY from saved data.
 */
export function getFabricHighlights(fabric: Fabric): string[] {
  const highlights: string[] = [];

  if (typeof fabric.martindale === 'number' && fabric.martindale > 0) {
    const rubs = fabric.martindale.toLocaleString('en-IN');
    if (fabric.martindale >= 40000) {
      highlights.push(`${rubs} Martindale rubs: built for heavy everyday seating`);
    } else if (fabric.martindale >= 25000) {
      highlights.push(`${rubs} Martindale rubs: suited for regular seating`);
    } else {
      highlights.push(`${rubs} Martindale rubs: suited for light seating & cushions`);
    }
  }

  if (fabric.opacity && fabric.use !== 'upholstery') {
    if (fabric.opacity === 'blackout') {
      highlights.push('Blackout light level: blocks daylight for restful rooms');
    } else if (fabric.opacity === 'dimout') {
      highlights.push('Dimout light level: cuts harsh glare while softening light');
    } else if (fabric.opacity === 'sheer') {
      highlights.push('Sheer light level: lets natural daylight filter gently inside');
    } else if (fabric.opacity === 'light-filtering') {
      highlights.push('Light-filtering: softens daylight without darkening the room');
    }
  }

  if (fabric.widthCm >= 260) {
    highlights.push(`${fabric.widthCm} cm wide width: fewer vertical joins on tall curtains`);
  }

  if (fabric.easyCare && highlights.length < 3) {
    highlights.push('Easy care: flagged washable in saved specifications');
  }

  if (fabric.gsm > 0 && highlights.length < 3) {
    highlights.push(`${fabric.gsm} GSM weight${fabric.gsm >= 320 ? ': substantial body and drape' : fabric.gsm <= 140 ? ': airy, lightweight fall' : ': balanced everyday drape'}`);
  }

  if (fabric.composition?.trim() && highlights.length < 3) {
    highlights.push(`${fabric.composition.trim()} composition`);
  }

  return highlights.slice(0, 3);
}

export interface FabricDetailRow {
  label: string;
  value: string;
}

/**
 * Returns the exact details table rows requested, hiding any missing/empty field.
 * Order: Material, Weave, Design, Colour, Width, Weight (GSM), Martindale rubs,
 * Light level, Suitable uses, Care, Pattern repeat.
 */
export function getFabricDetailsRows(
  fabric: Fabric,
  selectedVariantName?: string
): FabricDetailRow[] {
  const rows: FabricDetailRow[] = [];

  const materialVal = fabric.composition?.trim() || MATERIAL_LABELS[fabric.material];
  if (materialVal) rows.push({ label: 'Material', value: materialVal });

  const weaveVal = WEAVE_LABELS[fabric.weave];
  if (weaveVal) rows.push({ label: 'Weave', value: weaveVal });

  const rawPattern = getFabricPattern(fabric);
  const designVal = rawPattern ? (PATTERN_LABELS[rawPattern] ?? rawPattern) : '';
  if (designVal) rows.push({ label: 'Design', value: designVal });

  const colourVal = selectedVariantName?.trim() || fabric.variants[0]?.name || '';
  if (colourVal) rows.push({ label: 'Colour', value: colourVal });

  if (typeof fabric.widthCm === 'number' && fabric.widthCm > 0) {
    rows.push({ label: 'Width', value: `${fabric.widthCm} cm` });
  }

  if (typeof fabric.gsm === 'number' && fabric.gsm > 0) {
    rows.push({ label: 'Weight (GSM)', value: `${fabric.gsm} GSM` });
  }

  if (typeof fabric.martindale === 'number' && fabric.martindale > 0) {
    rows.push({
      label: 'Martindale rubs',
      value: fabric.martindale.toLocaleString('en-IN'),
    });
  }

  const lightVal = OPACITY_LABELS[fabric.opacity];
  if (lightVal) rows.push({ label: 'Light level', value: lightVal });

  const uses = formatUses(fabric);
  if (uses.length > 0) {
    rows.push({ label: 'Suitable uses', value: uses.join(', ') });
  }

  if (fabric.careNote?.trim()) {
    rows.push({ label: 'Care', value: fabric.careNote.trim() });
  }

  if (fabric.patternRepeat?.trim()) {
    rows.push({ label: 'Pattern repeat', value: fabric.patternRepeat.trim() });
  }

  return rows;
}

/**
 * Returns the live public description. Never falls back to an unapproved draft.
 */
export function getPublicFabricDescription(fabric: Fabric): string {
  const live = fabric.description?.trim() ?? '';
  if (live) return live;
  return '';
}

/**
 * Opens WhatsApp with a prefilled message without fabricating a business phone number.
 */
export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Builds the ordered photo list for a fabric's gallery, supporting both the new
 * multi-photo subcollection (up to 8) and legacy single photoUrl/lifestylePhotoUrl.
 */
export function resolveFabricGalleryPhotos(
  fabric: Fabric,
  subcollectionPhotos: FabricPhoto[]
): FabricPhoto[] {
  if (subcollectionPhotos.length > 0) {
    return [...subcollectionPhotos].sort((a, b) => {
      if (a.isMain && !b.isMain) return -1;
      if (!a.isMain && b.isMain) return 1;
      return a.sortOrder - b.sortOrder;
    });
  }

  const legacy: FabricPhoto[] = [];
  if (fabric.photoUrl?.trim()) {
    legacy.push({
      id: 'legacy-primary',
      url: fabric.photoUrl.trim(),
      sortOrder: 0,
      isMain: true,
      isIllustrative: false,
      caption: fabric.name,
    });
  }
  if (fabric.lifestylePhotoUrl?.trim()) {
    legacy.push({
      id: 'legacy-lifestyle',
      url: fabric.lifestylePhotoUrl.trim(),
      sortOrder: legacy.length,
      isMain: legacy.length === 0,
      isIllustrative: true,
      caption: 'Room view',
    });
  }
  return legacy;
}

/**
 * Filters a fabric's gallery photos for a chosen colour variant.
 * If photos are linked to colours and none match the selected variant,
 * reports missingForVariant = true so the UI clearly tells the customer.
 */
export function filterGalleryByVariant(
  photos: FabricPhoto[],
  variantId: string
): {
  variantPhotos: FabricPhoto[];
  generalPhotos: FabricPhoto[];
  missingForVariant: boolean;
  hasAnyVariantLinks: boolean;
} {
  const variantPhotos = photos.filter((p) => p.variantId === variantId);
  const generalPhotos = photos.filter((p) => !p.variantId);
  const hasAnyVariantLinks = photos.some((p) => Boolean(p.variantId));
  const missingForVariant =
    photos.length > 0 && hasAnyVariantLinks && variantPhotos.length === 0;
  return {
    variantPhotos,
    generalPhotos,
    missingForVariant,
    hasAnyVariantLinks,
  };
}
