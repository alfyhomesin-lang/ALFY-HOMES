import { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  MapPin,
  MessageSquare,
  Plus,
  Ruler,
  Sparkles,
  SwatchBook,
} from 'lucide-react';
import { CURATED_COLLECTIONS, matchesCollectionTag } from '../data/collections';
import { MATERIAL_LABELS, formatINR } from '../data/fabrics';
import { isFabricAvailable } from '../data/finderTaxonomy';
import {
  MEDIA_ASSETS,
  type CartItemMode,
  type CollectionFilters,
  type Fabric,
  type PageRoute,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. COLLECTIONS PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface CollectionsPageProps {
  fabrics: Fabric[];
  onBrowseCollection: (tag: string) => void;
  onNavigate: (route: PageRoute) => void;
}

export function CollectionsPage({
  fabrics,
  onBrowseCollection,
  onNavigate,
}: CollectionsPageProps) {
  const availableFabrics = fabrics.filter(isFabricAvailable);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-14 space-y-12">
      <header className="pb-8 border-b border-[#D6D6D3] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
            Curated Textile Edits · ALFY HOMES
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
            Curated Collections.
          </h1>
          <p className="mt-3 font-editorial-serif text-base sm:text-lg text-[#525252] leading-relaxed">
            Six cohesive fabric edits organised by material weight, drapery fall, and room performance — drawn directly from our live Mumbai showroom archive.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('finder')}
            className="inline-flex items-center gap-2 bg-[#171717] text-white px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Launch Fabric Finder</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('booking')}
            className="inline-flex items-center gap-2 border border-[#171717] text-[#171717] px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase hover:bg-[#F5F4F1] cursor-pointer"
          >
            <span>Book Free Home Visit</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {CURATED_COLLECTIONS.map((col) => {
          const matching = availableFabrics.filter((f) =>
            matchesCollectionTag(f, col.slug)
          );
          const minPrice =
            matching.length > 0
              ? Math.min(...matching.map((f) => f.pricePerMetre))
              : null;

          return (
            <article
              key={col.id}
              className="group bg-white border border-[#D8D6D1] flex flex-col justify-between transition-colors hover:border-[#171717]"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onBrowseCollection(col.slug)}
                  className="block w-full aspect-[4/3] overflow-hidden bg-[#F5F4F1] border-b border-[#D8D6D1] cursor-pointer"
                >
                  <img
                    src={col.coverImage}
                    alt={col.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </button>
                <div className="p-6 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.08em] text-[#6D6A65]">
                    <span>{col.kicker}</span>
                    <span>{matching.length} fabrics</span>
                  </div>
                  <h2 className="font-serif text-2xl font-normal text-[#171717]">
                    {col.title}
                  </h2>
                  <p className="text-xs text-[#52504D] leading-relaxed">
                    {col.description}
                  </p>
                  <p className="text-[11px] text-[#6D6A65] pt-1">
                    Ideal for: <span className="text-[#171717]">{col.idealFor}</span>
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-[#D8D6D1] bg-[#F5F4F1] flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-[#52504D]">
                  {minPrice ? `From ${formatINR(minPrice)}/m` : 'Live showroom edit'}
                </span>
                <button
                  type="button"
                  onClick={() => onBrowseCollection(col.slug)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] hover:underline underline-offset-4 cursor-pointer"
                >
                  <span>Explore Fabrics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. FOR YOUR HOME PAGE (Room-by-Room Inspiration & Guides)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface ForYourHomePageProps {
  fabrics: Fabric[];
  onBrowseWithFilters: (partial: Partial<CollectionFilters>) => void;
  onSelectFabric: (id: string) => void;
  onNavigate: (route: PageRoute) => void;
}

interface RoomEditorialGuide {
  id: string;
  roomLabel: string;
  headline: string;
  summary: string;
  photo: string;
  guidance: string[];
  filterPreset: Partial<CollectionFilters>;
  matchPredicate: (f: Fabric) => boolean;
}

const ROOM_GUIDES: RoomEditorialGuide[] = [
  {
    id: 'living',
    roomLabel: 'Living Room & Lounge',
    headline: 'Layered light, breathable flax, and tactile seating.',
    summary:
      'Pair daytime translucent sheers with wide-width linen drapes and high-rub bouclé or chenille upholstery that stands up to daily family gathering.',
    photo: MEDIA_ASSETS.spaceLiving,
    guidance: [
      'Double-track curtains: cotton or voile sheer behind heavy Belgian linen.',
      'Sofa seating: prioritise 40,000+ Martindale abrasion weaves or structured bouclé.',
    ],
    filterPreset: { usage: 'all', collectionTag: 'quiet-linen' },
    matchPredicate: (f) =>
      f.rooms.includes('living') || f.material === 'linen' || f.material === 'boucle',
  },
  {
    id: 'bedroom',
    roomLabel: 'Bedroom Sanctuary',
    headline: 'Restful shade, quiet acoustics, and soft tactile warmth.',
    summary:
      'Control early-morning glare and street noise with triple-weave dimout weaves, rich cut-pile velvets, and plush padded headboard textiles.',
    photo: MEDIA_ASSETS.spaceBedroom,
    guidance: [
      'Blackout or dimout drapery for deep evening rest and cooler interiors.',
      'Velvet or brushed suede headboards and accent benches for layered softness.',
    ],
    filterPreset: { collectionTag: 'bedroom-sanctuary' },
    matchPredicate: (f) =>
      f.rooms.includes('bedroom') ||
      f.opacity === 'blackout' ||
      f.opacity === 'dimout' ||
      f.material === 'velvet',
  },
  {
    id: 'dining',
    roomLabel: 'Dining Space',
    headline: 'Crisp tailored drapes and wipe-clean chair upholstery.',
    summary:
      'Balance upright dining comfort with durable twills, tight basketweaves, and easy-care performance suedes or breathable leatherettes.',
    photo: MEDIA_ASSETS.spaceDining,
    guidance: [
      'Stain-forgiving high-rub textiles on dining chair seats and backs.',
      'Clean-hanging herringbone or jacquard panels flanking garden or terrace doors.',
    ],
    filterPreset: { usage: 'upholstery', performance: 'easy-care' },
    matchPredicate: (f) =>
      f.rooms.includes('dining') ||
      f.easyCare ||
      f.weave === 'herringbone' ||
      f.weave === 'twill',
  },
  {
    id: 'study',
    roomLabel: 'Balcony, Terrace & Home Study',
    headline: 'Glare diffusion and architectural clarity all day.',
    summary:
      'Soften harsh afternoon sun across glass sliders while keeping daylight open for focus, reading, and plant-filled corners.',
    photo: MEDIA_ASSETS.render3dCurtainsSheer,
    guidance: [
      'Open-weave sheers and linen blends reduce screen glare without darkening.',
      'Easy-care structured cottons or suedes for reading armchairs and window benches.',
    ],
    filterPreset: { usage: 'sheers' },
    matchPredicate: (f) =>
      f.opacity === 'sheer' || f.rooms.includes('study') || f.material === 'sheer',
  },
];

export function ForYourHomePage({
  fabrics,
  onBrowseWithFilters,
  onSelectFabric,
  onNavigate,
}: ForYourHomePageProps) {
  const available = fabrics.filter(isFabricAvailable);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-14 space-y-12">
      <header className="pb-8 border-b border-[#D6D6D3] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
            Room-by-Room Guide · ALFY HOMES
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
            For Your Home.
          </h1>
          <p className="mt-3 font-editorial-serif text-base sm:text-lg text-[#525252] leading-relaxed">
            Explore how ALFY HOMES fabrics behave in each room — then inspect selected swatches at home or organise your bag room by room.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('booking')}
          className="inline-flex items-center gap-2 bg-[#171717] text-white px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase cursor-pointer shrink-0"
        >
          <SwatchBook className="w-3.5 h-3.5" />
          <span>Book Free Home Visit</span>
        </button>
      </header>

      <div className="space-y-14">
        {ROOM_GUIDES.map((guide, index) => {
          const picks = available.filter(guide.matchPredicate).slice(0, 3);
          const imageLeft = index % 2 === 0;

          return (
            <section
              key={guide.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-12 border-b border-[#D8D6D1] last:border-b-0"
            >
              <div
                className={`lg:col-span-6 ${
                  imageLeft ? 'lg:order-1' : 'lg:order-2'
                }`}
              >
                <div className="aspect-[16/11] overflow-hidden border border-[#D8D6D1] bg-[#F5F4F1]">
                  <img
                    src={guide.photo}
                    alt={guide.roomLabel}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div
                className={`lg:col-span-6 space-y-4 ${
                  imageLeft ? 'lg:order-2' : 'lg:order-1'
                }`}
              >
                <p className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#6D6A65]">
                  {guide.roomLabel}
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#171717] leading-tight">
                  {guide.headline}
                </h2>
                <p className="text-sm text-[#52504D] leading-relaxed">
                  {guide.summary}
                </p>

                <ul className="space-y-2 pt-1">
                  {guide.guidance.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-2.5 text-xs text-[#171717]"
                    >
                      <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#A7957E]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>

                {picks.length > 0 && (
                  <div className="pt-2">
                    <p className="text-[10.5px] font-mono tracking-[0.12em] uppercase text-[#6D6A65] mb-2">
                      Recommended From Live Stock
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {picks.map((fab) => (
                        <button
                          key={fab.id}
                          type="button"
                          onClick={() => onSelectFabric(fab.id)}
                          className="p-2.5 bg-white border border-[#D8D6D1] hover:border-[#171717] text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                        >
                          <div className="w-9 h-9 shrink-0 border border-[#D8D6D1] overflow-hidden">
                            <FabricSwatch
                              hex={fab.variants[0].hex}
                              accentHex={fab.variants[0].accentHex}
                              weave={fab.weave}
                              opacity={fab.opacity}
                              view="flat"
                              photoUrl={fab.photoUrl}
                              className="w-full h-full"
                              label={fab.name}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#171717] truncate">
                              {fab.name}
                            </p>
                            <p className="font-mono text-[10.5px] text-[#6D6A65]">
                              {formatINR(fab.pricePerMetre)}/m
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onBrowseWithFilters(guide.filterPreset)}
                    className="inline-flex items-center gap-2 bg-[#171717] text-white px-5 py-2.5 text-xs font-medium cursor-pointer"
                  >
                    <span>Shop for {guide.roomLabel.split(' ')[0]}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('calculator')}
                    className="inline-flex items-center gap-2 border border-[#D8D6D1] hover:border-[#171717] text-[#171717] px-4 py-2.5 text-xs font-medium cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Estimate Metres</span>
                  </button>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. ABOUT ALFY HOMES PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface AboutPageProps {
  fabricCount: number;
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

export function AboutPage({
  fabricCount,
  onNavigate,
  onOpenGeneralEnquiry,
}: AboutPageProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-12 border-b border-[#D6D6D3]">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E]">
            About ALFY HOMES
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
            Bring Store at Your Home.
          </h1>
          <p className="text-sm sm:text-base text-[#52504D] leading-relaxed">
            Choosing curtain cloth or upholstery textile under showroom spotlights rarely matches how a fabric looks in your own home. Daylight direction, floor tones, and sofa scale change everything.
          </p>
          <p className="text-sm text-[#52504D] leading-relaxed">
            ALFY HOMES bridges effortless online textile discovery with complimentary at-home swatch consultations and precision on-site measurement visits — so every room across your residence receives thoughtfully matched textiles with zero guesswork.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('booking')}
              className="bg-[#171717] text-white px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase cursor-pointer"
            >
              Book Free Home Consultancy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="border border-[#171717] text-[#171717] px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase hover:bg-[#F5F4F1] cursor-pointer"
            >
              Browse {fabricCount} Fabrics
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] overflow-hidden border border-[#D8D6D1] bg-[#F5F4F1]">
            <img
              src={MEDIA_ASSETS.swatchConsultPhoto}
              alt="ALFY HOMES curated textile studio and swatch consultation kit"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#D8D6D1] p-6 space-y-2.5">
          <Layers className="w-5 h-5 text-[#171717]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#171717]">
            Curated Craft &amp; Weight
          </h2>
          <p className="text-xs text-[#52504D] leading-relaxed">
            Every fabric in our {fabricCount}-textile catalogue lists exact GSM weight, roll width, Martindale abrasion resistance, and honest light-control rating — no vague descriptions.
          </p>
        </div>

        <div className="bg-white border border-[#D8D6D1] p-6 space-y-2.5">
          <SwatchBook className="w-5 h-5 text-[#171717]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#171717]">
            Experience Before Cutting
          </h2>
          <p className="text-xs text-[#52504D] leading-relaxed">
            Order free postal cuttings or invite our specialists to bring swatches to your rooms, testing drape and texture beside your walls, flooring, and woodwork.
          </p>
        </div>

        <div className="bg-white border border-[#D8D6D1] p-6 space-y-2.5">
          <Ruler className="w-5 h-5 text-[#171717]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#171717]">
            Room-by-Room Precision
          </h2>
          <p className="text-xs text-[#52504D] leading-relaxed">
            From our adaptive Fabric Finder and yardage calculator to room-grouped project bags and complimentary site measurement visits, every step keeps multi-room homes organised.
          </p>
        </div>
      </section>

      <section className="bg-[#F5F4F1] border border-[#D8D6D1] p-7 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-8 space-y-2.5">
          <p className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#6D6A65] inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>Mumbai Studio &amp; At-Home Coverage</span>
          </p>
          <h2 className="font-serif text-3xl text-[#171717]">
            Need personal textile guidance?
          </h2>
          <p className="text-sm text-[#52504D] leading-relaxed">
            Working with an architect, renovating a single lounge, or dressing an entire residence? Share your requirements directly with our showroom team.
          </p>
        </div>
        <div className="md:col-span-4 flex flex-col sm:flex-row md:flex-col gap-3">
          <button
            type="button"
            onClick={onOpenGeneralEnquiry}
            className="inline-flex items-center justify-center gap-2 bg-[#171717] text-white px-5 py-3 text-xs font-medium cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Send Studio Enquiry</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('faqs')}
            className="inline-flex items-center justify-center border border-[#171717] bg-white text-[#171717] px-5 py-3 text-xs font-medium cursor-pointer"
          >
            Read Customer FAQs
          </button>
        </div>
      </section>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 4. FAQS PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface FaqsPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

const FAQ_ITEMS: { category: string; q: string; a: string }[] = [
  {
    category: 'Swatches & Home Visits',
    q: 'Are postal fabric swatches and at-home consultations genuinely free?',
    a: 'Yes. Postal swatch packs for selected fabrics and complimentary at-home swatch or measurement visits within serviceable PIN codes carry zero consultation or cutting charges.',
  },
  {
    category: 'Swatches & Home Visits',
    q: 'Can I book swatches and window or furniture measurements in the same visit?',
    a: 'Yes. On the Consultancy page, choose "Swatches + Measurement Together" so our textile specialist arrives with your selected sample cuttings and measuring equipment in one appointment.',
  },
  {
    category: 'Fabric Specifications & Rolls',
    q: 'What is the difference between 140 cm standard width and 280–300 cm wide-width rolls?',
    a: 'Standard 140 cm upholstery rolls work smoothly for sofas, chairs, and narrow panels. Wide-width 280–300 cm drapery and sheer rolls can be turned sideways (railroaded) for tall ceiling-to-floor curtains without vertical seams.',
  },
  {
    category: 'Fabric Specifications & Rolls',
    q: 'How is Martindale abrasion resistance helpful for sofas and dining chairs?',
    a: 'Martindale cycles measure rub durability. We recommend 25,000+ cycles for light accent chairs and headboards, and 40,000+ cycles for everyday family sofas, sectionals, and dining seating.',
  },
  {
    category: 'Yardage & Ordering',
    q: 'How accurate is the online Metre Calculator?',
    a: 'Our Metre Calculator accounts for your track width, drop height, pleat fullness ratio (such as 2.2x or 2.5x gather), and roll width to give an accurate yardage estimate before placing your room-wise order.',
  },
  {
    category: 'Yardage & Ordering',
    q: 'How does payment and dispatch work after I confirm a room-wise order?',
    a: 'Once you place your room-wise project order, our studio confirms continuous roll availability from Mumbai stock, verifies any stitching or lining notes with you via WhatsApp, phone, or email, and shares the final invoice prior to cutting and dispatch.',
  },
  {
    category: 'Care & Maintenance',
    q: 'Should washed linens and velvet drapes be machine washed or dry cleaned?',
    a: 'Each product page displays clear fabric care instructions. Many easy-care cottons, blended linens, and performance suedes support gentle cold cycles, while heavy cut-pile velvets, silk jacquards, and embroidered panels should be professionally dry-cleaned to preserve lustre and drape.',
  },
];

export function FaqsPage({ onNavigate, onOpenGeneralEnquiry }: FaqsPageProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-10">
      <header className="pb-6 border-b border-[#D6D6D3]">
        <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
          Help &amp; Guidance
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
          Frequently Asked Questions.
        </h1>
        <p className="mt-3 text-sm text-[#52504D] leading-relaxed">
          Clear answers on home swatch visits, roll widths, Martindale ratings, yardage calculations, and fabric care.
        </p>
      </header>

      <div className="border-t border-[#D8D6D1] divide-y divide-[#D8D6D1] bg-white border-x border-b">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 sm:px-6 py-4.5 text-left flex items-center justify-between gap-4 hover:bg-[#F5F4F1] transition-colors cursor-pointer"
              >
                <div>
                  <span className="block text-[10px] font-mono tracking-[0.12em] uppercase text-[#6D6A65]">
                    {item.category}
                  </span>
                  <span className="font-serif text-lg sm:text-xl text-[#171717] mt-0.5 block">
                    {item.q}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0 text-[#171717]" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#6D6A65]" />
                )}
              </button>
              {isOpen && (
                <div className="px-5 sm:px-6 pb-5 text-sm text-[#52504D] leading-relaxed border-t border-[#D8D6D1]/60 pt-3 bg-[#F5F4F1]/60">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-6 bg-[#F5F4F1] border border-[#D8D6D1] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl text-[#171717]">
            Still deciding between fabrics?
          </h2>
          <p className="text-xs text-[#52504D] mt-1">
            Try our interactive Fabric Finder or write directly to our Mumbai textile desk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('finder')}
            className="bg-[#171717] text-white px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            Try Fabric Finder
          </button>
          <button
            type="button"
            onClick={onOpenGeneralEnquiry}
            className="border border-[#171717] bg-white text-[#171717] px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            Ask Our Studio
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 5. POLICIES PAGE (Shipping, Returns, Privacy, Terms)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface PoliciesPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

type PolicySectionKey = 'shipping' | 'returns' | 'privacy' | 'terms';

export function PoliciesPage({
  onNavigate,
  onOpenGeneralEnquiry,
}: PoliciesPageProps) {
  const [activeTab, setActiveTab] = useState<PolicySectionKey>('shipping');

  const TABS: { id: PolicySectionKey; label: string }[] = [
    { id: 'shipping', label: 'Shipping & Delivery' },
    { id: 'returns', label: 'Returns & Cut-Length Terms' },
    { id: 'privacy', label: 'Privacy & Data' },
    { id: 'terms', label: 'Terms of Service' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-8">
      <header className="pb-6 border-b border-[#D6D6D3]">
        <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
          Store Policies · ALFY HOMES
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
          Shipping, Returns &amp; Studio Policies.
        </h1>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-[#D8D6D1] pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#171717] text-white border-[#171717]'
                : 'bg-white text-[#52504D] border-[#D8D6D1] hover:border-[#171717]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <article className="bg-white border border-[#D8D6D1] p-6 sm:p-9 space-y-4 text-sm text-[#52504D] leading-relaxed">
        {activeTab === 'shipping' && (
          <>
            <h2 className="font-serif text-2xl text-[#171717]">
              Shipping &amp; Swatch Dispatch
            </h2>
            <p>
              <strong>Free Physical Swatches:</strong> Requested 12 × 12 cm cloth cuttings are prepared at our Mumbai studio and dispatched via courier within 1–2 working days.
            </p>
            <p>
              <strong>Cut-Length Rolls:</strong> Continuous fabric metres allocated against room-wise orders are quality-checked for dye-lot consistency on our inspection table and packed in moisture-resistant protective wrapping before dispatch.
            </p>
            <p>
              <strong>At-Home Visits:</strong> Swatch consultation and site measurement slots are available across eligible Mumbai &amp; NCR PIN codes, checked live during booking.
            </p>
          </>
        )}

        {activeTab === 'returns' && (
          <>
            <h2 className="font-serif text-2xl text-[#171717]">
              Returns &amp; Custom-Cut Policy
            </h2>
            <p>
              Because fabrics are cut precisely to your project&apos;s continuous room yardage once stock allocation is confirmed, cut lengths are non-returnable unless a textile defect, shade mismatch against the approved cutting, or incorrect width/quantity is reported within 7 days of delivery.
            </p>
            <p>
              To eliminate screen-calibration uncertainty before cutting, we strongly recommend ordering complimentary postal swatches or booking an at-home swatch viewing first.
            </p>
          </>
        )}

        {activeTab === 'privacy' && (
          <>
            <h2 className="font-serif text-2xl text-[#171717]">
              Privacy &amp; Customer Project Data
            </h2>
            <p>
              Contact details, delivery addresses, room selections, and consultation records submitted through ALFY HOMES are stored securely in our studio database solely to fulfil swatch requests, schedule home visits, prepare room-wise orders, and keep your signed-in wishlist and project cart accessible across sessions.
            </p>
            <p>
              We do not sell or share customer details with third-party marketers. Authorized studio staff view enquiry records solely for order and consultation service delivery.
            </p>
          </>
        )}

        {activeTab === 'terms' && (
          <>
            <h2 className="font-serif text-2xl text-[#171717]">
              Terms of Studio Service
            </h2>
            <p>
              Catalogue prices are listed per linear metre in INR (inclusive of textile rate; stitching, curtain hardware, and lining are quoted separately upon request). Minor dye-lot variation between natural linen or dyed cotton batches is an authentic characteristic of woven furnishing cloth; all rooms in an order are cut from the same batch wherever available.
            </p>
            <p>
              Consultations remain complimentary with zero purchase obligation, subject to serviceable PIN codes and open studio calendar slots.
            </p>
          </>
        )}
      </article>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('booking')}
          className="text-xs font-medium text-[#171717] underline underline-offset-4 cursor-pointer"
        >
          Book Free Home Swatch Visit &rarr;
        </button>
        <button
          type="button"
          onClick={onOpenGeneralEnquiry}
          className="border border-[#D8D6D1] bg-white px-4 py-2 text-xs text-[#171717] hover:border-[#171717] cursor-pointer"
        >
          Contact Studio Desk
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 6. WISHLIST / SAVED FABRICS PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface WishlistPageProps {
  wishlistFabrics: Fabric[];
  onToggleWishlist: (id: string) => void;
  onSelectFabric: (id: string) => void;
  onRequestRoomAdd: (
    fabric: Fabric,
    variantId?: string,
    defaultMode?: CartItemMode
  ) => void;
  onNavigate: (route: PageRoute) => void;
}

export function WishlistPage({
  wishlistFabrics,
  onToggleWishlist,
  onSelectFabric,
  onRequestRoomAdd,
  onNavigate,
}: WishlistPageProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-8">
      <header className="pb-6 border-b border-[#D6D6D3] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-1.5">
            Saved Textile Shortlist
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
            Saved Fabrics ({wishlistFabrics.length})
          </h1>
        </div>

        {wishlistFabrics.length > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('booking')}
            className="inline-flex items-center gap-2 bg-[#171717] text-white px-5 py-3 text-xs font-medium cursor-pointer"
          >
            <SwatchBook className="w-3.5 h-3.5" />
            <span>Bring these swatches to my home</span>
          </button>
        )}
      </header>

      {wishlistFabrics.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#D8D6D1] px-6 space-y-4">
          <Bookmark className="w-7 h-7 mx-auto text-[#A7957E]" strokeWidth={1.5} />
          <h2 className="font-serif text-3xl font-normal text-[#171717]">
            Your Saved Fabrics shortlist is empty.
          </h2>
          <p className="text-sm text-[#52504D] max-w-md mx-auto">
            Bookmark any curtain, sheer, or upholstery fabric while browsing so you can compare weaves side by side or bring them to an at-home consultation.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="bg-[#171717] text-white px-5 py-3 text-xs font-medium cursor-pointer"
            >
              Browse Fabrics
            </button>
            <button
              type="button"
              onClick={() => onNavigate('finder')}
              className="border border-[#171717] text-[#171717] px-5 py-3 text-xs font-medium cursor-pointer"
            >
              Use Fabric Finder
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistFabrics.map((fabric) => {
            const primary = fabric.variants[0];
            return (
              <article
                key={fabric.id}
                className="bg-white border border-[#D8D6D1] flex flex-col justify-between"
              >
                <div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => onSelectFabric(fabric.id)}
                      className="block w-full aspect-[4/3] overflow-hidden border-b border-[#D8D6D1] cursor-pointer"
                    >
                      <FabricSwatch
                        hex={primary.hex}
                        accentHex={primary.accentHex}
                        weave={fabric.weave}
                        opacity={fabric.opacity}
                        view="flat"
                        photoUrl={fabric.photoUrl}
                        className="w-full h-full"
                        label={fabric.name}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(fabric.id)}
                      aria-label={`Remove ${fabric.name} from saved fabrics`}
                      className="absolute top-3 right-3 w-8 h-8 bg-white/95 border border-[#D8D6D1] flex items-center justify-center text-[#171717] hover:border-[#171717] cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </div>

                  <div className="p-5 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectFabric(fabric.id)}
                        className="font-serif text-xl text-[#171717] hover:underline underline-offset-4 text-left cursor-pointer"
                      >
                        {fabric.name}
                      </button>
                      <span className="font-mono text-sm text-[#171717] shrink-0">
                        {formatINR(fabric.pricePerMetre)}/m
                      </span>
                    </div>
                    <p className="text-xs text-[#6D6A65]">
                      {MATERIAL_LABELS[fabric.material]} · {fabric.widthCm} cm ·{' '}
                      {fabric.gsm} gsm
                    </p>
                    <p className="text-xs text-[#52504D] line-clamp-2 pt-1">
                      {fabric.tagline}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#D8D6D1] bg-[#F5F4F1] grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onRequestRoomAdd(
                        fabric,
                        primary.id,
                        fabric.opacity === 'sheer' || fabric.material === 'sheer'
                          ? 'sheers'
                          : fabric.use === 'upholstery'
                            ? 'upholstery'
                            : 'curtains'
                      )
                    }
                    className="inline-flex items-center justify-center gap-1 bg-[#171717] text-white py-2 text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add to Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestRoomAdd(fabric, primary.id, 'swatch')}
                    className="inline-flex items-center justify-center gap-1 border border-[#D8D6D1] bg-white hover:border-[#171717] text-[#171717] py-2 text-xs font-medium cursor-pointer"
                  >
                    <SwatchBook className="w-3 h-3" />
                    <span>Order Swatch</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
