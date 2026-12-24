import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  Columns3,
  Layers,
  Lock,
  MessageSquare,
  Palette,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  X,
} from 'lucide-react';
import {
  DEFAULT_TAXONOMY_CONFIG,
  getFabricMaterialLabel,
  getFabricPattern,
} from '../data/finderTaxonomy';
import { FABRICS, OPACITY_LABELS, formatINR } from '../data/fabrics';
import {
  FINDER_BUDGET_OPTIONS,
  FINDER_ITEMS,
  FINDER_LOOKS,
  FINDER_NEEDS_META,
  FINDER_ROOMS,
  INITIAL_FINDER_STATE,
  LIGHT_LEVEL_OPTIONS,
  countGuidedBudgetMatches,
  countGuidedColourMatches,
  countNeedMatches,
  getBudgetOption,
  getFabricLooks,
  getNeedsForItem,
  getRoomHarmonyPreviews,
  getRoomPalette,
  isFabricEligibleForItem,
  runUnifiedFinder,
  type CurtainStartBranch,
  type FinderBudgetId,
  type FinderEntryMode,
  type FinderItemChoice,
  type FinderLaunchPayload,
  type FinderLookId,
  type FinderNeedId,
  type FinderPick,
  type RoomHarmonyStyle,
  type SheerCurtainPair,
  type UnifiedFinderState,
} from '../lib/finderEngine';
import { submitCustomerRequest } from '../lib/firestoreService';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { loadContact, saveContact } from '../lib/storage';
import {
  PRESET_PROJECT_ROOMS,
  type CartItemMode,
  type Fabric,
  type OpacityLevel,
  type PreferredContactMethod,
  type SavedItemCategory,
  type SavedItemIntent,
  type SpaceRoom,
  type TaxonomyConfig,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

interface FabricFinderPageProps {
  fabrics?: Fabric[];
  taxonomy?: TaxonomyConfig;
  launchPayload?: FinderLaunchPayload | null;
  wishlistIds?: string[];
  finderSavedIds?: string[];
  onToggleWishlist?: (fabricId: string) => void;
  onToggleFinderSaved?: (fabricId: string) => void;
  onAddToCart?: (payload: {
    room: string;
    fabric: Fabric;
    variantId: string;
    mode: CartItemMode;
    category?: SavedItemCategory;
    intent?: SavedItemIntent;
    metres: number;
    note?: string;
  }) => void;
  onRequestRoomAdd?: (
    fabric: Fabric,
    variantId?: string,
    defaultMode?: CartItemMode
  ) => void;
  onSelectFabric: (fabricId: string) => void;
  onQuickAddSwatch: (fabric: Fabric, roomLabel: string) => void;
  onGoToCart: () => void;
}

type StepKey =
  | 'entry'
  | 'search'
  | 'item'
  | 'room'
  | 'need'
  | 'look'
  | 'colour'
  | 'budget'
  | 'wallColour'
  | 'sofaColour'
  | 'harmony'
  | 'curtainStart'
  | 'lightLevel'
  | 'results';

const EXAMPLE_SEARCHES = [
  'blue ikat',
  'jacquard sheer',
  'blackout velvet',
  'linen living',
  'AF-CT-006',
];

function getStepSequence(state: UnifiedFinderState): StepKey[] {
  if (state.entryMode === 'choose') return ['entry'];
  if (state.entryMode === 'search') return ['search', 'results'];
  if (state.entryMode === 'guided') {
    return ['item', 'room', 'need', 'look', 'colour', 'budget', 'results'];
  }
  if (state.entryMode === 'room-colour') {
    return ['wallColour', 'sofaColour', 'harmony', 'results'];
  }
  // curtains entry
  if (!state.curtainBranch) return ['curtainStart'];
  if (state.curtainBranch === 'light') {
    return ['curtainStart', 'lightLevel', 'look', 'results'];
  }
  if (state.curtainBranch === 'look') {
    return ['curtainStart', 'look', 'lightLevel', 'results'];
  }
  if (state.curtainBranch === 'room') {
    return ['curtainStart', 'room', 'lightLevel', 'results'];
  }
  // 'set' => Sheer + curtain set
  return ['curtainStart', 'room', 'lightLevel', 'look', 'results'];
}

function getRoomDisplayName(room?: SpaceRoom | 'not-sure'): string {
  if (!room || room === 'not-sure') return 'Living Room';
  if (room === 'balcony') return 'Living Room';
  return FINDER_ROOMS.find((r) => r.id === room)?.label ?? 'Living Room';
}

export function FabricFinderPage({
  fabrics = FABRICS,
  taxonomy = DEFAULT_TAXONOMY_CONFIG,
  launchPayload,
  wishlistIds = [],
  finderSavedIds = [],
  onToggleWishlist,
  onToggleFinderSaved,
  onAddToCart,
  onRequestRoomAdd,
  onSelectFabric,
  onQuickAddSwatch,
  onGoToCart,
}: FabricFinderPageProps) {
  const [state, setState] = useState<UnifiedFinderState>(INITIAL_FINDER_STATE);
  const [step, setStep] = useState<StepKey>('entry');
  const [showMore, setShowMore] = useState(false);
  const [selectedVariantByFabric, setSelectedVariantByFabric] = useState<
    Record<string, string>
  >({});
  const [addedSwatches, setAddedSwatches] = useState<Record<string, boolean>>({});
  const [savedSetIds, setSavedSetIds] = useState<Record<string, string>>({});
  const [customSheerByPair, setCustomSheerByPair] = useState<Record<string, string>>({});
  const [setRoomChoice, setSetRoomChoice] = useState<string>('Living Room');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Close Compare dialog on Escape
  useEffect(() => {
    if (!compareOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCompareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [compareOpen]);

  // Inline WhatsApp / Specialist enquiry form state
  const cachedContact = useMemo(() => loadContact(), []);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enqName, setEnqName] = useState(cachedContact?.name ?? '');
  const [enqPhone, setEnqPhone] = useState(cachedContact?.phone ?? '');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqContactMethod, setEnqContactMethod] =
    useState<PreferredContactMethod>('WhatsApp');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqConfirmedCode, setEnqConfirmedCode] = useState<string | null>(null);
  const [enqSubmitId, setEnqSubmitId] = useState(
    () => `finder_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );

  // React to Home launching straight into one of the four ways
  useEffect(() => {
    if (!launchPayload) return;
    const base: UnifiedFinderState = {
      ...INITIAL_FINDER_STATE,
      entryMode: launchPayload.mode,
      searchText: launchPayload.initialSearch?.trim() ?? '',
      item: launchPayload.mode === 'room-colour' ? 'curtains' : undefined,
    };
    setState(base);
    setShowMore(false);
    setEnquiryOpen(false);
    setEnqConfirmedCode(null);

    if (launchPayload.mode === 'search') {
      setStep(launchPayload.initialSearch?.trim() ? 'results' : 'search');
    } else if (launchPayload.mode === 'guided') {
      setStep('item');
    } else if (launchPayload.mode === 'room-colour') {
      setStep('wallColour');
    } else if (launchPayload.mode === 'curtains') {
      setStep('curtainStart');
    } else {
      setStep('entry');
    }
  }, [launchPayload]);

  const palette = useMemo(() => getRoomPalette(taxonomy), [taxonomy]);

  const harmonyPreviews = useMemo(
    () =>
      getRoomHarmonyPreviews(state.wallColourId, state.sofaColourId, fabrics, taxonomy),
    [state.wallColourId, state.sofaColourId, fabrics, taxonomy]
  );

  const result = useMemo(
    () => runUnifiedFinder(state, fabrics, taxonomy),
    [state, fabrics, taxonomy]
  );

  const sequence = useMemo(() => getStepSequence(state), [state]);
  const currentIdx = sequence.indexOf(step);
  const isResults = step === 'results';

  const startEntry = (mode: FinderEntryMode) => {
    const next: UnifiedFinderState = {
      ...INITIAL_FINDER_STATE,
      entryMode: mode,
      item: mode === 'room-colour' || mode === 'curtains' ? 'curtains' : undefined,
    };
    setState(next);
    setShowMore(false);
    setEnquiryOpen(false);
    setEnqConfirmedCode(null);
    if (mode === 'search') setStep('search');
    else if (mode === 'guided') setStep('item');
    else if (mode === 'room-colour') setStep('wallColour');
    else if (mode === 'curtains') setStep('curtainStart');
    else setStep('entry');
  };

  const resetAll = () => {
    setState(INITIAL_FINDER_STATE);
    setStep('entry');
    setShowMore(false);
    setEnquiryOpen(false);
    setEnqConfirmedCode(null);
    setSelectedVariantByFabric({});
    setAddedSwatches({});
    setSavedSetIds({});
    setCompareIds([]);
    setCompareOpen(false);
  };

  const toggleCompare = (fabricId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(fabricId)) {
        const next = prev.filter((id) => id !== fabricId);
        if (next.length === 0) setCompareOpen(false);
        return next;
      }
      if (prev.length >= 3) return prev;
      return [...prev, fabricId];
    });
  };

  const comparedFabrics = useMemo(
    () =>
      compareIds
        .map((id) => fabrics.find((f) => f.id === id))
        .filter((f): f is Fabric => Boolean(f)),
    [compareIds, fabrics]
  );

  const goBack = () => {
    if (step === 'entry') return;
    if (currentIdx > 0) {
      setStep(sequence[currentIdx - 1]);
      return;
    }
    setState(INITIAL_FINDER_STATE);
    setStep('entry');
  };

  const goNextFrom = (fromStep: StepKey, nextState: UnifiedFinderState) => {
    const nextSeq = getStepSequence(nextState);
    const idx = nextSeq.indexOf(fromStep);
    if (idx >= 0 && idx < nextSeq.length - 1) {
      const target = nextSeq[idx + 1];
      setStep(target);
      if (target === 'results') setShowMore(false);
    } else {
      setStep('results');
      setShowMore(false);
    }
  };

  const clearRefinements = () => {
    setState((prev) => ({
      ...prev,
      colours: prev.entryMode === 'guided' ? [] : prev.colours,
      budget: 'any',
      refineColours: [],
      refineMaterials: [],
      refineWeaves: [],
      refineDesigns: [],
      refineLooks: [],
      refineOpacities: [],
      refineRooms: [],
    }));
  };

  const toggleInArray = <T extends string>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

  // Keep room label in sync when choosing a room
  useEffect(() => {
    if (state.room && state.room !== 'not-sure') {
      setSetRoomChoice(getRoomDisplayName(state.room));
    }
  }, [state.room]);

  const openWhatsAppDrawer = (prefill?: string) => {
    setEnqContactMethod('WhatsApp');
    setEnqConfirmedCode(null);
    setEnqError(null);
    setEnqSubmitId(
      `finder_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
    );
    if (prefill) setEnqMessage(prefill);
    else if (!enqMessage.trim()) {
      const parts: string[] = [`Finder path: ${state.entryMode}`];
      if (state.searchText.trim()) parts.push(`Search: ${state.searchText.trim()}`);
      if (state.item) parts.push(`Item: ${state.item}`);
      if (state.room && state.room !== 'not-sure') parts.push(`Room: ${state.room}`);
      if (state.lightLevel && state.lightLevel !== 'not-sure') {
        parts.push(`Light: ${state.lightLevel}`);
      }
      if (state.needs.length > 0) parts.push(`Needs: ${state.needs.join(', ')}`);
      if (state.looks.length > 0) parts.push(`Looks: ${state.looks.join(', ')}`);
      if (state.colours.length > 0) parts.push(`Colours: ${state.colours.join(', ')}`);
      if (state.budget !== 'any') {
        const b = getBudgetOption(state.budget);
        if (b) parts.push(`Budget: ${b.label}/m`);
      }
      if (state.wallColourId) parts.push(`Wall: ${state.wallColourId}`);
      if (state.sofaColourId) parts.push(`Sofa: ${state.sofaColourId}`);
      if (state.harmonyStyle) parts.push(`Style: ${state.harmonyStyle}`);
      setEnqMessage(parts.join(' · '));
    }
    setEnquiryOpen(true);
  };

  const handleSubmitWhatsAppEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (enqSubmitting) return;
    setEnqError(null);
    if (enqName.trim().length < 2) {
      setEnqError('Please enter your name.');
      return;
    }
    if (!isValidIndianMobile(enqPhone)) {
      setEnqError('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }
    if (enqContactMethod === 'Email' && !enqEmail.trim().includes('@')) {
      setEnqError('Please enter your email address.');
      return;
    }

    const cat =
      state.item === 'sheers'
        ? 'Sheer enquiry'
        : state.item === 'upholstery' || state.item === 'light-upholstery'
          ? 'Upholstery enquiry'
          : state.item === 'curtains' || state.item === 'curtain-set'
            ? 'Curtain enquiry'
            : 'Fabric enquiry';

    const topPick = result.bestPicks[0];
    setEnqSubmitting(true);
    try {
      const normalizedPhone = normalizeIndianMobile(enqPhone);
      saveContact({
        name: enqName.trim(),
        phone: normalizedPhone,
        address: cachedContact?.address ?? '',
      });
      const res = await submitCustomerRequest({
        category: cat,
        customerName: enqName.trim(),
        phone: normalizedPhone,
        email: enqEmail.trim() || undefined,
        preferredContactMethod: enqContactMethod,
        fabricId: topPick?.fabric.id,
        fabricName: topPick?.fabric.name,
        fabricSku: topPick?.fabric.sku,
        variantName: topPick?.matchedVariant.name,
        fabricPhotoUrl: topPick?.fabric.photoUrl,
        intendedApplication: state.item ?? 'Fabric Finder',
        message: enqMessage.trim() || `Fabric Finder request (${state.entryMode})`,
        finderSummary: {
          entryMode: state.entryMode,
          ...(state.searchText.trim() ? { searchText: state.searchText.trim() } : {}),
          ...(state.item ? { item: state.item } : {}),
          ...(state.room ? { room: state.room } : {}),
          ...(state.lightLevel ? { lightLevel: state.lightLevel } : {}),
          ...(state.needs.length > 0 ? { needs: state.needs } : {}),
          ...(state.looks.length > 0 ? { looks: state.looks } : {}),
          ...(state.colours.length > 0 ? { colours: state.colours } : {}),
          ...(state.budget !== 'any' ? { budget: state.budget } : {}),
          ...(state.wallColourId ? { wallColourId: state.wallColourId } : {}),
          ...(state.sofaColourId ? { sofaColourId: state.sofaColourId } : {}),
          ...(state.harmonyStyle ? { harmonyStyle: state.harmonyStyle } : {}),
        },
        clientSubmitId: enqSubmitId,
      });
      setEnqConfirmedCode(res.requestCode);
    } catch {
      setEnqError('Could not save your request right now. Your details are still here — please try again.');
    } finally {
      setEnqSubmitting(false);
    }
  };

  const handleOrderSwatch = (pick: FinderPick) => {
    const chosenId =
      selectedVariantByFabric[pick.fabric.id] ?? pick.matchedVariant.id;
    const chosenVar =
      pick.fabric.variants.find((v) => v.id === chosenId) ?? pick.matchedVariant;

    if (onRequestRoomAdd) {
      const mode: CartItemMode =
        state.item === 'sheers' || pick.fabric.opacity === 'sheer' || pick.fabric.material === 'sheer'
          ? 'sheers'
          : state.item === 'upholstery' || state.item === 'light-upholstery' || pick.fabric.use === 'upholstery'
            ? 'upholstery'
            : 'curtains';
      onRequestRoomAdd(pick.fabric, chosenVar.id, mode);
      return;
    }

    onQuickAddSwatch(
      {
        ...pick.fabric,
        variants: [
          chosenVar,
          ...pick.fabric.variants.filter((v) => v.id !== chosenVar.id),
        ],
      },
      getRoomDisplayName(state.room)
    );
    setAddedSwatches((prev) => ({
      ...prev,
      [`${pick.fabric.id}:${chosenVar.id}`]: true,
    }));
  };

  const handleSavePairSet = (pair: SheerCurtainPair) => {
    const chosenSheerId = customSheerByPair[pair.id] ?? pair.sheer.fabric.id;
    const sheerFab =
      result.matchingSheersForSet.find((s) => s.fabric.id === chosenSheerId)?.fabric ??
      pair.sheer.fabric;
    const sheerVar = sheerFab.variants[0];
    const curtainFab = pair.curtain.fabric;
    const curtainVar =
      curtainFab.variants.find((v) => v.id === selectedVariantByFabric[curtainFab.id]) ??
      pair.curtain.matchedVariant;

    const noteText = `Window set: ${sheerFab.name} (Sheer) + ${curtainFab.name} (Curtain)`;

    if (onAddToCart) {
      onAddToCart({
        room: setRoomChoice,
        fabric: sheerFab,
        variantId: sheerVar.id,
        mode: 'sheers',
        category: 'sheers',
        intent: 'order',
        metres: 4,
        note: noteText,
      });
      onAddToCart({
        room: setRoomChoice,
        fabric: curtainFab,
        variantId: curtainVar.id,
        mode: 'curtains',
        category: 'curtains',
        intent: 'order',
        metres: 4,
        note: noteText,
      });
      setSavedSetIds((prev) => ({
        ...prev,
        [pair.id]: setRoomChoice,
      }));
      return;
    }

    if (onToggleWishlist) {
      const sheerAlready = wishlistIds.includes(sheerFab.id);
      const curtainAlready = wishlistIds.includes(curtainFab.id);
      if (!sheerAlready && wishlistIds.length < 10) {
        onToggleWishlist(sheerFab.id);
      }
      if (!curtainAlready && wishlistIds.length + (sheerAlready ? 0 : 1) < 10) {
        onToggleWishlist(curtainFab.id);
      }
    } else {
      onQuickAddSwatch(sheerFab, setRoomChoice);
      onQuickAddSwatch(curtainFab, setRoomChoice);
    }

    setSavedSetIds((prev) => ({
      ...prev,
      [pair.id]: 'Home visit',
    }));
  };

  const renderFabricCard = (pick: FinderPick, outsideBudgetLabel?: string) => {
    const f = pick.fabric;
    const activeVariantId = selectedVariantByFabric[f.id] ?? pick.matchedVariant.id;
    const activeVariant =
      f.variants.find((v) => v.id === activeVariantId) ?? pick.matchedVariant;
    const isSaved = wishlistIds.includes(f.id);
    const isVisitFull = !isSaved && wishlistIds.length >= 10;
    const isCompared = compareIds.includes(f.id);
    const compareFull = !isCompared && compareIds.length >= 3;
    const swatchKey = `${f.id}:${activeVariant.id}`;
    const isAdded = Boolean(addedSwatches[swatchKey]);
    const matLabel = getFabricMaterialLabel(f, taxonomy);

    return (
      <article
        key={f.id}
        className={`group flex flex-col border bg-[#FBF8F3] transition-colors ${
          isCompared
            ? 'border-[#2B2B2B]'
            : outsideBudgetLabel
              ? 'border-[#B08D57] hover:border-[#2B2B2B]'
              : 'border-[#D9D1C4] hover:border-[#2B2B2B]'
        }`}
      >
        {outsideBudgetLabel && (
          <div className="px-4 py-2 bg-[#F7F2EA] border-b border-[#D9D1C4] font-mono text-[10px] uppercase tracking-[0.12em] text-[#2B2B2B]">
            Closest price · Outside budget · {outsideBudgetLabel}
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => onSelectFabric(f.id)}
            className="aspect-[4/3] w-full overflow-hidden border-b border-[#D9D1C4] bg-[#F7F2EA] block text-left cursor-pointer"
          >
            <FabricSwatch
              hex={activeVariant.hex}
              accentHex={activeVariant.accentHex}
              weave={f.weave}
              opacity={f.opacity}
              view={
                f.photoUrl
                  ? 'flat'
                  : state.item === 'curtains' || state.item === 'sheers' || f.use === 'curtains'
                    ? 'drape'
                    : 'flat'
              }
              photoUrl={f.photoUrl}
              className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              label={`${f.name} in ${activeVariant.name}`}
            />
          </button>

          {onToggleWishlist && (
            <button
              type="button"
              disabled={isVisitFull}
              onClick={() => {
                onToggleWishlist(f.id);
              }}
              aria-label={
                isSaved
                  ? `Remove ${f.name} from visit`
                  : isVisitFull
                    ? 'Visit list full (maximum 10 fabrics)'
                    : `Add ${f.name} to visit`
              }
              title={
                isVisitFull ? 'Maximum 10 fabrics per visit' : undefined
              }
              className={`absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-[10.5px] font-mono uppercase tracking-[0.08em] border transition-colors ${
                isSaved
                  ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B] cursor-pointer'
                  : isVisitFull
                    ? 'bg-[#F7F2EA] text-[#5C5852] border-[#D9D1C4] cursor-not-allowed'
                    : 'bg-[#FBF8F3]/95 text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B] cursor-pointer'
              }`}
            >
              <Bookmark className="w-3 h-3" fill={isSaved ? 'currentColor' : 'none'} />
              <span>
                {isSaved ? 'In visit' : isVisitFull ? 'Max 10' : 'Add to visit'}
              </span>
            </button>
          )}
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <button
                type="button"
                onClick={() => onSelectFabric(f.id)}
                className="text-left font-display font-bold text-lg uppercase tracking-[-0.01em] text-[#2B2B2B] hover:underline underline-offset-4 cursor-pointer"
              >
                {f.name}
              </button>
              <span className="font-mono text-xs tabular-nums text-[#2B2B2B] shrink-0">
                {formatINR(f.pricePerMetre)}/m
              </span>
            </div>

            <p className="text-xs text-[#5C5852] font-mono">
              {f.sku} · {matLabel} · {activeVariant.name}
              {f.isSample ? ' · Sample' : ''}
            </p>

            {/* One-line plain reason */}
            <p className="text-xs text-[#2B2B2B] pt-2 border-t border-[#D9D1C4] leading-relaxed">
              {pick.reason}
            </p>

            {f.variants.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {f.variants.map((v) => {
                  const selected = v.id === activeVariant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      title={v.name}
                      aria-label={`Select ${v.name} shade for ${f.name}`}
                      onClick={() =>
                        setSelectedVariantByFabric((prev) => ({
                          ...prev,
                          [f.id]: v.id,
                        }))
                      }
                      className={`w-5 h-5 border cursor-pointer transition-transform ${
                        selected
                          ? 'border-[#2B2B2B] ring-1 ring-[#2B2B2B] ring-offset-1 scale-105'
                          : 'border-black/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: v.hex }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#D9D1C4] space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectFabric(f.id)}
                className="border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] px-3 py-2.5 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer transition-colors"
              >
                View Fabric
              </button>
              {isAdded ? (
                <button
                  type="button"
                  onClick={onGoToCart}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#2B2B2B] text-[#FFFFFF] px-3 py-2.5 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>In Cart</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOrderSwatch(pick)}
                  className="bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF] px-3 py-2.5 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.1em] cursor-pointer transition-colors"
                >
                  Add to room
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={compareFull}
              aria-pressed={isCompared}
              onClick={() => toggleCompare(f.id)}
              title={compareFull ? 'You can compare up to 3 fabrics at a time' : undefined}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] border text-[11px] font-mono uppercase tracking-[0.1em] transition-colors ${
                isCompared
                  ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B] cursor-pointer'
                  : compareFull
                    ? 'bg-[#F7F2EA] text-[#5C5852] border-[#D9D1C4] cursor-not-allowed'
                    : 'bg-[#F7F2EA] hover:border-[#2B2B2B] text-[#2B2B2B] border-[#D9D1C4] cursor-pointer'
              }`}
            >
              {isCompared ? <Check className="w-3 h-3" /> : <Columns3 className="w-3 h-3" />}
              <span>
                {isCompared
                  ? 'In Compare'
                  : compareFull
                    ? 'Compare (Max 3)'
                    : 'Compare'}
              </span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderCompareDrawer = () => {
    if (!compareOpen || comparedFabrics.length === 0) return null;

    const getLookSummary = (f: Fabric): string => {
      const lookLabels = getFabricLooks(f).map(
        (id) => FINDER_LOOKS.find((l) => l.id === id)?.label ?? id
      );
      const pat = getFabricPattern(f);
      const patLabel =
        pat && pat !== 'plain'
          ? taxonomy.patterns.find((p) => p.id === pat)?.label ?? pat
          : null;
      const parts = [...lookLabels];
      if (patLabel && !parts.some((p) => p.toLowerCase() === patLabel.toLowerCase())) {
        parts.push(patLabel);
      }
      if (f.decoration?.trim()) {
        parts.push(f.decoration.trim());
      }
      return parts.length > 0 ? parts.join(' · ') : 'Not recorded';
    };

    const getCareSummary = (f: Fabric): string => {
      const note = f.careNote?.trim();
      if (note && f.easyCare) return `${note} · Easy care`;
      if (note) return note;
      if (f.easyCare) return 'Easy care';
      return 'Not recorded';
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare fabrics"
        className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) setCompareOpen(false);
        }}
      >
        <div className="bg-[#FBF8F3] w-full max-w-5xl max-h-[92vh] overflow-y-auto border border-[#2B2B2B] flex flex-col">
          <div className="sticky top-0 z-10 bg-[#FBF8F3] flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-[#2B2B2B]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C5852]">
                Saved Data Comparison · {comparedFabrics.length} of 3
              </p>
              <h2 className="font-display font-bold text-xl sm:text-2xl uppercase text-[#2B2B2B]">
                Compare Fabrics
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setCompareIds([]);
                  setCompareOpen(false);
                }}
                className="text-xs font-mono uppercase tracking-[0.1em] text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 cursor-pointer min-h-[40px] px-2"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="min-h-[44px] min-w-[44px] border border-[#D9D1C4] hover:border-[#2B2B2B] flex items-center justify-center text-[#2B2B2B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#D9D1C4]">
                  <th className="w-32 sm:w-36 px-4 sm:px-6 py-4 align-top font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4]">
                    Photo
                  </th>
                  {comparedFabrics.map((f) => {
                    const activeVar =
                      f.variants.find((v) => v.id === selectedVariantByFabric[f.id]) ??
                      f.variants[0];
                    return (
                      <th
                        key={f.id}
                        className="px-4 sm:px-5 py-4 align-top border-r last:border-r-0 border-[#D9D1C4] font-normal"
                      >
                        <div className="space-y-3">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => {
                                setCompareOpen(false);
                                onSelectFabric(f.id);
                              }}
                              className="aspect-[4/3] w-full max-w-[240px] overflow-hidden border border-[#D9D1C4] bg-[#F7F2EA] block cursor-pointer"
                            >
                              <FabricSwatch
                                hex={activeVar.hex}
                                accentHex={activeVar.accentHex}
                                weave={f.weave}
                                opacity={f.opacity}
                                view={f.photoUrl ? 'flat' : f.use === 'curtains' ? 'drape' : 'flat'}
                                photoUrl={f.photoUrl}
                                className="w-full h-full"
                                label={`${f.name} in ${activeVar.name}`}
                              />
                            </button>
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setCompareOpen(false);
                                onSelectFabric(f.id);
                              }}
                              className="font-display font-bold text-base uppercase text-[#2B2B2B] hover:underline underline-offset-4 text-left cursor-pointer block"
                            >
                              {f.name}
                            </button>
                            <p className="font-mono text-[10.5px] text-[#5C5852] mt-0.5">
                              {f.sku} · {activeVar.name}
                              {f.isSample ? ' · Sample' : ''}
                            </p>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D9D1C4] text-sm">
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Price
                  </th>
                  {comparedFabrics.map((f) => (
                    <td
                      key={f.id}
                      className="px-4 sm:px-5 py-4 font-mono text-sm tabular-nums text-[#2B2B2B] border-r last:border-r-0 border-[#D9D1C4] align-top"
                    >
                      {typeof f.pricePerMetre === 'number'
                        ? `${formatINR(f.pricePerMetre)}/${f.sellingUnit === 'yard' ? 'yd' : f.sellingUnit === 'piece' ? 'pc' : 'm'}`
                        : 'Not recorded'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Material
                  </th>
                  {comparedFabrics.map((f) => (
                    <td
                      key={f.id}
                      className="px-4 sm:px-5 py-4 text-[#2B2B2B] border-r last:border-r-0 border-[#D9D1C4] align-top"
                    >
                      <p className="font-medium">{getFabricMaterialLabel(f, taxonomy)}</p>
                      {f.composition?.trim() && (
                        <p className="text-xs text-[#5C5852] mt-1">{f.composition}</p>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Look
                  </th>
                  {comparedFabrics.map((f) => (
                    <td
                      key={f.id}
                      className="px-4 sm:px-5 py-4 text-[#2B2B2B] border-r last:border-r-0 border-[#D9D1C4] align-top"
                    >
                      {getLookSummary(f)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Light level
                  </th>
                  {comparedFabrics.map((f) => (
                    <td
                      key={f.id}
                      className="px-4 sm:px-5 py-4 text-[#2B2B2B] border-r last:border-r-0 border-[#D9D1C4] align-top"
                    >
                      {OPACITY_LABELS[f.opacity] ?? 'Not recorded'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Care
                  </th>
                  {comparedFabrics.map((f) => (
                    <td
                      key={f.id}
                      className="px-4 sm:px-5 py-4 text-xs leading-relaxed text-[#4A4742] border-r last:border-r-0 border-[#D9D1C4] align-top"
                    >
                      {getCareSummary(f)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th className="px-4 sm:px-6 py-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] bg-[#F7F2EA] border-r border-[#D9D1C4] align-top">
                    Actions
                  </th>
                  {comparedFabrics.map((f) => {
                    const activeVar =
                      f.variants.find((v) => v.id === selectedVariantByFabric[f.id]) ??
                      f.variants[0];
                    return (
                      <td
                        key={f.id}
                        className="px-4 sm:px-5 py-4 border-r last:border-r-0 border-[#D9D1C4] align-top"
                      >
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCompareOpen(false);
                              onSelectFabric(f.id);
                            }}
                            className="w-full border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] px-3 py-2.5 min-h-[40px] text-[10.5px] font-medium uppercase tracking-[0.1em] cursor-pointer"
                          >
                            View Fabric
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleOrderSwatch({
                                fabric: f,
                                matchedVariant: activeVar,
                                reason: '',
                                matchedLooks: getFabricLooks(f),
                                matchedAllLooks: true,
                              })
                            }
                            className="w-full bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF] px-3 py-2.5 min-h-[40px] text-[10.5px] font-medium uppercase tracking-[0.1em] cursor-pointer"
                          >
                            Add / Swatch
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(f.id)}
                            className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 py-1 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderCompareTray = () =>
    compareIds.length > 0 ? (
      <div className="fixed bottom-0 inset-x-0 z-40 bg-[#2B2B2B] text-[#FFFFFF] border-t border-white/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] whitespace-nowrap shrink-0 tabular-nums">
              Compare ({comparedFabrics.length}/3)
            </span>
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              {comparedFabrics.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => toggleCompare(f.id)}
                  title={`Remove ${f.name}`}
                  className="inline-flex items-center gap-1.5 border border-white/25 hover:border-white px-2.5 py-1 text-xs truncate max-w-[160px] cursor-pointer"
                >
                  <span className="truncate">{f.name}</span>
                  <X className="w-3 h-3 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCompareIds([]);
                setCompareOpen(false);
              }}
              className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/75 hover:text-white px-2 py-2 min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 bg-[#FBF8F3] text-[#2B2B2B] hover:bg-[#EDE6DA] px-4 py-2 min-h-[40px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Compare now</span>
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const renderWhatsAppDrawer = () =>
    enquiryOpen ? (
      <div className="mt-8 border border-[#2B2B2B] bg-[#F7F2EA] p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D9D1C4]">
          <div>
            <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
              ALFY HOMES Support
            </p>
            <h2 className="font-display font-bold text-xl sm:text-2xl uppercase text-[#2B2B2B] mt-1">
              Ask Our Team on WhatsApp
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setEnquiryOpen(false)}
            aria-label="Close WhatsApp request form"
            className="p-2 text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {enqConfirmedCode ? (
          <div className="py-5 space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#2B2B2B]">
              Saved · Reference {enqConfirmedCode}
            </p>
            <p className="text-sm text-[#4A4742]">
              Thank you, {enqName}. Our team received your brief and will reach you via{' '}
              {enqContactMethod} at +91 {normalizeIndianMobile(enqPhone)}.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitWhatsAppEnquiry}
            className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={enqName}
                onChange={(e) => setEnqName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-3 min-h-[44px] text-sm bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] outline-none text-[#2B2B2B]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                WhatsApp / Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={enqPhone}
                onChange={(e) => setEnqPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3 py-3 min-h-[44px] text-sm bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] outline-none text-[#2B2B2B]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                What are you looking for?
              </label>
              <textarea
                rows={2}
                value={enqMessage}
                onChange={(e) => setEnqMessage(e.target.value)}
                placeholder="Share your room, colours, or fabric requirement"
                className="w-full px-3 py-2.5 text-sm bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] outline-none text-[#2B2B2B]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                Preferred Reply
              </label>
              <select
                value={enqContactMethod}
                onChange={(e) =>
                  setEnqContactMethod(e.target.value as PreferredContactMethod)
                }
                className="w-full px-3 py-3 min-h-[44px] text-sm bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] outline-none text-[#2B2B2B]"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone">Phone Call</option>
                <option value="Email">Email</option>
              </select>
            </div>
            {enqContactMethod === 'Email' && (
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-1.5">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={enqEmail}
                  onChange={(e) => setEnqEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-3 min-h-[44px] text-sm bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] outline-none text-[#2B2B2B]"
                />
              </div>
            )}

            {enqError && (
              <p className="sm:col-span-2 text-xs text-red-700">{enqError}</p>
            )}

            <div className="sm:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                disabled={enqSubmitting}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] bg-[#7A1F32] hover:bg-[#611827] disabled:opacity-50 text-[#F7F2EA] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{enqSubmitting ? 'Saving...' : 'Request WhatsApp Reply'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    ) : null;

  /* ═══════════════════════════════════════════════════════════════════════
     SHARED RESULTS VIEW (used by ALL FOUR entry points)
     ═══════════════════════════════════════════════════════════════════════ */
  if (isResults) {
    const entryLabel =
      state.entryMode === 'search'
        ? 'Search'
        : state.entryMode === 'guided'
          ? 'Help Me Choose'
          : state.entryMode === 'room-colour'
            ? 'Match My Room Colours'
            : state.item === 'curtain-set'
              ? 'Sheer + Curtain Set'
              : 'Curtains';

    const roomLabelSelected =
      state.room && state.room !== 'not-sure'
        ? FINDER_ROOMS.find((r) => r.id === state.room)?.label
        : null;

    const activeBudgetMeta = getBudgetOption(state.budget);
    const activeColourLabels = state.colours.map(
      (cid) => taxonomy.colours.find((c) => c.id === cid)?.label ?? cid
    );

    const canShowSeeMore =
      result.moreMatches.length > 0 ||
      result.hasActiveRefinements ||
      result.hasActiveBudget ||
      result.budgetNoMatch ||
      state.colours.length > 0 ||
      result.totalBeforeRefinement > 1;

    return (
      <div className={`bg-[#FBF8F3] min-h-[82vh] ${compareIds.length > 0 ? 'pb-32' : 'pb-24'} lg:pb-24`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12">
          {/* Top hairline nav */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D9D1C4] text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
            <span>ALFY HOMES / FIND FABRIC · {entryLabel}</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1 text-[#2B2B2B] hover:underline underline-offset-4 cursor-pointer min-h-[36px]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-[#2B2B2B] hover:underline underline-offset-4 cursor-pointer min-h-[36px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Start over</span>
              </button>
            </div>
          </div>

          <div className="w-full h-[2px] bg-[#B08D57]" />

          {/* Results Headline */}
          <div className="pt-8 pb-6 border-b border-[#D9D1C4] flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div>
              <h1 className="font-display font-extrabold text-[clamp(2rem,4.2vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98] text-balance">
                {result.totalAfterRefinement > 0
                  ? state.item === 'curtain-set'
                    ? 'Your Window Sets & Drapes.'
                    : 'Your Best Fabric Picks.'
                  : 'No Exact Match Found.'}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#4A4742] max-w-2xl leading-relaxed">
                {result.totalAfterRefinement > 0
                  ? `Showing up to 3 top picks from ${result.totalAfterRefinement} matching saved ${result.totalAfterRefinement === 1 ? 'fabric' : 'fabrics'}.`
                  : 'We never swap out your item, light level, or safety needs silently.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => openWhatsAppDrawer()}
              className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] px-5 py-3 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.12em] text-[#2B2B2B] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Ask on WhatsApp</span>
            </button>
          </div>

          {/* Search bar inline when in search mode so users can tweak instantly */}
          {state.entryMode === 'search' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setShowMore(false);
              }}
              className="mt-5 flex items-center border border-[#2B2B2B] bg-[#F7F2EA]"
            >
              <Search className="w-4 h-4 text-[#5C5852] ml-3.5 shrink-0" />
              <input
                type="search"
                value={state.searchText}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, searchText: e.target.value }))
                }
                aria-label="Refine fabric search"
                placeholder='Search e.g. "blue ikat", "jacquard sheer", "AF-CT-006"'
                className="flex-1 min-w-0 bg-transparent px-3 py-3 min-h-[46px] text-sm text-[#2B2B2B] outline-none placeholder:text-[#5C5852]"
              />
              {state.searchText && (
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, searchText: '' }))}
                  aria-label="Clear search"
                  className="px-3 min-h-[46px] text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          )}

          {/* Locked Constraints & Preferences Strip (unboxed text, zero pill clutter) */}
          {(result.lockedConstraints.length > 0 ||
            roomLabelSelected ||
            state.looks.length > 0 ||
            activeColourLabels.length > 0 ||
            activeBudgetMeta ||
            state.entryMode === 'room-colour') && (
            <div className="py-4 border-b border-[#D9D1C4] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4A4742]">
              {result.lockedConstraints.length > 0 && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#2B2B2B]">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    Locked:{' '}
                    {result.lockedConstraints
                      .map((c) => `${c.label} — ${c.value}`)
                      .join(' · ')}
                  </span>
                </span>
              )}
              {roomLabelSelected && (
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#5C5852]">
                  Room: {roomLabelSelected}
                </span>
              )}
              {state.looks.length > 0 && (
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#5C5852]">
                  Look:{' '}
                  {state.looks
                    .map((l) => FINDER_LOOKS.find((fl) => fl.id === l)?.label ?? l)
                    .join(' + ')}
                </span>
              )}
              {activeColourLabels.length > 0 && (
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#5C5852]">
                  Colour: {activeColourLabels.join(', ')}
                </span>
              )}
              {activeBudgetMeta && (
                <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#5C5852]">
                  Budget: {activeBudgetMeta.label}/m
                </span>
              )}
            </div>
          )}

          {/* Flat Colour-Block Summary Strip for Entry 3 */}
          {state.entryMode === 'room-colour' && result.wallSwatch && result.harmonyPreview && (
            <div className="mt-6 border border-[#D9D1C4] bg-[#F7F2EA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-stretch gap-1 h-12 w-full sm:w-64 shrink-0 border border-black/15">
                <div
                  className="flex-1 flex items-end p-1"
                  style={{ backgroundColor: result.wallSwatch.hex }}
                  title={`Wall: ${result.wallSwatch.label}`}
                />
                {result.sofaSwatch && (
                  <div
                    className="flex-1 flex items-end p-1"
                    style={{ backgroundColor: result.sofaSwatch.hex }}
                    title={`Sofa: ${result.sofaSwatch.label}`}
                  />
                )}
                {result.harmonyPreview.previewHexes.slice(0, 2).map((hx, idx) => (
                  <div
                    key={`${hx}-${idx}`}
                    className="flex-1"
                    style={{ backgroundColor: hx }}
                    title="Recommended curtain tone"
                  />
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#2B2B2B]">
                  {result.harmonyPreview.label} · Wall: {result.wallSwatch.label}
                  {result.sofaSwatch ? ` · Sofa: ${result.sofaSwatch.label}` : ' · No sofa'}
                </p>
                <p className="text-xs text-[#4A4742] mt-1">{result.harmonyPreview.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setStep('harmony')}
                className="text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] underline underline-offset-4 cursor-pointer shrink-0 self-start sm:self-center"
              >
                Change style
              </button>
            </div>
          )}

          {renderWhatsAppDrawer()}

          {/* No-match explanation state (with closest-price section when budget excludes all matches) */}
          {result.totalAfterRefinement === 0 ? (
            <>
              <div className="mt-8 border border-[#D9D1C4] bg-[#F7F2EA] p-6 sm:p-8 space-y-5">
                <div className="space-y-2">
                  <h2 className="font-display font-bold text-2xl uppercase text-[#2B2B2B]">
                    {result.budgetNoMatch
                      ? `Nothing fits your budget (${activeBudgetMeta?.label ?? ''}/m)`
                      : 'Why nothing appeared'}
                  </h2>
                  <p className="text-sm text-[#4A4742] max-w-2xl leading-relaxed">
                    {result.noMatchReason}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  {result.hasActiveBudget && (
                    <button
                      type="button"
                      onClick={() => setState((prev) => ({ ...prev, budget: 'any' }))}
                      className="bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF] px-6 py-3 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Set Budget to Any
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openWhatsAppDrawer(result.noMatchReason ?? undefined)}
                    className={`inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer ${
                      result.hasActiveBudget
                        ? 'border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#EDE6DA] text-[#2B2B2B]'
                        : 'bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF]'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ask on WhatsApp</span>
                  </button>
                  {(result.hasActiveRefinements || state.colours.length > 0) && (
                    <button
                      type="button"
                      onClick={clearRefinements}
                      className="border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#EDE6DA] text-[#2B2B2B] px-5 py-3 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={goBack}
                    className="border border-[#D9D1C4] hover:border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] px-5 py-3 min-h-[44px] text-[11px] font-medium uppercase tracking-[0.12em] cursor-pointer"
                  >
                    Change last answer
                  </button>
                </div>
              </div>

              {result.budgetNoMatch && result.closestBudgetPicks.length > 0 && (
                <section className="mt-10">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#D9D1C4]">
                    <div>
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#5C5852]">
                        Outside Your Selected Budget
                      </p>
                      <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#2B2B2B] mt-1">
                        Closest Price Available
                      </h2>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#5C5852]">
                      Same item, light level, and needs
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {result.closestBudgetPicks.map((item) =>
                      renderFabricCard(item.pick, item.label)
                    )}
                  </div>
                </section>
              )}
            </>
          ) : (
            <>
              {/* Paired Sheer + Curtain Window Sets (Entry 4 set branch) */}
              {state.item === 'curtain-set' && result.pairedSets.length > 0 && (
                <section className="mt-10">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#D9D1C4]">
                    <div>
                      <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#2B2B2B]">
                        01 · Paired Sheer + Curtain Sets
                      </h2>
                      <p className="text-xs text-[#5C5852] mt-1">
                        Each pair adds both the sheer and curtain drape to your home visit list (max 10 fabrics).
                      </p>
                    </div>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#4A4742] shrink-0">
                      Visit list: {wishlistIds.length} / 10
                    </span>
                  </div>

                  <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {result.pairedSets.map((pair) => {
                      const chosenSheerId =
                        customSheerByPair[pair.id] ?? pair.sheer.fabric.id;
                      const sheerFab =
                        result.matchingSheersForSet.find(
                          (s) => s.fabric.id === chosenSheerId
                        )?.fabric ?? pair.sheer.fabric;
                      const savedRoom = savedSetIds[pair.id];

                      return (
                        <article
                          key={pair.id}
                          className="border border-[#D9D1C4] bg-[#FBF8F3] flex flex-col justify-between"
                        >
                          <div className="grid grid-cols-2 border-b border-[#D9D1C4]">
                            <button
                              type="button"
                              onClick={() => onSelectFabric(sheerFab.id)}
                              className="aspect-[4/3] border-r border-[#D9D1C4] overflow-hidden bg-[#F7F2EA] cursor-pointer"
                            >
                              <FabricSwatch
                                hex={sheerFab.variants[0].hex}
                                accentHex={sheerFab.variants[0].accentHex}
                                weave={sheerFab.weave}
                                opacity={sheerFab.opacity}
                                view="drape"
                                photoUrl={sheerFab.photoUrl}
                                className="w-full h-full"
                                label={sheerFab.name}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectFabric(pair.curtain.fabric.id)}
                              className="aspect-[4/3] overflow-hidden bg-[#F7F2EA] cursor-pointer"
                            >
                              <FabricSwatch
                                hex={pair.curtain.matchedVariant.hex}
                                accentHex={pair.curtain.matchedVariant.accentHex}
                                weave={pair.curtain.fabric.weave}
                                opacity={pair.curtain.fabric.opacity}
                                view="drape"
                                photoUrl={pair.curtain.fabric.photoUrl}
                                className="w-full h-full"
                                label={pair.curtain.fabric.name}
                              />
                            </button>
                          </div>

                          <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                            <div className="space-y-2">
                              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#5C5852]">
                                Sheer + {OPACITY_LABELS[pair.curtain.fabric.opacity]} Curtain
                              </p>
                              <h3 className="font-display font-bold text-base uppercase text-[#2B2B2B]">
                                {sheerFab.name} + {pair.curtain.fabric.name}
                              </h3>
                              <p className="text-xs text-[#4A4742] leading-relaxed tabular-nums">
                                {formatINR(sheerFab.pricePerMetre)}/m sheer ·{' '}
                                {formatINR(pair.curtain.fabric.pricePerMetre)}/m curtain
                              </p>

                              {result.matchingSheersForSet.length > 1 && (
                                <label className="block pt-2">
                                  <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5852] mb-1">
                                    Swap sheer layer
                                  </span>
                                  <select
                                    value={chosenSheerId}
                                    onChange={(e) =>
                                      setCustomSheerByPair((prev) => ({
                                        ...prev,
                                        [pair.id]: e.target.value,
                                      }))
                                    }
                                    className="w-full border border-[#D9D1C4] bg-[#F7F2EA] px-2.5 py-2 min-h-[40px] text-xs text-[#2B2B2B] outline-none"
                                  >
                                    {result.matchingSheersForSet.map((s) => (
                                      <option key={s.fabric.id} value={s.fabric.id}>
                                        {s.fabric.name} ({formatINR(s.fabric.pricePerMetre)}/m)
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}
                            </div>

                            {savedRoom ? (
                              <button
                                type="button"
                                onClick={onGoToCart}
                                className="inline-flex items-center justify-center gap-1.5 w-full bg-[#F7F2EA] border border-[#2B2B2B] text-[#2B2B2B] px-4 py-3 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Added to {savedRoom} · Review Cart</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSavePairSet(pair)}
                                className="w-full bg-[#2B2B2B] hover:bg-[#1E1E1E] text-[#FFFFFF] px-4 py-3 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                              >
                                Add set to room
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 01 / 02 · Best Picks (max 3) */}
              <section className="mt-10">
                <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#D9D1C4]">
                  <h2 className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#2B2B2B]">
                    {state.item === 'curtain-set' ? '02 · Matching Curtain Drapes' : '01 · Best Picks'}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[#5C5852]">
                    Showing {result.bestPicks.length} of {result.totalAfterRefinement}
                  </span>
                </div>

                {state.looks.length >= 2 && (
                  <p className="mt-3 text-xs text-[#5C5852]">
                    Fabrics matching all chosen looks are listed first, followed by single-look matches.
                  </p>
                )}

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {result.bestPicks.map((pick) => renderFabricCard(pick))}
                </div>
              </section>
            </>
          )}

          {/* "See more" toggle with named filters: Colour, Budget, Material, Weave, Design (+ Look, Light level, Room) */}
          {canShowSeeMore && (
            <section className="mt-12 pt-8 border-t border-[#D9D1C4]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setShowMore((v) => !v)}
                  className="inline-flex items-center gap-2.5 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-6 py-3.5 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.14em] cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {showMore
                      ? result.moreMatches.length > 0
                        ? `Hide extra matches (${result.moreMatches.length})`
                        : 'Hide filters'
                      : result.moreMatches.length > 0
                        ? `See more (${result.moreMatches.length}) with filters`
                        : 'See more · Filters'}
                  </span>
                </button>

                {(result.hasActiveRefinements ||
                  result.hasActiveBudget ||
                  state.colours.length > 0) && (
                  <button
                    type="button"
                    onClick={clearRefinements}
                    className="text-xs font-mono uppercase tracking-[0.1em] text-[#2B2B2B] underline underline-offset-4 cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              {showMore && (
                <div className="mt-6 space-y-8">
                  <div className="border border-[#D9D1C4] bg-[#F7F2EA] p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#D9D1C4]">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#2B2B2B]">
                        Filters
                      </p>
                      <p className="text-xs text-[#5C5852]">
                        Your chosen item, light level, and safety needs remain locked.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {/* 1. Colour */}
                      {result.filterCounts.colours.length > 0 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Colour
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  colours: prev.entryMode === 'guided' ? [] : prev.colours,
                                  refineColours: [],
                                }))
                              }
                              className={`inline-flex items-center px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                (state.entryMode === 'guided'
                                  ? state.colours.length === 0
                                  : state.refineColours.length === 0)
                                  ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                  : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                              }`}
                            >
                              Any
                            </button>
                            {result.filterCounts.colours.map((c) => {
                              const useGuided = state.entryMode === 'guided';
                              const active = useGuided
                                ? state.colours.includes(c.id)
                                : state.refineColours.includes(c.id);
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) =>
                                      useGuided
                                        ? {
                                            ...prev,
                                            colours: toggleInArray(prev.colours, c.id),
                                          }
                                        : {
                                            ...prev,
                                            refineColours: toggleInArray(
                                              prev.refineColours,
                                              c.id
                                            ),
                                          }
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  {c.swatch && !c.swatch.startsWith('linear-gradient') && (
                                    <span
                                      className="w-2.5 h-2.5 border border-black/20 shrink-0"
                                      style={{ backgroundColor: c.swatch }}
                                    />
                                  )}
                                  <span>{c.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {c.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 2. Budget */}
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                          Budget (per metre)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {result.filterCounts.budgets.map((b) => {
                            const active = state.budget === b.id;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() =>
                                  setState((prev) => ({
                                    ...prev,
                                    budget: b.id as FinderBudgetId,
                                  }))
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                    : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                }`}
                              >
                                <span>{b.label}</span>
                                <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                  {b.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 3. Material */}
                      {result.filterCounts.materials.length > 0 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Material
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.filterCounts.materials.map((m) => {
                              const active = state.refineMaterials.includes(m.id);
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      refineMaterials: toggleInArray(
                                        prev.refineMaterials,
                                        m.id
                                      ),
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  <span>{m.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {m.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 4. Weave */}
                      {result.filterCounts.weaves.length > 0 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Weave
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.filterCounts.weaves.slice(0, 10).map((wv) => {
                              const active = state.refineWeaves.includes(wv.id);
                              return (
                                <button
                                  key={wv.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      refineWeaves: toggleInArray(
                                        prev.refineWeaves,
                                        wv.id
                                      ),
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  <span>{wv.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {wv.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* 5. Design */}
                      {result.filterCounts.designs.length > 0 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Design
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.filterCounts.designs.map((ds) => {
                              const active = state.refineDesigns.includes(ds.id);
                              return (
                                <button
                                  key={ds.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      refineDesigns: toggleInArray(
                                        prev.refineDesigns,
                                        ds.id
                                      ),
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  <span>{ds.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {ds.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Look */}
                      {result.filterCounts.looks.length > 0 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Look
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.filterCounts.looks.map((lk) => {
                              const active = state.refineLooks.includes(
                                lk.id as FinderLookId
                              );
                              return (
                                <button
                                  key={lk.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      refineLooks: toggleInArray(
                                        prev.refineLooks,
                                        lk.id as FinderLookId
                                      ),
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  <span>{lk.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {lk.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Light level (only when NOT locked by the user's question flow) */}
                      {(!state.lightLevel || state.lightLevel === 'not-sure') &&
                        result.filterCounts.opacities.length > 1 && (
                          <div>
                            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                              Light level
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {result.filterCounts.opacities.map((op) => {
                                const active = state.refineOpacities.includes(
                                  op.id as OpacityLevel
                                );
                                return (
                                  <button
                                    key={op.id}
                                    type="button"
                                    onClick={() =>
                                      setState((prev) => ({
                                        ...prev,
                                        refineOpacities: toggleInArray(
                                          prev.refineOpacities,
                                          op.id as OpacityLevel
                                        ),
                                      }))
                                    }
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                      active
                                        ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                        : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                    }`}
                                  >
                                    <span>{op.label}</span>
                                    <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                      {op.count}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      {/* Rooms */}
                      {result.filterCounts.rooms.length > 1 && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] mb-2">
                            Room
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {result.filterCounts.rooms.map((rm) => {
                              const active = state.refineRooms.includes(
                                rm.id as SpaceRoom
                              );
                              return (
                                <button
                                  key={rm.id}
                                  type="button"
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      refineRooms: toggleInArray(
                                        prev.refineRooms,
                                        rm.id as SpaceRoom
                                      ),
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs border cursor-pointer transition-colors ${
                                    active
                                      ? 'bg-[#2B2B2B] text-[#FFFFFF] border-[#2B2B2B]'
                                      : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                                  }`}
                                >
                                  <span>{rm.label}</span>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {rm.count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {result.moreMatches.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {result.moreMatches.map((pick) => renderFabricCard(pick))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {renderCompareTray()}
        {renderCompareDrawer()}
      </div>
    );
  }

  /* ═══════════════════════════════════════════════════════════════════════
     ONE QUESTION PER SCREEN — Back + "Not sure" consistently everywhere
     ═══════════════════════════════════════════════════════════════════════ */
  const totalSteps = Math.max(1, sequence.length - 1);
  const stepNumber = step === 'entry' ? 0 : Math.max(1, currentIdx + 1);
  const progressPct = step === 'entry' ? 0 : Math.min(100, (stepNumber / totalSteps) * 100);

  const handleNotSure = () => {
    switch (step) {
      case 'search':
        startEntry('guided');
        break;
      case 'item': {
        const next = { ...state, item: undefined };
        setState(next);
        goNextFrom('item', next);
        break;
      }
      case 'room': {
        const next = { ...state, room: 'not-sure' as const };
        setState(next);
        goNextFrom('room', next);
        break;
      }
      case 'need': {
        const next = { ...state, needs: [] };
        setState(next);
        goNextFrom('need', next);
        break;
      }
      case 'look': {
        const next = { ...state, looks: [] };
        setState(next);
        goNextFrom('look', next);
        break;
      }
      case 'colour': {
        const next = { ...state, colours: [] };
        setState(next);
        goNextFrom('colour', next);
        break;
      }
      case 'budget': {
        const next: UnifiedFinderState = { ...state, budget: 'any' };
        setState(next);
        goNextFrom('budget', next);
        break;
      }
      case 'wallColour': {
        const next = { ...state, wallColourId: 'white-ivory' };
        setState(next);
        goNextFrom('wallColour', next);
        break;
      }
      case 'sofaColour': {
        const next = { ...state, sofaColourId: 'no-sofa' };
        setState(next);
        goNextFrom('sofaColour', next);
        break;
      }
      case 'harmony': {
        const next = { ...state, harmonyStyle: 'gentle-contrast' as RoomHarmonyStyle };
        setState(next);
        goNextFrom('harmony', next);
        break;
      }
      case 'curtainStart': {
        const next: UnifiedFinderState = {
          ...state,
          curtainBranch: 'light',
          item: 'curtains',
        };
        setState(next);
        setStep('lightLevel');
        break;
      }
      case 'lightLevel': {
        const next = { ...state, lightLevel: 'not-sure' as const };
        setState(next);
        goNextFrom('lightLevel', next);
        break;
      }
      default:
        break;
    }
  };

  return (
    <div className="bg-[#FBF8F3] min-h-[82vh] flex flex-col justify-between pb-24 lg:pb-14">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 flex-1 flex flex-col justify-between">
        <div>
          {/* Top hairline */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#D9D1C4] text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#5C5852]">
            <span>ALFY HOMES / FIND FABRIC</span>
            {step !== 'entry' && (
              <button
                type="button"
                onClick={resetAll}
                className="text-[#2B2B2B] hover:underline underline-offset-4 cursor-pointer"
              >
                All 4 ways
              </button>
            )}
          </div>

          <div className="w-full h-[2px] bg-[#D9D1C4] overflow-hidden">
            <div
              className="h-full bg-[#B08D57] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div key={step} className="pt-8 sm:pt-12">
            {/* ── ENTRY CHOOSER: 4 WAYS INTO ONE FINDER ── */}
            {step === 'entry' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-3">
                  One Finder · Four Ways In
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2.1rem,4.6vw,4rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.96] text-balance">
                  How would you like to find your fabric?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Every option searches the same saved catalogue and shows the same clear results.
                </p>

                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D9D1C4]">
                  <button
                    type="button"
                    onClick={() => startEntry('search')}
                    className="group p-7 sm:p-8 border-r border-b border-[#D9D1C4] bg-[#2B2B2B] text-[#FFFFFF] hover:bg-[#1E1E1E] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-white/70">
                      <span>01</span>
                      <Search className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-2xl uppercase">
                        I know what I want
                      </h2>
                      <p className="mt-2 text-xs text-white/80 leading-relaxed">
                        Search by name, code, material, weave, design, colour, or combinations like &ldquo;blue ikat&rdquo; or &ldquo;jacquard sheer&rdquo;.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]">
                      <span>Start search</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEntry('guided')}
                    className="group p-7 sm:p-8 border-r border-b border-[#D9D1C4] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                      <span>02</span>
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-2xl uppercase">
                        Help me choose
                      </h2>
                      <p className="mt-2 text-xs text-[#4A4742] leading-relaxed">
                        Step through item, room, practical needs, look, and optional colour and budget — one calm question per screen.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]">
                      <span>Guide me</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEntry('room-colour')}
                    className="group p-7 sm:p-8 border-r border-b border-[#D9D1C4] bg-[#F7F2EA] hover:bg-[#EDE6DA] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                      <span>03</span>
                      <Palette className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-2xl uppercase">
                        Match my room colours
                      </h2>
                      <p className="mt-2 text-xs text-[#4A4742] leading-relaxed">
                        Tap your wall and sofa colours to compare Blend, Gentle contrast, and Bold curtain tones using flat colour blocks.
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]">
                        <span>Match colours</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                      <div className="flex h-4 w-20 border border-black/15 shrink-0" aria-hidden="true">
                        <span className="flex-1 bg-[#F4F1EA]" />
                        <span className="flex-1 bg-[#6E4A35]" />
                        <span className="flex-1 bg-[#35506A]" />
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEntry('curtains')}
                    className="group p-7 sm:p-8 border-r border-b border-[#D9D1C4] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] transition-colors text-left flex flex-col justify-between gap-6 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                      <span>04</span>
                      <SunMedium className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-2xl uppercase">
                        Curtains
                      </h2>
                      <p className="mt-2 text-xs text-[#4A4742] leading-relaxed">
                        Start by light level (sheer, light-filtering, dimout, blackout), look, or room — or build a Sheer + curtain set.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]">
                      <span>Choose curtains</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* ── ENTRY 1: SEARCH ("I KNOW WHAT I WANT") ── */}
            {step === 'search' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2">
                  I know what I want
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What fabric are you searching for?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Type a name, code, material, weave, design, colour, or use — combinations like &ldquo;blue ikat&rdquo; or &ldquo;jacquard sheer&rdquo; match every word together.
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setShowMore(false);
                    setStep('results');
                  }}
                  className="mt-8 flex flex-col sm:flex-row gap-3"
                >
                  <div className="flex items-center flex-1 border-2 border-[#2B2B2B] bg-[#FBF8F3]">
                    <Search className="w-4 h-4 text-[#5C5852] ml-4 shrink-0" />
                    <input
                      type="search"
                      autoFocus
                      value={state.searchText}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, searchText: e.target.value }))
                      }
                      aria-label="Search fabrics by name, code, material, weave, design, colour, or use"
                      placeholder='e.g. "blue ikat", "jacquard sheer", "AF-CT-006"'
                      className="flex-1 min-w-0 px-3 py-4 min-h-[52px] text-base bg-transparent text-[#2B2B2B] outline-none placeholder:text-[#5C5852]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-8 py-4 min-h-[52px] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer shrink-0 transition-colors"
                  >
                    <span>Show Fabrics</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                {state.searchText.trim().length > 0 && (
                  <p className="mt-3 font-mono text-xs text-[#5C5852] tabular-nums">
                    {result.totalAfterRefinement}{' '}
                    {result.totalAfterRefinement === 1 ? 'saved fabric matches' : 'saved fabrics match'}{' '}
                    &ldquo;{state.searchText.trim()}&rdquo;
                  </p>
                )}

                <div className="mt-8 pt-6 border-t border-[#D9D1C4]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C5852] mb-3">
                    Try a combination
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EXAMPLE_SEARCHES.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => {
                          setState((prev) => ({ ...prev, searchText: ex }));
                          setShowMore(false);
                          setStep('results');
                        }}
                        className="px-4 py-2.5 min-h-[42px] border border-[#D9D1C4] bg-[#F7F2EA] hover:border-[#2B2B2B] text-xs font-mono text-[#2B2B2B] cursor-pointer transition-colors"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── QUESTION: ITEM (Guided step 1) ── */}
            {step === 'item' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps}
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What are you dressing?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Your item stays locked so we only show suitable fabrics.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D9D1C4]">
                  {FINDER_ITEMS.map((item) => {
                    const active = state.item === item.id;
                    const count = fabrics.filter((f) =>
                      isFabricEligibleForItem(f, item.id)
                    ).length;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          const next: UnifiedFinderState = {
                            ...state,
                            item: item.id,
                            needs: [],
                          };
                          setState(next);
                          goNextFrom('item', next);
                        }}
                        className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-4 min-h-[140px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {item.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums ${
                                active ? 'text-white/75' : 'text-[#5C5852]'
                              }`}
                            >
                              {count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              active ? 'text-white/80' : 'text-[#4A4742]'
                            }`}
                          >
                            {item.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: CURTAIN START BRANCH (Entry 4 step 1) ── */}
            {step === 'curtainStart' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2">
                  Curtains
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  How would you like to start curtains?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Pick your starting point, or pair a daylight sheer with a curtain as one set.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D9D1C4]">
                  {(
                    [
                      {
                        id: 'light' as CurtainStartBranch,
                        title: 'By light level',
                        detail: 'Sheer, light-filtering, dimout, or blackout.',
                        item: 'curtains' as FinderItemChoice,
                      },
                      {
                        id: 'look' as CurtainStartBranch,
                        title: 'By look',
                        detail: 'Plain, textured, patterned, or embellished.',
                        item: 'curtains' as FinderItemChoice,
                      },
                      {
                        id: 'room' as CurtainStartBranch,
                        title: 'By room',
                        detail: 'Living room, bedroom, dining, study, or balcony.',
                        item: 'curtains' as FinderItemChoice,
                      },
                      {
                        id: 'set' as CurtainStartBranch,
                        title: 'Sheer + curtain set',
                        detail: 'Match one daylight sheer and one curtain drape as one window set.',
                        item: 'curtain-set' as FinderItemChoice,
                      },
                    ] as const
                  ).map((opt) => {
                    const active = state.curtainBranch === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const next: UnifiedFinderState = {
                            ...state,
                            entryMode: 'curtains',
                            curtainBranch: opt.id,
                            item: opt.item,
                            room: undefined,
                            lightLevel: undefined,
                            looks: [],
                          };
                          setState(next);
                          goNextFrom('curtainStart', next);
                        }}
                        className={`group p-7 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-5 min-h-[150px] ${
                          opt.id === 'set'
                            ? 'bg-[#2B2B2B] text-[#FFFFFF] hover:bg-[#1E1E1E]'
                            : active
                              ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                              : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h2 className="font-display font-bold text-2xl uppercase">
                            {opt.title}
                          </h2>
                          {opt.id === 'set' ? (
                            <Layers className="w-5 h-5 shrink-0" />
                          ) : (
                            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                          )}
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            opt.id === 'set' || active ? 'text-white/80' : 'text-[#4A4742]'
                          }`}
                        >
                          {opt.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: ROOM ── */}
            {step === 'room' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps}
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which room is this for?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Only fabrics tagged for that room are matched.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D9D1C4]">
                  {FINDER_ROOMS.map((rm) => {
                    const active = state.room === rm.id;
                    const count = fabrics.filter(
                      (f) =>
                        isFabricEligibleForItem(f, state.item) &&
                        f.rooms.includes(rm.id)
                    ).length;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => {
                          const next = { ...state, room: rm.id };
                          setState(next);
                          goNextFrom('room', next);
                        }}
                        className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors min-h-[126px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display font-bold text-xl uppercase">
                            {rm.label}
                          </h2>
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              active ? 'text-white/75' : 'text-[#5C5852]'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                        <p
                          className={`mt-2 text-xs leading-relaxed ${
                            active ? 'text-white/80' : 'text-[#4A4742]'
                          }`}
                        >
                          {rm.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: NEED (depends strictly on chosen item!) ── */}
            {step === 'need' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps}
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What matters most for this piece?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Select one or more needs. Safety and care needs stay locked — we only match fabrics with saved tags.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D9D1C4]">
                  {getNeedsForItem(state.item).map((needId) => {
                    const meta = FINDER_NEEDS_META[needId];
                    const selected = state.needs.includes(needId);
                    const count = countNeedMatches(fabrics, state.item, state.room, needId);
                    return (
                      <button
                        key={needId}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            needs: toggleInArray(prev.needs, needId),
                          }))
                        }
                        className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-4 min-h-[132px] ${
                          selected
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-lg uppercase">
                              {meta.label}
                            </h2>
                            <span
                              className={`font-mono text-[11px] tabular-nums shrink-0 ${
                                selected ? 'text-white/80' : 'text-[#5C5852]'
                              }`}
                            >
                              {count === 0 && meta.requiresTag ? '0 tagged' : count}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4A4742]'
                            }`}
                          >
                            {meta.detail}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
                          {selected ? 'Selected' : 'Tap to select'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: LIGHT LEVEL (Entry 4 Curtains & Sets) ── */}
            {step === 'lightLevel' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps}
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  {state.item === 'curtain-set'
                    ? 'How dark should the curtain layer be?'
                    : 'How much light should come through?'}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Your light choice stays locked in the results.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D9D1C4]">
                  {LIGHT_LEVEL_OPTIONS.filter((opt) =>
                    state.item === 'curtain-set' ? opt.id !== 'sheer' : true
                  ).map((opt) => {
                    const active = state.lightLevel === opt.id;
                    const count = fabrics.filter((f) => {
                      if (!isFabricEligibleForItem(f, state.item)) return false;
                      if (state.room && state.room !== 'not-sure' && !f.rooms.includes(state.room)) {
                        return false;
                      }
                      return f.opacity === opt.id;
                    }).length;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const next: UnifiedFinderState = {
                            ...state,
                            lightLevel: opt.id,
                          };
                          setState(next);
                          goNextFrom('lightLevel', next);
                        }}
                        className={`p-7 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors min-h-[136px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display font-bold text-2xl uppercase">
                            {opt.label}
                          </h2>
                          <span
                            className={`font-mono text-xs tabular-nums ${
                              active ? 'text-white/75' : 'text-[#5C5852]'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                        <p
                          className={`mt-2 text-xs leading-relaxed ${
                            active ? 'text-white/80' : 'text-[#4A4742]'
                          }`}
                        >
                          {opt.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: LOOK (Multi-select: plain, textured, patterned, embellished) ── */}
            {step === 'look' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps}
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  Which look appeals to you?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Pick one or more. If you select two, fabrics with both appear first, followed by single-look matches.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D9D1C4]">
                  {FINDER_LOOKS.map((lk) => {
                    const selected = state.looks.includes(lk.id);
                    return (
                      <button
                        key={lk.id}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            looks: toggleInArray(prev.looks, lk.id),
                          }))
                        }
                        className={`p-7 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex items-start justify-between gap-4 min-h-[136px] ${
                          selected
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div>
                          <h2 className="font-display font-bold text-2xl uppercase">
                            {lk.label}
                          </h2>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              selected ? 'text-white/80' : 'text-[#4A4742]'
                            }`}
                          >
                            {lk.detail}
                          </p>
                        </div>
                        <span
                          className={`w-6 h-6 border flex items-center justify-center shrink-0 mt-1 ${
                            selected
                              ? 'border-white bg-[#FBF8F3] text-[#2B2B2B]'
                              : 'border-[#D9D1C4]'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: OPTIONAL COLOUR (Guided step 5) ── */}
            {step === 'colour' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps} · Optional
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  Do you have a colour in mind?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Pick one or more colour groups, or tap Any to keep every saved shade open.
                </p>

                <div className="mt-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-[#D9D1C4]">
                  <button
                    type="button"
                    onClick={() => {
                      const next: UnifiedFinderState = { ...state, colours: [] };
                      setState(next);
                      goNextFrom('colour', next);
                    }}
                    className={`p-4 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 min-h-[118px] ${
                      state.colours.length === 0
                        ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                        : 'bg-[#F7F2EA] hover:bg-[#EDE6DA] text-[#2B2B2B]'
                    }`}
                  >
                    <span
                      className={`block w-full h-14 border border-dashed flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.14em] ${
                        state.colours.length === 0 ? 'border-white/50 text-white/90' : 'border-[#B08D57] text-[#4A4742]'
                      }`}
                    >
                      All shades
                    </span>
                    <span className="font-display font-bold text-sm uppercase">
                      Any
                    </span>
                  </button>

                  {taxonomy.colours.map((col) => {
                    const selected = state.colours.includes(col.id);
                    const count = countGuidedColourMatches(fabrics, state, col.id);
                    const isGrad = col.swatch?.startsWith('linear-gradient');
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            colours: toggleInArray(prev.colours, col.id),
                          }))
                        }
                        className={`p-4 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 min-h-[118px] ${
                          selected
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <span
                          className="relative block w-full h-14 border border-black/15"
                          style={isGrad ? { backgroundImage: col.swatch } : { backgroundColor: col.swatch }}
                          aria-hidden="true"
                        >
                          {selected && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 bg-[#2B2B2B] text-[#FFFFFF] flex items-center justify-center border border-white/70">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </span>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display font-bold text-sm uppercase truncate">
                            {col.label}
                          </span>
                          <span
                            className={`font-mono text-[11px] tabular-nums shrink-0 ${
                              selected ? 'text-white/75' : 'text-[#5C5852]'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── QUESTION: OPTIONAL BUDGET PER METRE (Guided step 6) ── */}
            {step === 'budget' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Step {stepNumber} of {totalSteps} · Optional
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What is your budget per metre?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-2xl">
                  Choose a price range or tap Any. If nothing fits your budget, we will say so and show the closest saved price clearly labelled.
                </p>

                <div className="mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#D9D1C4]">
                  <button
                    type="button"
                    onClick={() => {
                      const next: UnifiedFinderState = { ...state, budget: 'any' };
                      setState(next);
                      goNextFrom('budget', next);
                    }}
                    className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-4 min-h-[132px] ${
                      state.budget === 'any'
                        ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                        : 'bg-[#F7F2EA] hover:bg-[#EDE6DA] text-[#2B2B2B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display font-bold text-xl uppercase">
                        Any
                      </h2>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          state.budget === 'any' ? 'text-white/75' : 'text-[#5C5852]'
                        }`}
                      >
                        {countGuidedBudgetMatches(fabrics, state, 'any')}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        state.budget === 'any' ? 'text-white/80' : 'text-[#4A4742]'
                      }`}
                    >
                      Show saved fabrics across all price points.
                    </p>
                  </button>

                  {FINDER_BUDGET_OPTIONS.map((opt) => {
                    const active = state.budget === opt.id;
                    const count = countGuidedBudgetMatches(fabrics, state, opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const next: UnifiedFinderState = { ...state, budget: opt.id };
                          setState(next);
                          goNextFrom('budget', next);
                        }}
                        className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-4 min-h-[132px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display font-bold text-xl uppercase tabular-nums">
                            {opt.label}
                          </h2>
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              active ? 'text-white/75' : 'text-[#5C5852]'
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            active ? 'text-white/80' : 'text-[#4A4742]'
                          }`}
                        >
                          {opt.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── ENTRY 3 STEP 1: WALL COLOUR ── */}
            {step === 'wallColour' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Match my room colours · Step 1 of 3
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What colour are your walls?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Tap the closest flat colour tone below. No photos needed.
                </p>

                <div className="mt-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-[#D9D1C4]">
                  {palette.map((sw) => {
                    const active = state.wallColourId === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => {
                          const next = {
                            ...state,
                            item: 'curtains' as FinderItemChoice,
                            wallColourId: sw.id,
                          };
                          setState(next);
                          goNextFrom('wallColour', next);
                        }}
                        className={`p-4 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col gap-3 min-h-[116px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <span
                          className="block w-full h-14 border border-black/15"
                          style={{ backgroundColor: sw.hex }}
                          aria-hidden="true"
                        />
                        <span className="font-display font-bold text-sm uppercase truncate">
                          {sw.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── ENTRY 3 STEP 2: SOFA COLOUR OR NO SOFA ── */}
            {step === 'sofaColour' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Match my room colours · Step 2 of 3
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  What colour is your sofa?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Pick the closest seating colour, or tap No sofa for bedrooms and bare windows.
                </p>

                <div className="mt-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 border-t border-l border-[#D9D1C4]">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...state, sofaColourId: 'no-sofa' };
                      setState(next);
                      goNextFrom('sofaColour', next);
                    }}
                    className={`p-4 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-3 min-h-[116px] ${
                      state.sofaColourId === 'no-sofa'
                        ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                        : 'bg-[#F7F2EA] hover:bg-[#EDE6DA] text-[#2B2B2B]'
                    }`}
                  >
                    <span className="block w-full h-14 border border-dashed border-[#B08D57] flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.14em]">
                      Wall only
                    </span>
                    <span className="font-display font-bold text-sm uppercase">
                      No sofa
                    </span>
                  </button>

                  {palette.map((sw) => {
                    const active = state.sofaColourId === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => {
                          const next = { ...state, sofaColourId: sw.id };
                          setState(next);
                          goNextFrom('sofaColour', next);
                        }}
                        className={`p-4 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col gap-3 min-h-[116px] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        <span
                          className="block w-full h-14 border border-black/15"
                          style={{ backgroundColor: sw.hex }}
                          aria-hidden="true"
                        />
                        <span className="font-display font-bold text-sm uppercase truncate">
                          {sw.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── ENTRY 3 STEP 3: BLEND / GENTLE CONTRAST / BOLD (flat colour-block previews!) ── */}
            {step === 'harmony' && (
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#5C5852] mb-2 tabular-nums">
                  Match my room colours · Step 3 of 3
                </p>
                <h1 className="font-display font-extrabold text-[clamp(2rem,4.4vw,3.5rem)] text-[#2B2B2B] uppercase tracking-[-0.03em] leading-[0.98]">
                  How should the curtains look?
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#4A4742] max-w-xl">
                  Flat colour-block previews of your wall{state.sofaColourId && state.sofaColourId !== 'no-sofa' ? ', sofa,' : ''} and suggested curtain tones.
                </p>

                <div className="mt-9 grid grid-cols-1 md:grid-cols-3 border-t border-l border-[#D9D1C4]">
                  {harmonyPreviews.map((hp) => {
                    const wallHex =
                      palette.find((p) => p.id === state.wallColourId)?.hex ?? '#F4F1EA';
                    const sofaHex =
                      state.sofaColourId && state.sofaColourId !== 'no-sofa'
                        ? palette.find((p) => p.id === state.sofaColourId)?.hex
                        : undefined;
                    const active = state.harmonyStyle === hp.style;

                    return (
                      <button
                        key={hp.style}
                        type="button"
                        onClick={() => {
                          const next: UnifiedFinderState = {
                            ...state,
                            item: 'curtains',
                            harmonyStyle: hp.style,
                          };
                          setState(next);
                          goNextFrom('harmony', next);
                        }}
                        className={`p-6 border-r border-b border-[#D9D1C4] text-left cursor-pointer transition-colors flex flex-col justify-between gap-5 ${
                          active
                            ? 'bg-[#2B2B2B] text-[#FFFFFF]'
                            : 'bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B]'
                        }`}
                      >
                        {/* Pure flat architectural colour-block preview (NO photos, NO AI) */}
                        <div className="space-y-1.5">
                          <div className="grid grid-cols-12 h-28 border border-black/15">
                            <div
                              className="col-span-5 flex flex-col justify-end p-2"
                              style={{ backgroundColor: wallHex }}
                            >
                              <span className="inline-block px-1 py-0.5 bg-white/85 text-[#2B2B2B] font-mono text-[9px] uppercase tracking-[0.08em] self-start">
                                Wall
                              </span>
                            </div>
                            {sofaHex ? (
                              <div
                                className="col-span-3 flex flex-col justify-end p-1.5 border-l border-black/10"
                                style={{ backgroundColor: sofaHex }}
                              >
                                <span className="inline-block px-1 py-0.5 bg-white/85 text-[#2B2B2B] font-mono text-[9px] uppercase tracking-[0.06em] self-start">
                                  Sofa
                                </span>
                              </div>
                            ) : null}
                            <div
                              className={`${sofaHex ? 'col-span-4' : 'col-span-7'} grid grid-rows-3 border-l border-black/10`}
                            >
                              {hp.previewHexes.map((hx, idx) => (
                                <div
                                  key={`${hx}-${idx}`}
                                  style={{ backgroundColor: hx }}
                                />
                              ))}
                            </div>
                          </div>
                          <p
                            className={`font-mono text-[10px] uppercase tracking-[0.1em] ${
                              active ? 'text-white/70' : 'text-[#5C5852]'
                            }`}
                          >
                            Flat colour preview · Curtain tones on right
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-bold text-xl uppercase">
                              {hp.label}
                            </h2>
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                active ? 'text-white/75' : 'text-[#5C5852]'
                              }`}
                            >
                              {hp.matchCount}
                            </span>
                          </div>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              active ? 'text-white/80' : 'text-[#4A4742]'
                            }`}
                          >
                            {hp.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Persistent Controls: Back, "Not sure", and Continue on multi-select steps */}
        {step !== 'entry' && (
          <div className="mt-10 pt-5 border-t border-[#D9D1C4] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-2 border border-[#D9D1C4] hover:border-[#2B2B2B] bg-[#FBF8F3] px-5 py-3 min-h-[44px] text-[11px] font-mono uppercase tracking-[0.12em] text-[#2B2B2B] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleNotSure}
                className="px-4 py-3 min-h-[44px] text-xs font-mono uppercase tracking-[0.1em] text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 cursor-pointer"
              >
                Not sure
              </button>

              {(step === 'need' || step === 'look' || step === 'colour') && (
                <button
                  type="button"
                  onClick={() => goNextFrom(step, state)}
                  className="inline-flex items-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-6 py-3 min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
                >
                  <span>
                    {sequence[currentIdx + 1] === 'results' ? 'See Picks' : 'Continue'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
