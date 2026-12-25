import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { formatINR } from '../data/fabrics';
import { MAX_SWATCHES, SAVED_CATEGORY_OPTIONS } from '../lib/selectionRules';
import {
  LINING_CHOICE_LABELS,
  buildLiningFieldsForCartOrOrder,
  isLiningEligibleFabric,
} from '../lib/lining';
import {
  PRESET_PROJECT_ROOMS,
  SELECT_LATER_ROOM,
  type CartItemMode,
  type CurtainLiningChoice,
  type Fabric,
  type LiningConfig,
  type SavedItemCategory,
  type SavedItemIntent,
} from '../types';
import { CurtainLiningSelector } from './CurtainLiningSelector';
import { FabricSwatch } from './FabricSwatch';

interface RoomAssignModalProps {
  open: boolean;
  fabric: Fabric | null;
  initialVariantId?: string;
  initialMode?: CartItemMode;
  initialMetres?: number;
  initialRoom?: string;
  initialLiningChoice?: CurtainLiningChoice;
  liningConfig?: LiningConfig;
  existingRooms: string[];
  currentSwatchCount?: number;
  onClose: () => void;
  onConfirm: (payload: {
    room: string;
    fabric: Fabric;
    variantId: string;
    mode: CartItemMode;
    category: SavedItemCategory;
    intent: SavedItemIntent;
    measurementNeeded?: boolean;
    metres: number;
    note?: string;
    liningChoice?: CurtainLiningChoice;
    liningMetres?: number | null;
    liningPricePerMetre?: number;
    liningWidthCm?: number;
    liningStitchingCharge?: number;
  }) => void;
}

function inferDefaultCategory(fabric: Fabric, initialMode?: CartItemMode): SavedItemCategory {
  if (initialMode === 'sheers') return 'sheers';
  if (initialMode === 'upholstery') return 'upholstery';
  if (initialMode === 'curtains') return 'curtains';
  if (fabric.opacity === 'sheer' || fabric.material === 'sheer') return 'sheers';
  if (fabric.use === 'upholstery') return 'upholstery';
  if (fabric.applications?.includes('light-upholstery')) return 'light-upholstery';
  return 'curtains';
}

