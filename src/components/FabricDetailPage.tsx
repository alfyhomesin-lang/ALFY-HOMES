import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Maximize2,
  MessageSquare,
  SwatchBook,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  MATERIAL_LABELS,
  OPACITY_LABELS,
  USE_LABELS,
  formatINR,
  getRelatedFabrics,
} from '../data/fabrics';
import {
  FULLNESS_OPTIONS,
  calculateCurtainMetres,
  type LengthUnit,
} from '../lib/calculator';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { submitCustomerRequest } from '../lib/firestoreService';
import {
  PRESET_PROJECT_ROOMS,
  SELECT_LATER_ROOM,
  type CartItemMode,
  type ContactDetails,
  type CustomerRequestCategory,
  type CustomerSession,
  type Fabric,
  type PreferredContactMethod,
} from '../types';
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
  }) => void;
  onGoToCart: () => void;
}

const VIEWS: { id: SwatchView; label: string; hint: string }[] = [
  { id: 'drape', label: 'Natural Light Drape', hint: 'Soft vertical window folds' },
  { id: 'flat', label: 'Texture / Flat', hint: 'Full-bolt cloth view' },
  { id: 'closeup', label: 'Close-Up Weave', hint: 'Magnified yarn structure' },
];

export function FabricDetailPage({
  fabric,
  allFabrics,
  session,
  savedContact,
  existingRooms = [],
  isSaved = false,
  onToggleSave,
  backLabel,
  onBack,
  onSelectFabric,
  onAddToCart,
  onGoToCart,
}: FabricDetailPageProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(
    fabric.variants[0].id
  );
  const [view, setView] = useState<SwatchView>(
    fabric.use === 'upholstery' ? 'flat' : 'drape'
  );
  const [loupeActive, setLoupeActive] = useState(false);
  const [loupeOrigin, setLoupeOrigin] = useState({ x: 50, y: 50 });

  // Live metre calculator state
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [widthStr, setWidthStr] = useState('220');
  const [dropStr, setDropStr] = useState('250');
  const [fullness, setFullness] = useState<number>(
    fabric.opacity === 'sheer' ? 2.5 : 2.0
  );

  const roomOptions = useMemo(() => {
    const merged = new Set<string>();
    for (const r of existingRooms) {
      if (r.trim()) merged.add(r.trim());
    }
    for (const r of PRESET_PROJECT_ROOMS) {
      merged.add(r);
    }
    merged.add(SELECT_LATER_ROOM);
    return Array.from(merged);
  }, [existingRooms]);

  // Add to room cart state
  const [room, setRoom] = useState(
    existingRooms[0] ||
      (fabric.rooms.includes('bedroom') && !fabric.rooms.includes('living')
        ? 'Bedroom'
        : 'Living Room')
  );
  const [customRoom, setCustomRoom] = useState('');
  const [mode, setMode] = useState<CartItemMode>(
    fabric.opacity === 'sheer' || fabric.material === 'sheer'
      ? 'sheers'
      : fabric.use === 'upholstery'
        ? 'upholstery'
        : 'curtains'
  );
  const [manualMetres, setManualMetres] = useState('6');
  const [justAdded, setJustAdded] = useState<string | null>(null);

  // Product / custom requirement enquiry state
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [enqCategory, setEnqCategory] = useState<CustomerRequestCategory>(
    fabric.opacity === 'sheer'
      ? 'Sheer enquiry'
      : fabric.use === 'upholstery'
        ? 'Upholstery enquiry'
        : 'Product enquiry'
  );
  const [enqName, setEnqName] = useState(session?.name ?? savedContact?.name ?? '');
  const [enqPhone, setEnqPhone] = useState(
    session?.mobile ?? savedContact?.phone ?? ''
  );
  const [enqEmail, setEnqEmail] = useState('');
  const [enqMethod, setEnqMethod] = useState<PreferredContactMethod>('WhatsApp');
  const [enqBudget, setEnqBudget] = useState('');
  const [enqQuantity, setEnqQuantity] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqReceiptCode, setEnqReceiptCode] = useState<string | null>(null);

  const [zoomOpen, setZoomOpen] = useState(false);
  const [galleryMode, setGalleryMode] = useState<'swatch' | 'lifestyle'>('swatch');

  // Reset variant & defaults when switching fabrics
  useEffect(() => {
    setSelectedVariantId(fabric.variants[0].id);
    setView(fabric.use === 'upholstery' ? 'flat' : 'drape');
    setMode(
      fabric.opacity === 'sheer' || fabric.material === 'sheer'
        ? 'sheers'
        : fabric.use === 'upholstery'
          ? 'upholstery'
          : 'curtains'
    );
    setFullness(fabric.opacity === 'sheer' ? 2.5 : 2.0);
    setJustAdded(null);
    setGalleryMode('swatch');
    setZoomOpen(false);
    setLoupeActive(false);
    setEnqCategory(
      fabric.opacity === 'sheer'
        ? 'Sheer enquiry'
        : fabric.use === 'upholstery'
          ? 'Upholstery enquiry'
          : 'Product enquiry'
    );
    setEnqReceiptCode(null);
    setEnqError(null);
  }, [fabric]);

  // Dynamic Product JSON-LD structured data & meta description SEO
  useEffect(() => {
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') ?? '';
    if (metaDesc) {
      metaDesc.setAttribute(
        'content',
        `${fabric.name} (${fabric.sku}) — ${fabric.composition}, ${fabric.widthCm} cm width, ${formatINR(fabric.pricePerMetre)} per ${fabric.sellingUnit ?? 'metre'} at ALFY HOMES.`
      );
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'alfy-product-jsonld';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: fabric.name,
      sku: fabric.sku,
      description: `${fabric.tagline}. ${fabric.description}`,
      material: fabric.composition,
      brand: { '@type': 'Brand', name: 'ALFY HOMES' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: fabric.pricePerMetre,
        availability:
          fabric.stockStatus === 'unavailable'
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

  const calc = calculateCurtainMetres({
    width: parseFloat(widthStr) || 0,
    drop: parseFloat(dropStr) || 0,
    unit,
    fullness,
    fabricWidthCm: fabric.widthCm,
  });

  const isDraperyMode = mode === 'curtains' || mode === 'sheers';
  const effectiveMetres =
    mode === 'swatch'
      ? 0
      : isDraperyMode && calc.valid
        ? calc.recommendedMetres
        : Math.max(1, Math.ceil(parseFloat(manualMetres) || 1));

  const stockText =
    fabric.stockStatus === 'unavailable' || fabric.available === false
      ? 'Currently out of stock'
      : fabric.stockStatus === 'made-to-order'
        ? `Made to order · ${variant.stockMetres} m allocation (10-day lead time)`
        : fabric.stockStatus === 'low-stock'
          ? `Low stock · ${variant.stockMetres} m left on roll`
          : `In stock · ${variant.stockMetres} m on roll`;

  const related = getRelatedFabrics(fabric, 4, allFabrics);

  const handleUnitChange = (next: LengthUnit) => {
    if (next === unit) return;
    if (next === 'cm') {
      setWidthStr('220');
      setDropStr('250');
    } else if (next === 'in') {
      setWidthStr('86');
      setDropStr('98');
    } else {
      setWidthStr('7.2');
      setDropStr('8.2');
    }
    setUnit(next);
  };

  const handleAdd = (overrideMode?: CartItemMode) => {
    const chosenMode = overrideMode ?? mode;
    const chosenRoom =
      room === '__custom__'
        ? customRoom.trim() || 'Other Room'
        : room;
    const chosenDrapery = chosenMode === 'curtains' || chosenMode === 'sheers';
    const metresToAdd =
      chosenMode === 'swatch'
        ? 0
        : chosenDrapery && calc.valid
          ? calc.recommendedMetres
          : Math.max(1, Math.ceil(parseFloat(manualMetres) || 1));

    const note =
      chosenDrapery && calc.valid
        ? `${widthStr} × ${dropStr} ${unit}, ${fullness}× fullness (${calc.panels} panels)`
        : undefined;

    onAddToCart({
      room: chosenRoom,
      fabric,
      variantId: variant.id,
      mode: chosenMode,
      metres: metresToAdd,
      note,
    });

    setJustAdded(
      chosenMode === 'swatch'
        ? `Free swatch added to ${chosenRoom}`
        : `${metresToAdd} m (${chosenMode}) added to ${chosenRoom}`
    );
  };

  const handleEnquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (enqSubmitting) return;
    setEnqError(null);

    if (enqName.trim().length < 2) {
      setEnqError('Please enter your name.');
      return;
    }
    if (!isValidIndianMobile(enqPhone)) {
      setEnqError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (enqEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enqEmail.trim())) {
      setEnqError('Please enter a valid email address, or leave it blank.');
      return;
    }
    if (enqMethod === 'Email' && !enqEmail.trim()) {
      setEnqError('Please add an email address if you prefer reply by email.');
      return;
    }

    const chosenRoom =
      room === '__custom__' ? customRoom.trim() || 'Custom Space' : room;
    const qtyLabel =
      enqQuantity.trim() ||
      (effectiveMetres > 0 ? `~${effectiveMetres} m (${mode})` : undefined);

    setEnqSubmitting(true);
    try {
      const res = await submitCustomerRequest({
        category: enqCategory,
        customerName: enqName.trim(),
        phone: normalizeIndianMobile(enqPhone),
        email: enqEmail.trim() || undefined,
        preferredContactMethod: enqMethod,
        fabricId: fabric.id,
        fabricName: fabric.name,
        fabricSku: fabric.sku,
        variantName: variant.name,
        fabricPhotoUrl: fabric.photoUrl,
        preferredColour: variant.name,
        budget: enqBudget.trim() || undefined,
        requiredQuantity: qtyLabel,
        intendedApplication: `${chosenRoom} · ${mode}`,
        message:
          enqMessage.trim() ||
          `Enquiry regarding ${fabric.name} (${variant.name}, ${fabric.sku}) for ${chosenRoom}.`,
      });
      setEnqReceiptCode(res.requestCode);
      setEnqMessage('');
      setShowEnquiry(false);
    } catch (err) {
      setEnqError(
        err instanceof Error
          ? err.message
          : 'Could not send enquiry right now. Please try again.'
      );
    } finally {
      setEnqSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-10 pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#66635E] hover:text-[#111111] mb-7 py-1 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
        <span>{backLabel}</span>
      </button>

      {/* Asymmetric PDP Grid: Left ~60% Multi-View Zoom Stage, Right ~40% Architectural Order Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div
            onMouseMove={(e) => {
              if (!loupeActive) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setLoupeOrigin({ x, y });
            }}
            onClick={() => setLoupeActive((v) => !v)}
            className="relative aspect-[4/4.3] w-full bg-[#F6F5F2] border border-[#D6D6D3] overflow-hidden cursor-zoom-in"
          >
            <div
              className="w-full h-full transition-transform duration-300 ease-out"
              style={
                loupeActive
                  ? {
                      transform: 'scale(2.1)',
                      transformOrigin: `${loupeOrigin.x}% ${loupeOrigin.y}%`,
                    }
                  : undefined
              }
            >
              {galleryMode === 'lifestyle' && fabric.lifestylePhotoUrl ? (
                <img
                  src={fabric.lifestylePhotoUrl}
                  alt={`${fabric.name} styled interior view`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FabricSwatch
                  hex={variant.hex}
                  accentHex={variant.accentHex}
                  weave={fabric.weave}
                  opacity={fabric.opacity}
                  view={view}
                  photoUrl={fabric.photoUrl}
                  className="w-full h-full"
                  label={`${fabric.name} in ${variant.name} — ${view} view`}
                />
              )}
            </div>

            <div className="absolute bottom-3.5 right-3.5 flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLoupeActive((v) => !v);
                }}
                className={`border px-3 py-1.5 text-[10.5px] font-mono uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                  loupeActive
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                    : 'bg-[#FFFFFF]/95 text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                }`}
              >
                {loupeActive ? 'Exit Loupe' : 'Click to Zoom 2×'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomOpen(true);
                }}
                aria-label="Open full-screen weave inspection"
                className="inline-flex items-center gap-1.5 bg-[#FFFFFF]/95 border border-[#D6D6D3] hover:border-[#111111] text-[#111111] px-3 py-1.5 text-[10.5px] font-mono uppercase tracking-[0.1em] cursor-pointer transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Inspect</span>
              </button>
            </div>
          </div>

          {/* 4-View Architectural Thumbnails */}
          <div
            className={`mt-3.5 grid gap-2.5 ${
              fabric.lifestylePhotoUrl ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {VIEWS.map((v) => {
              const active = galleryMode === 'swatch' && view === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setGalleryMode('swatch');
                    setView(v.id);
                    setLoupeActive(false);
                  }}
                  className={`flex items-center gap-2.5 p-2 border text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#111111] bg-[#FFFFFF]'
                      : 'border-[#D6D6D3] bg-[#F6F5F2] hover:border-[#111111]'
                  }`}
                >
                  <FabricSwatch
                    hex={variant.hex}
                    accentHex={variant.accentHex}
                    weave={fabric.weave}
                    opacity={fabric.opacity}
                    view={v.id}
                    className="w-10 h-10 shrink-0 border border-black/10"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-[11px] leading-tight truncate ${
                        active ? 'text-[#111111] font-semibold' : 'text-[#525252]'
                      }`}
                    >
                      {v.label}
                    </p>
                    <p className="text-[10px] text-[#66635E] truncate hidden sm:block mt-0.5">
                      {v.hint}
                    </p>
                  </div>
                </button>
              );
            })}

            {fabric.lifestylePhotoUrl && (
              <button
                type="button"
                onClick={() => {
                  setGalleryMode('lifestyle');
                  setLoupeActive(false);
                }}
                className={`flex items-center gap-2.5 p-2 border text-left transition-colors cursor-pointer ${
                  galleryMode === 'lifestyle'
                    ? 'border-[#111111] bg-[#FFFFFF]'
                    : 'border-[#D6D6D3] bg-[#F6F5F2] hover:border-[#111111]'
                }`}
              >
                <img
                  src={fabric.lifestylePhotoUrl}
                  alt="Interior styling"
                  className="w-10 h-10 object-cover shrink-0 border border-black/10"
                />
                <div className="min-w-0">
                  <p className="text-[11px] leading-tight truncate text-[#111111] font-semibold">
                    Interior Scene
                  </p>
                  <p className="text-[10px] text-[#66635E] truncate hidden sm:block mt-0.5">
                    Room view
                  </p>
                </div>
              </button>
            )}
          </div>

          <p className="mt-4 text-xs text-[#66635E] leading-relaxed">
            Screen colours and weaves are illustrative — display calibration shifts tone. Order a complimentary physical cutting to judge shade and lustre in your natural room light.
          </p>
        </div>

        {/* Right Sticky Purchase, Specs & Calculator Column */}
        <div className="lg:col-span-5 space-y-7">
          <div className="pb-6 border-b border-[#D6D6D3]">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#A7957E]">
                  {fabric.sku} · {MATERIAL_LABELS[fabric.material]} ·{' '}
                  {OPACITY_LABELS[fabric.opacity]}
                </p>
                <h1 className="mt-2 font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
                  {fabric.name}
                </h1>
              </div>
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(fabric.id)}
                  aria-label={isSaved ? 'Remove from saved fabrics' : 'Save fabric'}
                  className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-medium cursor-pointer shrink-0 transition-colors ${
                    isSaved
                      ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                      : 'bg-[#FFFFFF] text-[#111111] border-[#D6D6D3] hover:border-[#111111]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}
            </div>
            <p className="mt-3 font-editorial-serif text-base sm:text-lg text-[#525252]">
              {fabric.tagline}
            </p>

            <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
              <p className="font-mono text-2xl font-medium tabular-nums text-[#111111]">
                {formatINR(fabric.pricePerMetre)}
                <span className="text-xs font-sans font-normal text-[#525252]">
                  {' '}
                  / {fabric.sellingUnit ?? 'metre'}
                </span>
              </p>
              <p className="text-xs font-mono text-[#66635E]">{stockText}</p>
            </div>
          </div>

          {/* Colour Variant Switcher */}
          <div>
            <div className="flex items-baseline justify-between mb-3">
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#66635E]">
                Selected Shade
              </span>
              <span className="text-sm font-medium text-[#111111]">
                {variant.name}
              </span>
            </div>
            <div className="flex flex-wrap gap-3">
              {fabric.variants.map((v) => {
                const active = v.id === variant.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setJustAdded(null);
                    }}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                    aria-label={`Select shade ${v.name}`}
                    aria-pressed={active}
                  >
                    <span
                      className={`w-12 h-12 p-0.5 border transition-colors ${
                        active
                          ? 'border-[#111111]'
                          : 'border-[#D6D6D3] group-hover:border-[#66635E]'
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
                          ? 'text-[#111111] font-semibold'
                          : 'text-[#66635E]'
                      }`}
                    >
                      {v.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-sm text-[#525252] leading-relaxed">
            {fabric.description}
          </p>

          {/* Architectural Technical Specifications Grid */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 py-5 border-y border-[#D6D6D3] text-sm">
            <div>
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Roll width
              </dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#111111]">
                {fabric.widthCm} cm
                {fabric.widthCm >= 260 ? ' (wide-width)' : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Weight
              </dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#111111]">
                {fabric.gsm} gsm
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Composition
              </dt>
              <dd className="mt-0.5 text-[#111111]">{fabric.composition}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Recommended use
              </dt>
              <dd className="mt-0.5 text-[#111111]">{USE_LABELS[fabric.use]}</dd>
            </div>
            <div>
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Opacity
              </dt>
              <dd className="mt-0.5 text-[#111111]">
                {OPACITY_LABELS[fabric.opacity]}
              </dd>
            </div>
            {fabric.technique && (
              <div>
                <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                  Finish / craft
                </dt>
                <dd className="mt-0.5 capitalize text-[#111111]">
                  {fabric.technique.replace('-', ' ')}
                  {fabric.pattern && fabric.pattern !== 'plain'
                    ? ` · ${fabric.pattern.replace('-', ' ')}`
                    : ''}
                </dd>
              </div>
            )}
            {fabric.martindale && (
              <div>
                <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                  Abrasion rub count
                </dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#111111]">
                  {fabric.martindale.toLocaleString('en-IN')} rubs
                </dd>
              </div>
            )}
            <div className="col-span-2">
              <dt className="text-[10.5px] font-mono uppercase tracking-[0.1em] text-[#66635E]">
                Wash &amp; Care
              </dt>
              <dd className="mt-0.5 text-[#525252] text-[13px]">
                {fabric.careNote}
              </dd>
            </div>
          </dl>

          {/* Live Curtain Metre Calculator */}
          <div className="bg-[#F6F5F2] border border-[#D6D6D3] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display font-bold text-lg uppercase text-[#111111]">
                  Live Metre Calculator
                </h2>
                <p className="text-xs text-[#525252] mt-0.5">
                  Calibrated to {fabric.widthCm} cm roll width
                </p>
              </div>
              <div className="inline-flex border border-[#D6D6D3] bg-[#FFFFFF] p-0.5">
                {(['cm', 'in', 'ft'] as LengthUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`px-2.5 py-1 text-xs font-mono cursor-pointer transition-colors ${
                      unit === u
                        ? 'bg-[#111111] text-[#FFFFFF]'
                        : 'text-[#525252] hover:text-[#111111]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="block text-xs text-[#525252] mb-1">
                  Window width ({unit})
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={widthStr}
                  onChange={(e) => setWidthStr(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm font-mono tabular-nums text-[#111111]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#525252] mb-1">
                  Finished drop ({unit})
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={dropStr}
                  onChange={(e) => setDropStr(e.target.value)}
                  className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm font-mono tabular-nums text-[#111111]"
                />
              </label>

              <label className="block col-span-2 sm:col-span-1">
                <span className="block text-xs text-[#525252] mb-1">Fullness</span>
                <select
                  value={fullness}
                  onChange={(e) => setFullness(parseFloat(e.target.value))}
                  className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-2.5 py-2 text-sm font-mono text-[#111111]"
                >
                  {FULLNESS_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label} — {f.description}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {calc.valid ? (
              <div className="mt-4 pt-4 border-t border-[#D6D6D3] grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] font-mono text-[#66635E]">Panels</p>
                  <p className="font-mono text-lg font-medium tabular-nums text-[#111111]">
                    {calc.panels}
                  </p>
                  {calc.railroaded && (
                    <p className="text-[10px] font-mono text-[#111111]">Seamless</p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-mono text-[#66635E]">Cut length</p>
                  <p className="font-mono text-lg font-medium tabular-nums text-[#111111]">
                    {calc.cutLengthCm} cm
                  </p>
                  <p className="text-[10px] text-[#66635E]">+35 cm hems</p>
                </div>
                <div>
                  <p className="text-[11px] font-mono text-[#66635E]">Metres needed</p>
                  <p className="font-mono text-lg font-medium tabular-nums text-[#111111]">
                    {calc.recommendedMetres} m
                  </p>
                  <p className="text-[10px] text-[#66635E] font-mono tabular-nums">
                    {formatINR(calc.recommendedMetres * fabric.pricePerMetre)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#66635E]">
                Enter a window width and drop above to calculate metres.
              </p>
            )}
          </div>

          {/* Room-Wise Cart Module: Swatch vs Yardage */}
          <div className="bg-[#FFFFFF] border border-[#D6D6D3] p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block">
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#66635E] mb-1.5">
                  Assign to Room
                </span>
                <select
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="w-full bg-[#F6F5F2] border border-[#D6D6D3] px-3 py-2.5 text-sm text-[#111111]"
                >
                  {roomOptions.map((r) => (
                    <option key={r} value={r}>
                      {existingRooms.includes(r) ? `${r} (In Cart)` : r}
                    </option>
                  ))}
                  <option value="__custom__">+ Add New Room</option>
                </select>
              </label>

              <div>
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#66635E] mb-1.5">
                  Application
                </span>
                <div className="grid grid-cols-3 border border-[#D6D6D3] bg-[#F6F5F2] p-0.5">
                  {(
                    [
                      { id: 'curtains', label: 'Curtains' },
                      { id: 'sheers', label: 'Sheers' },
                      { id: 'upholstery', label: 'Upholstery' },
                    ] as { id: CartItemMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                        mode === m.id
                          ? 'bg-[#111111] text-[#FFFFFF]'
                          : 'text-[#525252] hover:text-[#111111]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {room === '__custom__' && (
              <label className="block">
                <span className="block text-xs text-[#525252] mb-1">
                  Room name
                </span>
                <input
                  type="text"
                  value={customRoom}
                  onChange={(e) => setCustomRoom(e.target.value)}
                  placeholder="e.g., Kids’ Room or Verandah"
                  className="w-full bg-[#F6F5F2] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                />
              </label>
            )}

            {mode === 'upholstery' && (
              <label className="block">
                <span className="block text-xs text-[#525252] mb-1">
                  Quantity ({fabric.sellingUnit ?? 'metre'}s needed)
                </span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={manualMetres}
                  onChange={(e) => setManualMetres(e.target.value)}
                  className="w-36 bg-[#F6F5F2] border border-[#D6D6D3] px-3 py-2 text-sm font-mono tabular-nums text-[#111111]"
                />
              </label>
            )}

            <div className="space-y-3 pt-1">
              <div className="p-4 bg-[#F6F5F2] border border-[#D6D6D3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#111111]">
                    Order Fabric ({effectiveMetres} {fabric.sellingUnit ?? 'm'})
                  </p>
                  <p className="text-[11px] text-[#66635E] font-mono tabular-nums">
                    Estimated cloth cost: {formatINR(effectiveMetres * fabric.pricePerMetre)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdd(mode === 'swatch' ? 'curtains' : mode)}
                  className="bg-[#111111] hover:bg-black text-[#FFFFFF] px-5 py-3 text-[11px] font-medium tracking-[0.1em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                >
                  Add Fabric to {room === '__custom__' ? customRoom || 'Room' : room}
                </button>
              </div>

              {fabric.swatchAvailable !== false && (
                <div className="p-4 bg-[#FFFFFF] border border-[#D6D6D3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#111111] inline-flex items-center gap-1.5">
                      <SwatchBook className="w-3.5 h-3.5 text-[#A7957E]" />
                      <span>Order Free Swatch Sample</span>
                    </p>
                    <p className="text-[11px] text-[#66635E]">
                      12 × 12 cm cloth cutting dispatched free or brought during home visit
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdd('swatch')}
                    className="border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#F6F5F2] px-4 py-2.5 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Order Free Swatch
                  </button>
                </div>
              )}
            </div>

            {justAdded && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#D6D6D3] text-xs text-[#111111]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="w-4 h-4" />
                  {justAdded}
                </span>
                <button
                  type="button"
                  onClick={onGoToCart}
                  className="text-[#111111] font-medium underline underline-offset-4 cursor-pointer"
                >
                  Open room cart &rarr;
                </button>
              </div>
            )}
          </div>

          {/* Direct Product Enquiry Brief */}
          <div className="bg-[#F6F5F2] border border-[#D6D6D3] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base uppercase text-[#111111]">
                  Custom Yardage or Enquiry?
                </h2>
                <p className="text-xs text-[#525252] mt-0.5">
                  Send a direct brief on {fabric.name} ({variant.name}) to our studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowEnquiry((prev) => !prev);
                  setEnqReceiptCode(null);
                  setEnqError(null);
                }}
                className="inline-flex items-center gap-2 border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#111111] hover:text-[#FFFFFF] px-4 py-2 text-xs font-medium transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>
                  {showEnquiry ? 'Close brief' : 'Enquire about fabric'}
                </span>
              </button>
            </div>

            {enqReceiptCode && (
              <div className="mt-4 bg-[#FFFFFF] border border-[#111111]/30 p-4 text-xs space-y-1">
                <p className="font-mono text-[#111111] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Enquiry received · Reference {enqReceiptCode}</span>
                </p>
                <p className="text-[#525252]">
                  Our specialist will contact you via {enqMethod} regarding{' '}
                  {fabric.name} ({variant.name}).
                </p>
              </div>
            )}

            {showEnquiry && (
              <form onSubmit={handleEnquirySubmit} className="mt-5 pt-4 border-t border-[#D6D6D3] space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-[#525252] mb-1">Enquiry type</span>
                    <select
                      value={enqCategory}
                      onChange={(e) =>
                        setEnqCategory(e.target.value as CustomerRequestCategory)
                      }
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    >
                      <option value="Product enquiry">Product enquiry</option>
                      <option value="Curtain enquiry">Curtain enquiry</option>
                      <option value="Sheer enquiry">Sheer enquiry</option>
                      <option value="Upholstery enquiry">Upholstery enquiry</option>
                      <option value="Custom requirement">Custom requirement</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-[#525252] mb-1">
                      Preferred reply via
                    </span>
                    <select
                      value={enqMethod}
                      onChange={(e) =>
                        setEnqMethod(e.target.value as PreferredContactMethod)
                      }
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Phone">Phone call</option>
                      <option value="Email">Email</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block text-[#525252] mb-1">Full name *</span>
                    <input
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[#525252] mb-1">
                      Mobile number *
                    </span>
                    <input
                      type="tel"
                      required
                      value={enqPhone}
                      onChange={(e) => setEnqPhone(e.target.value)}
                      placeholder="98200 12345"
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm font-mono text-[#111111]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="block text-[#525252] mb-1">
                      Email {enqMethod === 'Email' ? '*' : '(optional)'}
                    </span>
                    <input
                      type="email"
                      value={enqEmail}
                      onChange={(e) => setEnqEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[#525252] mb-1">
                      Approx. quantity
                    </span>
                    <input
                      type="text"
                      value={enqQuantity}
                      onChange={(e) => setEnqQuantity(e.target.value)}
                      placeholder={
                        effectiveMetres > 0 ? `~${effectiveMetres} m` : 'e.g., 18 m'
                      }
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-[#525252] mb-1">
                      Budget (optional)
                    </span>
                    <input
                      type="text"
                      value={enqBudget}
                      onChange={(e) => setEnqBudget(e.target.value)}
                      placeholder="e.g., ₹25,000 total"
                      className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block text-[#525252] mb-1">
                    Notes for our specialist
                  </span>
                  <textarea
                    rows={2}
                    value={enqMessage}
                    onChange={(e) => setEnqMessage(e.target.value)}
                    placeholder="Ask about roll availability, lining options, stitching lead time, or custom shade dye lots..."
                    className="w-full bg-[#FFFFFF] border border-[#D6D6D3] px-3 py-2 text-sm text-[#111111]"
                  />
                </label>

                {enqError && (
                  <p
                    role="alert"
                    className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2"
                  >
                    {enqError}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={enqSubmitting}
                    className="bg-[#111111] hover:bg-black disabled:opacity-50 text-[#FFFFFF] px-5 py-2.5 text-xs font-medium cursor-pointer"
                  >
                    {enqSubmitting ? 'Sending...' : 'Send fabric enquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Similar & Companion Cloths */}
      <section className="mt-20 pt-10 border-t border-[#D6D6D3]">
        <h2 className="font-display font-extrabold text-2xl sm:text-3xl uppercase text-[#111111] mb-7">
          Similar &amp; Companion Cloths
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {related.map((item) => {
            const v = item.variants[0];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFabric(item.id)}
                className="group text-left cursor-pointer bg-[#FFFFFF] border border-[#D6D6D3] hover:border-[#111111] transition-colors p-3"
              >
                <div className="aspect-[4/5] overflow-hidden border border-[#D6D6D3] bg-[#F6F5F2]">
                  <FabricSwatch
                    hex={v.hex}
                    accentHex={v.accentHex}
                    weave={item.weave}
                    opacity={item.opacity}
                    view="flat"
                    photoUrl={item.photoUrl}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    label={item.name}
                  />
                </div>
                <div className="pt-3 flex items-baseline justify-between gap-2">
                  <h3 className="font-display font-bold text-sm uppercase text-[#111111] group-hover:underline underline-offset-4 truncate">
                    {item.name}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#111111] whitespace-nowrap">
                    {formatINR(item.pricePerMetre)}/m
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#66635E] mt-0.5">
                  {MATERIAL_LABELS[item.material]} · {OPACITY_LABELS[item.opacity]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* High-Resolution Interactive Inspection Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoom view of ${fabric.name}`}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-[#FFFFFF] border border-[#D6D6D3] overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#D6D6D3] flex items-center justify-between gap-4">
              <div>
                <p className="font-display font-bold text-lg uppercase text-[#111111]">
                  {fabric.name} — {variant.name}
                </p>
                <p className="text-[11px] font-mono text-[#66635E]">
                  {fabric.sku} · Close-up Yarn &amp; Weave Inspection
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close zoom modal"
                className="p-2 text-[#111111] hover:opacity-70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/11] w-full bg-[#F6F5F2] overflow-hidden relative">
              {galleryMode === 'lifestyle' && fabric.lifestylePhotoUrl ? (
                <img
                  src={fabric.lifestylePhotoUrl}
                  alt={fabric.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FabricSwatch
                  hex={variant.hex}
                  accentHex={variant.accentHex}
                  weave={fabric.weave}
                  opacity={fabric.opacity}
                  view={fabric.photoUrl ? 'flat' : 'closeup'}
                  photoUrl={fabric.photoUrl}
                  className="w-full h-full"
                  label={`${fabric.name} magnified`}
                />
              )}
              <span className="absolute bottom-3 left-3 bg-[#111111]/90 text-[#FFFFFF] px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.08em] inline-flex items-center gap-1.5">
                <Maximize2 className="w-3 h-3" />
                <span>Studio Close-Up · {variant.name}</span>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
