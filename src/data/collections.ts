import { MEDIA_ASSETS, type Fabric } from '../types';
import { getFabricPattern, getFabricTechnique } from './finderTaxonomy';

export interface CuratedCollection {
  id: string;
  slug: string;
  title: string;
  kicker: string;
  description: string;
  idealFor: string;
  coverImage: string;
}

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    id: 'quiet-linen',
    slug: 'quiet-linen',
    title: 'Quiet Linen & Flax',
    kicker: 'Organic Drapery & Light Solids',
    description:
      'Long-staple Belgian flax and washed slub weaves crafted to soften bright afternoon glare with effortless vertical fall.',
    idealFor: 'Living rooms, airy bedrooms & tall terrace windows',
    coverImage: MEDIA_ASSETS.flowingLinenDrape,
  },
  {
    id: 'architectural-solids',
    slug: 'architectural-solids',
    title: 'Architectural Solids & Bouclé',
    kicker: 'Sculptural Upholstery',
    description:
      'Tactile bouclé loops, herringbone twills, and tight matte solids engineered for clean sofa silhouettes and accent armchairs.',
    idealFor: 'Sectionals, lounge chairs & structured dining seating',
    coverImage: MEDIA_ASSETS.render3dLuxurySofa,
  },
  {
    id: 'bedroom-sanctuary',
    slug: 'bedroom-sanctuary',
    title: 'Bedroom Blackouts & Velvets',
    kicker: 'Plush Pile & Restful Shade',
    description:
      'Rich cut-pile velvets and triple-weave dimout cloths that quiet outside light and add deep tonal warmth.',
    idealFor: 'Master suites, headboards & acoustic drapery',
    coverImage: MEDIA_ASSETS.render3dUpholsteredBed,
  },
  {
    id: 'sunlit-sheers',
    slug: 'sunlit-sheers',
    title: 'Sunlit Sheers',
    kicker: 'Daytime Translucent Layering',
    description:
      'Open-weave cotton voiles, wide-width architectural gauzes, and embroidered sheers that invite breeze while softening glare.',
    idealFor: 'Balconies, sea-facing lounges & double-track curtains',
    coverImage: MEDIA_ASSETS.render3dCurtainsSheer,
  },
  {
    id: 'artisanal-motifs',
    slug: 'artisanal-motifs',
    title: 'Artisanal Motifs & Jacquards',
    kicker: 'Woven & Embroidered Heritage',
    description:
      'Jacquard damask medallions, feathered ikat looms, crewel florals, and Bukhara borders woven for heirloom character.',
    idealFor: 'Feature chairs, formal dining curtains & decorative cushions',
    coverImage: MEDIA_ASSETS.render3dCushionsSwatches,
  },
  {
    id: 'family-performance',
    slug: 'family-performance',
    title: 'Family & Easy-Care Performance',
    kicker: 'Resilient Everyday Cloth',
    description:
      'High-Martindale suedes, breathable PU finishes, and washable performance weaves built for busy households.',
    idealFor: 'Family sofas, accent chairs & sunny high-traffic rooms',
    coverImage: MEDIA_ASSETS.render3dAccentChair,
  },
];

export function matchesCollectionTag(fabric: Fabric, tag: string): boolean {
  if (!tag || tag === 'all') return true;
  if (
    fabric.collectionName &&
    fabric.collectionName.toLowerCase() === tag.toLowerCase()
  ) {
    return true;
  }

  const tech = getFabricTechnique(fabric);
  const pat = getFabricPattern(fabric);

  switch (tag) {
    case 'quiet-linen':
      return (
        fabric.material === 'linen' ||
        fabric.fabricCategory === 'linen' ||
        fabric.weave === 'linen-slub'
      );
    case 'architectural-solids':
      return (
        fabric.material === 'boucle' ||
        fabric.weave === 'boucle' ||
        fabric.weave === 'herringbone' ||
        fabric.weave === 'basketweave' ||
        fabric.material === 'blend'
      );
    case 'bedroom-sanctuary':
      return (
        fabric.opacity === 'blackout' ||
        fabric.opacity === 'dimout' ||
        fabric.material === 'velvet'
      );
    case 'sunlit-sheers':
      return fabric.opacity === 'sheer' || fabric.material === 'sheer';
    case 'artisanal-motifs':
      return (
        fabric.material === 'jacquard' ||
        tech === 'jacquard' ||
        tech === 'embroidered' ||
        tech === 'printed' ||
        pat !== 'plain'
      );
    case 'family-performance':
      return (
        fabric.easyCare ||
        (fabric.martindale !== undefined && fabric.martindale >= 50000) ||
        fabric.material === 'suede' ||
        fabric.material === 'leather'
      );
    default:
      return (fabric.finderTags ?? []).some(
        (t) => t.toLowerCase() === tag.toLowerCase()
      );
  }
}