export function RoomAssignModal({
  open,
  fabric,
  initialVariantId,
  initialMode,
  initialMetres = 4,
  initialRoom,
  initialLiningChoice = 'none',
  liningConfig,
  existingRooms,
  currentSwatchCount = 0,
  onClose,
  onConfirm,
}: RoomAssignModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [category, setCategory] = useState<SavedItemCategory>('curtains');
  const [intent, setIntent] = useState<SavedItemIntent>('order');
  const [liningChoice, setLiningChoice] = useState<CurtainLiningChoice>('none');
  const [measurementNeeded, setMeasurementNeeded] = useState(false);
  const [metresStr, setMetresStr] = useState(String(initialMetres || 4));
  const [selectedRoom, setSelectedRoom] = useState<string>('Living Room');
  const [showNewRoomInput, setShowNewRoomInput] = useState(false);
  const [customRoomName, setCustomRoomName] = useState('');
  const [note, setNote] = useState('');
  const [swatchLimitMsg, setSwatchLimitMsg] = useState<string | null>(null);

  const swatchCapReached = currentSwatchCount >= MAX_SWATCHES;

  useEffect(() => {
    if (!open || !fabric) return;
    const defaultCategory = inferDefaultCategory(fabric, initialMode);
    setSelectedVariantId(initialVariantId || fabric.variants[0]?.id || '');
    setCategory(defaultCategory);
    setLiningChoice(
      isLiningEligibleFabric(fabric, defaultCategory)
        ? initialLiningChoice
        : 'none'
    );
    const wantsSwatch = initialMode === 'swatch';
    if (wantsSwatch && currentSwatchCount < MAX_SWATCHES) {
      setIntent('swatch');
      setSwatchLimitMsg(null);
    } else {
      setIntent('order');
      setSwatchLimitMsg(
        wantsSwatch && currentSwatchCount >= MAX_SWATCHES
          ? `You already have ${MAX_SWATCHES} swatches saved (maximum). Added as "Order fabric" instead — you can remove a swatch in My Rooms or Cart.`
          : null
      );
    }
    setMeasurementNeeded(false);
    setMetresStr(String(initialMetres > 0 ? initialMetres : 4));
    const fallbackRoom =
      initialRoom ||
      existingRooms[0] ||
      (fabric.rooms.includes('bedroom') && !fabric.rooms.includes('living')
        ? 'Bedroom'
        : 'Living Room');
    setSelectedRoom(fallbackRoom);
    setShowNewRoomInput(false);
    setCustomRoomName('');
    setNote('');
  }, [
    open,
    fabric,
    initialVariantId,
    initialMode,
    initialMetres,
    initialRoom,
    initialLiningChoice,
    existingRooms,
    currentSwatchCount,
  ]);

  const roomOptions = useMemo(() => {
    const merged = new Set<string>();
    for (const r of existingRooms) {
      if (r.trim()) merged.add(r.trim());
    }
    for (const r of PRESET_PROJECT_ROOMS) {
      merged.add(r);
    }
    return Array.from(merged);
  }, [existingRooms]);

  if (!open || !fabric) return null;

  const variant =
    fabric.variants.find((v) => v.id === selectedVariantId) ?? fabric.variants[0];
  const parsedMetres = Math.max(1, Math.round(parseFloat(metresStr) || 1));

  const handleIntentChange = (next: SavedItemIntent) => {
    if (next === 'swatch' && swatchCapReached) {
      setSwatchLimitMsg(
        `Maximum ${MAX_SWATCHES} swatches per selection. Remove or switch an existing swatch first.`
      );
      return;
    }
    setSwatchLimitMsg(null);
    setIntent(next);
  };

  const canAddLining = isLiningEligibleFabric(fabric, category);

  const handleConfirm = () => {
    const resolvedRoom = showNewRoomInput
      ? customRoomName.trim() || 'Other'
      : selectedRoom;

    const legacyMode: CartItemMode =
      intent === 'swatch'
        ? 'swatch'
        : category === 'sheers'
          ? 'sheers'
          : category === 'upholstery' || category === 'light-upholstery'
            ? 'upholstery'
            : 'curtains';

    const liningFields =
      intent === 'order' && canAddLining
        ? buildLiningFieldsForCartOrOrder(liningChoice, liningConfig)
        : {};

    onConfirm({
      room: resolvedRoom,
      fabric,
      variantId: variant.id,
      mode: legacyMode,
      category,
      intent,
      measurementNeeded: intent === 'order' ? measurementNeeded : false,
      metres: intent === 'swatch' ? 0 : parsedMetres,
      note: note.trim() || undefined,
      ...liningFields,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-assign-title"
    >
      <div className="w-full max-w-lg bg-[#FBF8F3] border border-[#B08D57]/60 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#B08D57]/55">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 border border-[#D9D1C4] overflow-hidden bg-[#F7F2EA]">
              <FabricSwatch
                hex={variant.hex}
                accentHex={variant.accentHex}
                weave={fabric.weave}
                opacity={fabric.opacity}
                view="flat"
                photoUrl={fabric.photoUrl}
                className="w-full h-full"
                label={fabric.name}
              />
            </div>
            <div className="min-w-0">
              <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852]">
                Save to your room card
              </p>
              <h2
                id="room-assign-title"
                className="font-display font-bold text-lg sm:text-xl uppercase text-[#2B2B2B] truncate"
              >
                Choose room &amp; category
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room picker"
            className="p-1.5 text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-3 text-xs border-b border-[#D9D1C4] pb-3">
            <span className="font-medium text-[#2B2B2B]">
              {fabric.name} · {variant.name}
            </span>
            <span className="font-mono tabular-nums text-[#5C5852]">
              {formatINR(fabric.pricePerMetre)}/m
            </span>
          </div>

          {/* Shade selection */}
          {fabric.variants.length > 1 && (
            <div>
              <p className="text-xs font-medium text-[#5C5852] mb-2">
                Shade: <span className="text-[#2B2B2B]">{variant.name}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {fabric.variants.map((v) => {
                  const active = v.id === variant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      title={v.name}
                      className={`w-8 h-8 border p-0.5 cursor-pointer transition-colors ${
                        active ? 'border-[#B08D57] ring-1 ring-[#B08D57]' : 'border-[#D9D1C4] hover:border-[#2B2B2B]'
                      }`}
                    >
                      <span
                        className="block w-full h-full"
                        style={{ backgroundColor: v.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1. Room choices */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-medium text-[#5C5852]">
                1. Room {existingRooms.length > 0 ? '(includes your saved rooms)' : ''}
              </span>
              <button
                type="button"
                onClick={() => setShowNewRoomInput((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2B2B2B] underline underline-offset-4 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add new room</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {roomOptions.map((roomName) => {
                const isExisting = existingRooms.includes(roomName);
                const active = !showNewRoomInput && selectedRoom === roomName;
                return (
                  <button
                    key={roomName}
                    type="button"
                    onClick={() => {
                      setShowNewRoomInput(false);
                      setSelectedRoom(roomName);
                    }}
                    className={`px-3 py-2.5 text-left text-xs border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                        : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                    }`}
                  >
                    <span className="truncate">
                      {roomName}
                      {isExisting ? ' (saved)' : ''}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setShowNewRoomInput(false);
                  setSelectedRoom(SELECT_LATER_ROOM);
                }}
                className={`col-span-2 px-3 py-2 text-left text-xs border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  !showNewRoomInput && selectedRoom === SELECT_LATER_ROOM
                    ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                    : 'bg-[#FBF8F3] text-[#5C5852] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                <span>{SELECT_LATER_ROOM} — assign room later</span>
                {!showNewRoomInput && selectedRoom === SELECT_LATER_ROOM && (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>

            {showNewRoomInput && (
              <div className="mt-3">
                <label className="block text-xs text-[#5C5852] mb-1">
                  New room or space name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={customRoomName}
                  onChange={(e) => setCustomRoomName(e.target.value)}
                  placeholder="e.g., Parents' Bedroom, Pooja Room, Lounge..."
                  className="w-full bg-[#F7F2EA] border border-[#2B2B2B] px-3 py-2 text-sm text-[#2B2B2B]"
                />
              </div>
            )}
          </div>

          {/* 2. Category */}
          <div className="pt-3 border-t border-[#D9D1C4]">
            <span className="block text-xs font-medium text-[#5C5852] mb-2">
              2. Category
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {SAVED_CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`py-2 px-2 text-xs font-medium border cursor-pointer transition-colors ${
                    category === opt.id
                      ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                      : 'bg-[#F7F2EA] text-[#5C5852] border-[#D9D1C4] hover:border-[#2B2B2B] hover:text-[#2B2B2B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Choice: Order fabric (default) vs Swatch first (max 5) */}
          <div className="pt-3 border-t border-[#D9D1C4] space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-[#5C5852]">
                3. How would you like to save this?
              </span>
              <span className="text-[11px] font-mono text-[#5C5852] tabular-nums">
                Swatches: {currentSwatchCount}/{MAX_SWATCHES}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleIntentChange('order')}
                className={`py-2.5 px-3 text-xs font-medium border cursor-pointer transition-colors ${
                  intent === 'order'
                    ? 'bg-[#7A1F32] text-[#F7F2EA] border-[#7A1F32]'
                    : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                Order fabric
              </button>
              <button
                type="button"
                onClick={() => handleIntentChange('swatch')}
                className={`py-2.5 px-3 text-xs font-medium border cursor-pointer transition-colors ${
                  intent === 'swatch'
                    ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                    : swatchCapReached
                      ? 'bg-[#F7F2EA] text-[#8E8980] border-[#D9D1C4] opacity-70'
                      : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                }`}
              >
                Swatch first ({currentSwatchCount}/{MAX_SWATCHES})
              </button>
            </div>

            {swatchLimitMsg && (
              <p
                role="alert"
                className="text-[11.5px] text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3 py-2"
              >
                {swatchLimitMsg}
              </p>
            )}

            {intent === 'order' ? (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <label className="block">
                    <span className="block text-xs text-[#5C5852] mb-1">
                      Estimated metres
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={metresStr}
                      onChange={(e) => setMetresStr(e.target.value)}
                      className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm font-mono tabular-nums text-[#2B2B2B]"
                    />
                  </label>
                  <label className="flex items-start gap-2.5 pt-4 sm:pt-5 text-xs text-[#2B2B2B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={measurementNeeded}
                      onChange={(e) => setMeasurementNeeded(e.target.checked)}
                      className="mt-0.5 accent-[#7A1F32]"
                    />
                    <span>
                      Measurement needed
                      <span className="block text-[11px] text-[#5C5852]">
                        Order waits until site measurements are recorded
                      </span>
                    </span>
                  </label>
                </div>

                {canAddLining && (
                  <CurtainLiningSelector
                    fabric={fabric}
                    category={category}
                    liningConfig={liningConfig}
                    value={liningChoice}
                    onChange={setLiningChoice}
                    compact
                  />
                )}
              </div>
            ) : (
              <p className="text-xs text-[#5C5852] bg-[#DDE2D5] border border-[#C6CEBC] px-3 py-2">
                12 × 12 cm cloth cutting. Automatically added to your Consultancy shortlist (up to {MAX_SWATCHES} swatches per project).
              </p>
            )}
          </div>

          <label className="block">
            <span className="block text-xs text-[#5C5852] mb-1">
              Note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Bay window curtains, 3-seater sofa, accent cushion..."
              className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm text-[#2B2B2B]"
            />
          </label>
        </div>

        <div className="px-6 py-4 border-t border-[#D9D1C4] bg-[#F7F2EA] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-2.5 text-xs font-medium cursor-pointer transition-colors"
          >
            {intent === 'swatch'
              ? 'Save Swatch First to Room'
              : `Save Order (${parsedMetres} m · ${formatINR(parsedMetres * fabric.pricePerMetre)}${
                  canAddLining && liningChoice !== 'none'
                    ? ` + ${LINING_CHOICE_LABELS[liningChoice]}`
                    : ''
                })`}
          </button>
        </div>
      </div>
    </div>
  );
}
