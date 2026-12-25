import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  Ruler,
  ShoppingBag,
  SwatchBook,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  MATERIAL_LABELS,
  OPACITY_LABELS,
  formatINR,
  getRelatedFabrics,
} from '../data/fabrics';
import {
  filterGalleryByVariant,
  getFabricDetailsRows,
  getFabricHighlights,
  getPublicFabricDescription,
  resolveFabricGalleryPhotos,
} from '../lib/fabricCopy';
import { subscribeFabricPhotos } from '../lib/firestoreService';
import {
  buildLiningFieldsForCartOrOrder,
  isLiningEligibleFabric,
} from '../lib/lining';
import type {
  CartItemMode,
  ContactDetails,
  CurtainLiningChoice,
  CustomerSession,
  Fabric,
  FabricPhoto,
  LiningConfig,
} from '../types';
import { CurtainCalculatorSection } from './CurtainCalculatorSection';
import { CurtainLiningSelector } from './CurtainLiningSelector';
import { DirectOrderModal } from './DirectOrderModal';
import { FabricSwatch, type SwatchView } from './FabricSwatch';

interface FabricDetailPageProps {
  fabric: Fabric;
  allFabrics?: Fabric[];
  session?: CustomerSession | null;
  savedContact?: ContactDetails | null;
  existingRooms?: string[];
  isSaved?: boolean;
  onToggleSave?: (fabricId: string) => void;
  backLabel: string;
  onBack: () => void;
  onSelectFabric: (fabricId: string) => void;
  onAddToCart: (item: {
    room: string;
    fabric: Fabric;
    variantId: string;
    mode: CartItemMode;
    metres: number;
    note?: string;
    liningChoice?: CurtainLiningChoice;
    liningMetres?: number | null;
    liningPricePerMetre?: number;
    liningWidthCm?: number;
    liningStitchingCharge?: number;
  }) => void;
  onRequestRoomAdd?: (
    fabric: Fabric,
    variantId: string,
    defaultMode?: CartItemMode,
    initialLiningChoice?: CurtainLiningChoice
  ) => void;
  onBookConsultancy: (fabricId: string) => void;
  onCalculateMetres?: (fabricId: string) => void;
  wideCurtainMultiplier?: number;
  liningConfig?: LiningConfig;
  initialOrderMetres?: number | null;
  openOrderModalTrigger?: boolean;
  onOrderModalTriggerConsumed?: () => void;
  onSaveContact: (contact: ContactDetails) => void;
  onGoToCart: () => void;
}

const SWATCH_VIEWS: { id: SwatchView; label: string }[] = [
  { id: 'drape', label: 'Drape' },
  { id: 'flat', label: 'Flat' },
  { id: 'closeup', label: 'Close-Up' },
];

export function FabricDetailPage({
  fabric,
  allFabrics,
  session,
  savedContact,
  backLabel,
  onBack,
  onSelectFabric,
  onAddToCart,
  onRequestRoomAdd,
  onBookConsultancy,
  onCalculateMetres,
  wideCurtainMultiplier,
  liningConfig,
  initialOrderMetres,
  openOrderModalTrigger,
  onOrderModalTriggerConsumed,
  onSaveContact,
  onGoToCart,
}: FabricDetailPageProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(
    fabric.variants[0].id
  );
  const [subPhotos, setSubPhotos] = useState<FabricPhoto[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showAllPhotosOverride, setShowAllPhotosOverride] = useState(false);
  const [swatchView, setSwatchView] = useState<SwatchView>(
    fabric.use === 'upholstery' ? 'flat' : 'drape'
  );
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [liningChoice, setLiningChoice] = useState<CurtainLiningChoice>('none');
  const [localCalculatedMetres, setLocalCalculatedMetres] = useState<number | null>(
    null
  );
  const [secondaryNotice, setSecondaryNotice] = useState<string | null>(null);

  const touchStartXRef = useRef<number | null>(null);

  // Load multi-photo subcollection for this fabric
  useEffect(() => {
    setSubPhotos([]);
    const unsub = subscribeFabricPhotos(fabric.id, (photos) => {
      setSubPhotos(photos);
    });
    return () => unsub();
  }, [fabric.id]);

  // Reset UI state when navigating to a different fabric
  useEffect(() => {
    setSelectedVariantId(fabric.variants[0].id);
    setActivePhotoIndex(0);
    setShowAllPhotosOverride(false);
    setSwatchView(fabric.use === 'upholstery' ? 'flat' : 'drape');
    setZoomOpen(false);
    setZoomedIn(false);
    setOrderModalOpen(false);
    setLiningChoice('none');
    setLocalCalculatedMetres(null);
    setSecondaryNotice(null);
  }, [fabric]);

  // Auto-open quick order modal prefilled when returning from calculator "Use this quantity"
  useEffect(() => {
    if (!openOrderModalTrigger) return;
    setOrderModalOpen(true);
    onOrderModalTriggerConsumed?.();
  }, [openOrderModalTrigger, onOrderModalTriggerConsumed]);

  // Keyboard close for zoom lightbox
  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setZoomedIn(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomOpen]);

  // Dynamic Product JSON-LD SEO
  useEffect(() => {
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? '';
    const desc = getPublicFabricDescription(fabric);
    if (metaDesc && desc) {
      metaDesc.setAttribute('content', `${fabric.name} (${fabric.sku}): ${desc}`);
    }
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: fabric.name,
      sku: fabric.sku,
      description: desc || fabric.tagline,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: fabric.pricePerMetre,
        availability:
          fabric.stockStatus === 'unavailable' || fabric.available === false
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
    };
  }, [fabric]);

  const variant =
    fabric.variants.find((v) => v.id === selectedVariantId) ??
    fabric.variants[0];

  const allPhotos = useMemo(
    () => resolveFabricGalleryPhotos(fabric, subPhotos),
    [fabric, subPhotos]
  );

  const photoFilter = useMemo(
    () => filterGalleryByVariant(allPhotos, variant.id),
    [allPhotos, variant.id]
  );

  const displayedPhotos = useMemo(() => {
    if (allPhotos.length === 0) return [];
    if (showAllPhotosOverride || !photoFilter.hasAnyVariantLinks) {
      return allPhotos;
    }
    if (photoFilter.variantPhotos.length > 0) {
      return photoFilter.variantPhotos;
    }
    // Selected colour has no linked photos — show general photos as fallback (clearly labelled)
    return photoFilter.generalPhotos;
  }, [allPhotos, photoFilter, showAllPhotosOverride]);

  const safePhotoIdx =
    displayedPhotos.length > 0
      ? Math.min(activePhotoIndex, displayedPhotos.length - 1)
      : 0;
  const activePhoto = displayedPhotos[safePhotoIdx] ?? null;

  const stockText =
    fabric.stockStatus === 'unavailable' || fabric.available === false
      ? 'Currently unavailable'
      : fabric.stockStatus === 'made-to-order'
        ? `Made to order · ${variant.stockMetres} m allocation`
        : fabric.stockStatus === 'low-stock'
          ? `Low stock · ${variant.stockMetres} m left`
          : `In stock · ${variant.stockMetres} m available`;

  const descriptionText = useMemo(
    () => getPublicFabricDescription(fabric),
    [fabric]
  );
  const highlights = useMemo(() => getFabricHighlights(fabric), [fabric]);
  const detailsRows = useMemo(
    () => getFabricDetailsRows(fabric, variant.name),
    [fabric, variant.name]
  );
  const related = getRelatedFabrics(fabric, 4, allFabrics);
  const isCurtainFabric =
    fabric.use === 'curtains' ||
    fabric.use === 'both' ||
    fabric.opacity === 'sheer' ||
    fabric.material === 'sheer' ||
    Boolean(
      fabric.applications?.some((app) => app === 'curtains' || app === 'sheers')
    );
  const isLiningEligible = isLiningEligibleFabric(fabric, 'curtains');

  const stepPhoto = (delta: -1 | 1) => {
    if (displayedPhotos.length <= 1) return;
    setActivePhotoIndex(
      (prev) => (prev + delta + displayedPhotos.length) % displayedPhotos.length
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX;
    touchStartXRef.current = null;
    if (startX === null || endX === undefined) return;
    const diff = endX - startX;
    if (Math.abs(diff) > 45) {
      stepPhoto(diff < 0 ? 1 : -1);
    }
  };

  const handleVariantSelect = (nextVariantId: string) => {
    setSelectedVariantId(nextVariantId);
    setActivePhotoIndex(0);
    setShowAllPhotosOverride(false);
    setSecondaryNotice(null);
  };

  const handleOrderSwatch = () => {
    if (onRequestRoomAdd) {
      onRequestRoomAdd(fabric, variant.id, 'swatch');
      return;
    }
    onAddToCart({
      room: 'Swatch Sample',
      fabric,
      variantId: variant.id,
      mode: 'swatch',
      metres: 0,
    });
    setSecondaryNotice(`Swatch (${variant.name}) added to cart`);
  };

  const handleAddToRoom = () => {
    if (onRequestRoomAdd) {
      onRequestRoomAdd(
        fabric,
        variant.id,
        undefined,
        isLiningEligible ? liningChoice : undefined
      );
      return;
    }
    const defaultMode: CartItemMode =
      fabric.opacity === 'sheer' || fabric.material === 'sheer'
        ? 'sheers'
        : fabric.use === 'upholstery'
          ? 'upholstery'
          : 'curtains';
    const liningFields = isLiningEligible
      ? buildLiningFieldsForCartOrOrder(liningChoice, liningConfig)
      : {};
    onAddToCart({
      room: 'Living Room',
      fabric,
      variantId: variant.id,
      mode: defaultMode,
      metres: 5,
      ...liningFields,
    });
    setSecondaryNotice(`Added to Living Room in cart`);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-8 pb-24 lg:pb-20">
      {/* Back link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs text-[#5C5852] hover:text-[#2B2B2B] mb-5 cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{backLabel}</span>
      </button>

      {/* Main grid: single column on mobile, 2 columns on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* 1. Large Photos with Zoom & Colour Choices */}
        <section className="lg:col-span-7 space-y-3.5">
          {/* Primary photo stage (supports mobile swipe & tap to zoom) */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onClick={() => setZoomOpen(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setZoomOpen(true);
              }
            }}
            aria-label="Tap to zoom fabric photo"
            className="relative aspect-[4/4] sm:aspect-[5/4] w-full bg-[#FBF8F3] border border-[#D9D1C4] overflow-hidden cursor-zoom-in select-none group"
          >
            {activePhoto ? (
              <img
                src={activePhoto.url}
                alt={activePhoto.caption || `${fabric.name} — ${variant.name}`}
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <FabricSwatch
                hex={variant.hex}
                accentHex={variant.accentHex}
                weave={fabric.weave}
                opacity={fabric.opacity}
                view={swatchView}
                className="w-full h-full"
                label={`${fabric.name} — ${variant.name}`}
              />
            )}

            {/* Illustrative room image label when applicable */}
            {activePhoto?.isIllustrative && (
              <span className="absolute top-3 left-3 bg-[#2B2B2B]/90 text-[#F7F2EA] px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.12em]">
                Illustrative room image
              </span>
            )}

            {/* Zoom hint button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomOpen(true);
              }}
              aria-label="Zoom photo"
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 bg-[#FBF8F3]/95 border border-[#D9D1C4] hover:border-[#2B2B2B] text-[#2B2B2B] px-2.5 py-1.5 text-[10.5px] font-mono uppercase tracking-[0.08em] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom</span>
            </button>

            {/* Photo counter for multi-photo galleries */}
            {displayedPhotos.length > 1 && (
              <span className="absolute bottom-3 left-3 bg-[#FBF8F3]/95 text-[#2B2B2B] px-2 py-1 text-[10.5px] font-mono tabular-nums">
                {safePhotoIdx + 1} / {displayedPhotos.length}
              </span>
            )}

            {/* Desktop prev/next arrows */}
            {displayedPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stepPhoto(-1);
                  }}
                  aria-label="Previous photo"
                  className="hidden sm:flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FBF8F3]/95 hover:bg-[#FBF8F3] border border-[#D9D1C4] text-[#2B2B2B] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stepPhoto(1);
                  }}
                  aria-label="Next photo"
                  className="hidden sm:flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-[#FBF8F3]/95 hover:bg-[#FBF8F3] border border-[#D9D1C4] text-[#2B2B2B] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Missing colour-linked photo notice */}
          {photoFilter.missingForVariant && !showAllPhotosOverride && (
            <div className="bg-[#DDE2D5] border border-[#C6CEBC] px-3.5 py-2.5 text-xs text-[#2B2B2B] flex flex-wrap items-center justify-between gap-2">
              <span>
                No photos linked to <strong>{variant.name}</strong> yet
                {photoFilter.generalPhotos.length > 0
                  ? ' — showing general fabric photos.'
                  : '.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAllPhotosOverride(true);
                  setActivePhotoIndex(0);
                }}
                className="text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 font-medium cursor-pointer shrink-0"
              >
                Show all photos ({allPhotos.length})
              </button>
            </div>
          )}

          {/* Thumbnails */}
          {displayedPhotos.length > 0 ? (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {displayedPhotos.map((photo, idx) => {
                const active = idx === safePhotoIdx;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={photo.caption || `View photo ${idx + 1}`}
                    aria-pressed={active}
                    className={`relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 border overflow-hidden cursor-pointer transition-colors ${
                      active
                        ? 'border-[#B08D57] ring-1 ring-[#B08D57]'
                        : 'border-[#D9D1C4] hover:border-[#2B2B2B]'
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `Thumbnail ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {photo.isIllustrative && (
                      <span className="sr-only">Illustrative room image</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {SWATCH_VIEWS.map((sv) => {
                const active = swatchView === sv.id;
                return (
                  <button
                    key={sv.id}
                    type="button"
                    onClick={() => setSwatchView(sv.id)}
                    className={`flex items-center gap-2 p-2 border text-left cursor-pointer ${
                      active
                        ? 'border-[#B08D57] bg-[#FBF8F3]'
                        : 'border-[#D9D1C4] bg-[#F7F2EA] hover:border-[#2B2B2B]'
                    }`}
                  >
                    <FabricSwatch
                      hex={variant.hex}
                      accentHex={variant.accentHex}
                      weave={fabric.weave}
                      opacity={fabric.opacity}
                      view={sv.id}
                      className="w-10 h-10 shrink-0 border border-[#2B2B2B]/15"
                    />
                    <span className="text-xs text-[#2B2B2B] truncate">
                      {sv.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Colour Choices right beneath gallery */}
          <div className="pt-2">
            <div className="flex items-baseline justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#5C5852]">
                Colour
              </span>
              <span className="text-sm font-medium text-[#2B2B2B]">
                {variant.name}
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {fabric.variants.map((v) => {
                const active = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVariantSelect(v.id)}
                    aria-label={`Select colour ${v.name}`}
                    aria-pressed={active}
                    className="group flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <span
                      className={`w-11 h-11 p-0.5 border transition-colors ${
                        active
                          ? 'border-[#B08D57] ring-1 ring-[#B08D57]'
                          : 'border-[#D9D1C4] group-hover:border-[#2B2B2B]'
                      }`}
                    >
                      <span
                        className="block w-full h-full"
                        style={{ backgroundColor: v.hex }}
                      />
                    </span>
                    <span
                      className={`text-[10.5px] max-w-[68px] text-center leading-tight truncate ${
                        active
                          ? 'text-[#2B2B2B] font-semibold'
                          : 'text-[#5C5852]'
                      }`}
                    >
                      {v.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column (flows directly below gallery on mobile in exact order) */}
        <div className="lg:col-span-5 space-y-6">
          {/* 2. Name, Code, Price per metre & Stock */}
          <section className="pb-5 border-b border-[#B08D57]/55">
            <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5C5852]">
              {fabric.sku} · {MATERIAL_LABELS[fabric.material]} ·{' '}
              {OPACITY_LABELS[fabric.opacity]}
              {fabric.isSample ? ' · Sample' : ''}
            </p>
            <h1 className="mt-1.5 font-display font-extrabold text-3xl sm:text-4xl text-[#2B2B2B] uppercase tracking-[-0.025em] leading-[1.04]">
              {fabric.name}
            </h1>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-medium tabular-nums text-[#2B2B2B]">
                {formatINR(fabric.pricePerMetre)}
                <span className="text-xs font-sans font-normal text-[#5C5852]">
                  {' '}
                  / {fabric.sellingUnit ?? 'metre'}
                </span>
              </p>
              <p className="text-xs font-mono text-[#5C5852]">{stockText}</p>
            </div>
          </section>

          {/* 3. Plain 2–3 line description (saved/approved data only) */}
          {descriptionText && (
            <p className="text-sm sm:text-[15px] text-[#3B3935] leading-relaxed">
              {descriptionText}
            </p>
          )}

          {/* Curtain lining option for eligible non-sheer curtain fabrics */}
          {isLiningEligible && (
            <CurtainLiningSelector
              fabric={fabric}
              category="curtains"
              liningConfig={liningConfig}
              value={liningChoice}
              onChange={setLiningChoice}
            />
          )}

          {/* 4. Two Main Buttons + Two Smaller Secondary Actions */}
          <section className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrderModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] py-3.5 px-5 text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Order fabric</span>
              </button>
              <button
                type="button"
                onClick={() => onBookConsultancy(fabric.id)}
                className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] text-[#2B2B2B] py-3.5 px-5 text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4" />
                <span>Book consultancy</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
              <button
                type="button"
                onClick={handleAddToRoom}
                className="inline-flex items-center gap-1.5 text-[#5C5852] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to room</span>
              </button>
              <button
                type="button"
                onClick={handleOrderSwatch}
                className="inline-flex items-center gap-1.5 text-[#5C5852] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
              >
                <SwatchBook className="w-3.5 h-3.5" />
                <span>Swatch first</span>
              </button>
              {isCurtainFabric && (
                <button
                  type="button"
                  onClick={() => {
                    const target = document.getElementById('how-much-fabric');
                    if (target) {
                      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    } else {
                      onCalculateMetres?.(fabric.id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-[#5C5852] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Calculate metres</span>
                </button>
              )}
            </div>

            {secondaryNotice && (
              <div className="flex items-center justify-between gap-2 bg-[#DDE2D5] border border-[#C6CEBC] px-3 py-2 text-xs text-[#2B2B2B]">
                <span>{secondaryNotice}</span>
                <button
                  type="button"
                  onClick={onGoToCart}
                  className="text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 font-medium cursor-pointer shrink-0"
                >
                  Open cart
                </button>
              </div>
            )}

            <p className="text-[11px] text-[#5C5852]">
              We will confirm price, stock and delivery before you pay. No online payment yet.
            </p>
          </section>

          {/* 5. Up to 3 Bold Highlights (Sage strip, strictly from saved data) */}
          {highlights.length > 0 && (
            <section className="p-4 bg-[#DDE2D5] border border-[#C6CEBC] space-y-2">
              {highlights.map((item) => (
                <p
                  key={item}
                  className="text-sm font-semibold text-[#2B2B2B] leading-snug"
                >
                  {item}
                </p>
              ))}
            </section>
          )}

          {/* 6. Clear Details Table (missing fields hidden) */}
          {detailsRows.length > 0 && (
            <section className="pt-5 border-t border-[#B08D57]/45">
              <h2 className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5C5852] mb-3">
                Details
              </h2>
              <dl className="divide-y divide-[#D9D1C4] border-t border-b border-[#D9D1C4] bg-[#FBF8F3] px-4">
                {detailsRows.map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 grid grid-cols-12 gap-3 text-xs sm:text-[13px]"
                  >
                    <dt className="col-span-5 text-[#5C5852]">{row.label}</dt>
                    <dd className="col-span-7 text-[#2B2B2B] font-medium text-right">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <p className="text-[11px] text-[#5C5852] leading-relaxed">
            Screen colours vary by display. Ask for a physical cutting or book a home visit to see this shade in your own room light.
          </p>
        </div>
      </div>

      {/* Reusable "How much fabric?" section on curtain fabric pages */}
      {isCurtainFabric && (
        <CurtainCalculatorSection
          selectedFabric={fabric}
          wideCurtainMultiplier={wideCurtainMultiplier}
          variant="fabric-page"
          sectionId="how-much-fabric"
          onUseQuantity={(metres) => {
            setLocalCalculatedMetres(metres);
            setOrderModalOpen(true);
          }}
          onBookMeasurement={() => onBookConsultancy(fabric.id)}
        />
      )}

      {/* Related Fabrics */}
      {related.length > 0 && (
        <section className="mt-16 pt-10 border-t border-[#B08D57]/55">
          <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#2B2B2B] uppercase tracking-[-0.02em] mb-6">
            You may also like
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFabric(item.id)}
                className="group text-left bg-[#FBF8F3] border border-[#D9D1C4] hover:border-[#B08D57] p-3 transition-colors cursor-pointer"
              >
                <div className="aspect-[4/5] w-full bg-[#F7F2EA] border border-[#D9D1C4] overflow-hidden">
                  {item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <FabricSwatch
                      hex={item.variants[0].hex}
                      accentHex={item.variants[0].accentHex}
                      weave={item.weave}
                      opacity={item.opacity}
                      view="drape"
                      className="w-full h-full"
                    />
                  )}
                </div>
                <p className="mt-2.5 text-sm font-medium text-[#2B2B2B] truncate">
                  {item.name}
                </p>
                <p className="text-xs font-mono text-[#5C5852] tabular-nums">
                  {formatINR(item.pricePerMetre)} / {item.sellingUnit ?? 'metre'}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed fabric photo"
          className="fixed inset-0 z-50 bg-black/95 flex flex-col"
          onClick={() => {
            setZoomOpen(false);
            setZoomedIn(false);
          }}
        >
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 text-white border-b border-white/15">
            <div className="min-w-0">
              <p className="text-xs font-mono uppercase tracking-[0.1em] truncate">
                {fabric.name} · {variant.name}
                {activePhoto?.isIllustrative ? ' · Illustrative room image' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomOpen(false);
                setZoomedIn(false);
              }}
              aria-label="Close zoom view"
              className="p-2 text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            className="flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {activePhoto ? (
              <img
                src={activePhoto.url}
                alt={activePhoto.caption || fabric.name}
                onClick={() => setZoomedIn((z) => !z)}
                className={`transition-transform duration-200 cursor-zoom-in ${
                  zoomedIn
                    ? 'scale-175 cursor-zoom-out max-w-none max-h-none'
                    : 'max-w-full max-h-[82vh] object-contain'
                }`}
              />
            ) : (
              <div
                onClick={() => setZoomedIn((z) => !z)}
                className={`w-[85vw] max-w-2xl aspect-square transition-transform duration-200 ${
                  zoomedIn ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              >
                <FabricSwatch
                  hex={variant.hex}
                  accentHex={variant.accentHex}
                  weave={fabric.weave}
                  opacity={fabric.opacity}
                  view="closeup"
                  className="w-full h-full"
                />
              </div>
            )}
          </div>
          {displayedPhotos.length > 1 && (
            <div
              className="flex items-center justify-center gap-4 py-3 text-white text-xs font-mono border-t border-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  stepPhoto(-1);
                  setZoomedIn(false);
                }}
                className="px-3 py-1.5 border border-white/25 hover:border-white cursor-pointer"
              >
                Previous
              </button>
              <span className="tabular-nums">
                {safePhotoIdx + 1} / {displayedPhotos.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  stepPhoto(1);
                  setZoomedIn(false);
                }}
                className="px-3 py-1.5 border border-white/25 hover:border-white cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Direct Single-Screen Order Fabric Modal */}
      <DirectOrderModal
        open={orderModalOpen}
        fabric={fabric}
        initialVariantId={variant.id}
        initialMetres={localCalculatedMetres ?? initialOrderMetres}
        initialLiningChoice={isLiningEligible ? liningChoice : 'none'}
        liningConfig={liningConfig}
        session={session}
        savedContact={savedContact}
        onClose={() => setOrderModalOpen(false)}
        onHelpMeMeasure={(id) => onBookConsultancy(id)}
        onSaveContact={onSaveContact}
      />
    </div>
  );
}
