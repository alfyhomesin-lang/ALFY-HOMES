import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  Download,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../data/fabrics';
import {
  MAX_SWATCHES,
  canAddAnotherSwatch,
  countSwatchItems,
  getCategoryLabel,
  getItemCategory,
  getItemIntent,
} from '../lib/selectionRules';
import {
  buildLiningBreakdown,
  isLiningEligibleItem,
  normalizeLiningChoice,
} from '../lib/lining';
import { downloadSelectionSheetPdf } from '../lib/selectionSheetPdf';
import {
  PRESET_PROJECT_ROOMS,
  type CartItem,
  type CurtainLiningChoice,
  type Fabric,
  type LiningConfig,
  type SavedItemIntent,
} from '../types';
import { CurtainLiningSelector } from './CurtainLiningSelector';
import { FabricSwatch } from './FabricSwatch';

interface MyRoomsPageProps {
  projectRooms: string[];
  cartItems: CartItem[];
  visitFabricIds: string[];
  allFabrics: Fabric[];
  liningConfig?: LiningConfig;
  onAddRoom: (roomName: string) => void;
  onRemoveRoom: (roomName: string) => void;
  onRemoveCartItem: (itemId: string) => void;
  onUpdateItemIntent: (itemId: string, nextIntent: SavedItemIntent) => { ok: boolean; message?: string };
  onUpdateMetres: (itemId: string, nextMetres: number) => void;
  onUpdateItemLining: (itemId: string, nextChoice: CurtainLiningChoice) => void;
  onToggleMeasurementNeeded: (itemId: string, needed: boolean) => void;
  onRemoveVisitFabric: (fabricId: string) => void;
  onBrowseForRoom: (roomName: string) => void;
  onSelectFabric: (fabricId: string) => void;
  onGoToCart: () => void;
  onBookConsultancy: () => void;
}

export function MyRoomsPage({
  projectRooms,
  cartItems,
  visitFabricIds,
  allFabrics,
  liningConfig,
  onAddRoom,
  onRemoveRoom,
  onRemoveCartItem,
  onUpdateItemIntent,
  onUpdateMetres,
  onUpdateItemLining,
  onToggleMeasurementNeeded,
  onRemoveVisitFabric,
  onBrowseForRoom,
  onSelectFabric,
  onGoToCart,
  onBookConsultancy,
}: MyRoomsPageProps) {
  const [newRoomName, setNewRoomName] = useState('');
  const [swatchAlert, setSwatchAlert] = useState<string | null>(null);

  const allRooms = useMemo(() => {
    const names = new Set<string>();
    for (const r of projectRooms) {
      if (r.trim()) names.add(r.trim());
    }
    for (const item of cartItems) {
      if (item.room.trim()) names.add(item.room.trim());
    }
    return Array.from(names);
  }, [projectRooms, cartItems]);

  const itemsByRoom = useMemo(() => {
    const map = new Map<string, CartItem[]>();
    for (const r of allRooms) {
      map.set(r, []);
    }
    for (const item of cartItems) {
      const list = map.get(item.room) ?? [];
      list.push(item);
      map.set(item.room, list);
    }
    return map;
  }, [allRooms, cartItems]);

  const swatchCount = useMemo(() => countSwatchItems(cartItems), [cartItems]);
  const orderCount = cartItems.length - swatchCount;

  const visitFabrics = useMemo(
    () =>
      visitFabricIds
        .map((id) => allFabrics.find((f) => f.id === id))
        .filter((f): f is Fabric => Boolean(f)),
    [visitFabricIds, allFabrics]
  );

  const handleCreateRoom = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newRoomName.trim();
    if (!trimmed) return;
    onAddRoom(trimmed);
    setNewRoomName('');
  };

  const handleIntentToggle = (itemId: string, nextIntent: SavedItemIntent) => {
    if (nextIntent === 'swatch') {
      const check = canAddAnotherSwatch(cartItems, itemId);
      if (!check.allowed) {
        setSwatchAlert(check.message ?? `Maximum ${MAX_SWATCHES} swatches allowed.`);
        return;
      }
    }
    const result = onUpdateItemIntent(itemId, nextIntent);
    if (!result.ok && result.message) {
      setSwatchAlert(result.message);
    } else {
      setSwatchAlert(null);
    }
  };

  const handleDownloadPdf = () => {
    downloadSelectionSheetPdf({
      items: cartItems,
      projectRooms: allRooms,
      liningConfig,
    });
  };

  return (
    <div className="bg-[#F7F2EA] text-[#2B2B2B] min-h-[70vh]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-20 space-y-10">
        {/* Header */}
        <header className="pb-6 border-b border-[#B08D57]/45 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#B08D57] mb-2">
              Room Organizer · {orderCount} Order · {swatchCount}/{MAX_SWATCHES} Swatches
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] tracking-[-0.03em] leading-[1.02]">
              My Rooms
            </h1>
            <p className="mt-2.5 text-sm text-[#5C5852] max-w-xl leading-relaxed">
              Mark each saved fabric as Order fabric or Swatch first (up to {MAX_SWATCHES} swatches). Swatch first fabrics are automatically added to Consultancy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] text-[#2B2B2B] px-4 py-3 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Download selection sheet (PDF)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoToCart}
              className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Review &amp; Submit ({cartItems.length})</span>
            </button>
          </div>
        </header>

        {swatchAlert && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 bg-[#F7ECEE] border border-[#D8B4BC] px-4 py-3 text-xs text-[#7A1F32]"
          >
            <span>{swatchAlert}</span>
            <button
              type="button"
              onClick={() => setSwatchAlert(null)}
              className="underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Add Room Bar (Sage Section) */}
        <section className="bg-[#DDE2D5] border border-[#C7CEBD] p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <form onSubmit={handleCreateRoom} className="flex flex-col sm:flex-row gap-2.5 flex-1 max-w-lg">
              <input
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="Add a room (e.g., Master Bedroom)"
                aria-label="New room name"
                className="flex-1 bg-[#FBF8F3] border border-[#D9D1C4] focus:border-[#2B2B2B] px-3.5 py-2.5 text-sm text-[#2B2B2B] outline-none placeholder:text-[#757069]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add room</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#5C5852]">Quick add:</span>
              {PRESET_PROJECT_ROOMS.filter((p) => !allRooms.includes(p)).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onAddRoom(preset)}
                  className="px-2.5 py-1 border border-[#2B2B2B]/25 bg-[#FBF8F3] hover:border-[#2B2B2B] text-[#2B2B2B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Rooms List */}
        {allRooms.length === 0 ? (
          <div className="border border-[#D9D1C4] bg-[#FBF8F3] p-8 sm:p-12 text-center space-y-4">
            <h2 className="font-display font-bold text-xl text-[#2B2B2B]">
              No rooms added yet
            </h2>
            <p className="text-sm text-[#5C5852] max-w-md mx-auto">
              Create a room above or save any fabric from Browse or Find Fabric to choose its room, category, and whether to order or swatch first.
            </p>
            <button
              type="button"
              onClick={() => onBrowseForRoom('Living Room')}
              className="inline-flex items-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
            >
              <span>Browse fabrics</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {allRooms.map((roomName) => {
              const items = itemsByRoom.get(roomName) ?? [];
              const roomOrderItems = items.filter((i) => getItemIntent(i) === 'order');
              const roomSwatchCount = items.length - roomOrderItems.length;
              const roomTotal = roomOrderItems.reduce(
                (sum, it) => sum + it.metres * it.pricePerMetre,
                0
              );

              return (
                <section
                  key={roomName}
                  className="border border-[#D9D1C4] bg-[#FBF8F3] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#B08D57]/35">
                    <div>
                      <h2 className="font-display font-bold text-xl text-[#2B2B2B]">
                        {roomName}
                      </h2>
                      <p className="text-xs font-mono text-[#5C5852] mt-0.5 tabular-nums">
                        {items.length} {items.length === 1 ? 'fabric' : 'fabrics'}
                        {roomOrderItems.length > 0 ? ` · ${roomOrderItems.length} order` : ''}
                        {roomSwatchCount > 0 ? ` · ${roomSwatchCount} swatch` : ''}
                        {roomTotal > 0 ? ` · Est. ${formatINR(roomTotal)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => onBrowseForRoom(roomName)}
                        className="inline-flex items-center gap-1.5 border border-[#2B2B2B] px-3.5 py-2 text-[#2B2B2B] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add fabric</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveRoom(roomName)}
                        aria-label={`Remove ${roomName}`}
                        className="p-2 text-[#5C5852] hover:text-[#7A1F32] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-[#5C5852]">
                      No fabrics assigned to {roomName} yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {items.map((item) => {
                        const intent = getItemIntent(item);
                        const categoryLabel = getCategoryLabel(getItemCategory(item));
                        const sourceFabric = allFabrics.find((f) => f.id === item.fabricId);
                        const showLining =
                          intent === 'order' &&
                          isLiningEligibleItem(item, sourceFabric);
                        const liningBd = showLining
                          ? buildLiningBreakdown(item, liningConfig)
                          : null;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-col gap-3 p-4 border border-[#D9D1C4] bg-[#F7F2EA]"
                          >
                            <div className="flex gap-3.5">
                              <button
                                type="button"
                                onClick={() => onSelectFabric(item.fabricId)}
                                className="w-20 h-20 shrink-0 overflow-hidden border border-[#D9D1C4] bg-[#FFFFFF] cursor-pointer"
                              >
                                <FabricSwatch
                                  hex={item.variantHex}
                                  accentHex={item.variantAccentHex}
                                  weave={item.weave}
                                  opacity={item.opacity}
                                  view="flat"
                                  photoUrl={item.photoUrl}
                                  className="w-full h-full"
                                  label={item.fabricName}
                                />
                              </button>
                              <div className="min-w-0 flex-1 flex flex-col justify-between">
                                <div>
                                  <div className="flex items-start justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => onSelectFabric(item.fabricId)}
                                      className="font-display font-bold text-sm text-[#2B2B2B] hover:underline underline-offset-4 truncate text-left cursor-pointer"
                                    >
                                      {item.fabricName}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onRemoveCartItem(item.id)}
                                      className="text-[11px] text-[#5C5852] hover:text-[#7A1F32] underline underline-offset-4 cursor-pointer shrink-0"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                  <p className="text-xs text-[#5C5852] truncate mt-0.5">
                                    {item.variantName} · {categoryLabel}
                                    {item.fabricSku ? ` · ${item.fabricSku}` : ''}
                                  </p>
                                  <p className="text-xs font-mono text-[#2B2B2B] tabular-nums mt-1">
                                    {intent === 'swatch'
                                      ? 'Swatch first (12 × 12 cm cutting)'
                                      : `${item.metres} m · ${formatINR(item.metres * item.pricePerMetre)} (${formatINR(item.pricePerMetre)}/m)`}
                                  </p>
                                  {liningBd && liningBd.hasLining && (
                                    <p className="text-[11px] text-[#2B2B2B] mt-1">
                                      Lining: <strong>{liningBd.choiceLabel}</strong> · Qty: {liningBd.quantityText} · Cost: {liningBd.costText}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Per-item intent toggle: Order fabric vs Swatch first */}
                            <div className="pt-2.5 border-t border-[#D9D1C4] flex flex-wrap items-center justify-between gap-2.5">
                              <div className="inline-flex border border-[#D9D1C4] bg-[#FBF8F3] p-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleIntentToggle(item.id, 'order')}
                                  className={`px-3 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                                    intent === 'order'
                                      ? 'bg-[#7A1F32] text-[#F7F2EA]'
                                      : 'text-[#5C5852] hover:text-[#2B2B2B]'
                                  }`}
                                >
                                  Order fabric
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleIntentToggle(item.id, 'swatch')}
                                  className={`px-3 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                                    intent === 'swatch'
                                      ? 'bg-[#2B2B2B] text-[#F7F2EA]'
                                      : 'text-[#5C5852] hover:text-[#2B2B2B]'
                                  }`}
                                >
                                  Swatch first
                                </button>
                              </div>

                              {intent === 'order' && (
                                <div className="flex flex-wrap items-center gap-3">
                                  <div className="inline-flex items-center border border-[#D9D1C4] bg-[#FBF8F3]">
                                    <button
                                      type="button"
                                      aria-label={`Decrease metres for ${item.fabricName}`}
                                      onClick={() => onUpdateMetres(item.id, Math.max(1, item.metres - 1))}
                                      className="w-7 h-7 flex items-center justify-center text-[#2B2B2B] hover:bg-[#F7F2EA] cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="px-2.5 font-mono text-xs tabular-nums text-[#2B2B2B]">
                                      {item.metres} m
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Increase metres for ${item.fabricName}`}
                                      onClick={() => onUpdateMetres(item.id, item.metres + 1)}
                                      className="w-7 h-7 flex items-center justify-center text-[#2B2B2B] hover:bg-[#F7F2EA] cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#2B2B2B] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(item.measurementNeeded)}
                                      onChange={(e) => onToggleMeasurementNeeded(item.id, e.target.checked)}
                                      className="accent-[#7A1F32]"
                                    />
                                    <span>Measurement needed</span>
                                  </label>
                                </div>
                              )}
                            </div>

                            {showLining && (
                              <CurtainLiningSelector
                                fabric={sourceFabric}
                                category={getItemCategory(item)}
                                liningConfig={liningConfig}
                                value={normalizeLiningChoice(item.liningChoice)}
                                onChange={(choice) => onUpdateItemLining(item.id, choice)}
                                liningMetres={item.liningMetres}
                                liningPricePerMetre={item.liningPricePerMetre}
                                liningWidthCm={item.liningWidthCm}
                                liningStitchingCharge={item.liningStitchingCharge}
                                compact
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* Saved for Home Consultancy Shortlist */}
        {visitFabrics.length > 0 && (
          <section className="pt-8 border-t border-[#B08D57]/45 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-[#2B2B2B]">
                  Saved for home consultancy ({visitFabrics.length})
                </h2>
                <p className="text-xs text-[#5C5852] mt-0.5">
                  These fabrics will be pre-added when you book a consultancy visit.
                </p>
              </div>
              <button
                type="button"
                onClick={onBookConsultancy}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A1F32] underline underline-offset-4 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Book consultancy →</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {visitFabrics.map((fab) => {
                const swatchMatch = cartItems.find(
                  (it) =>
                    it.fabricId === fab.id && getItemIntent(it) === 'swatch'
                );
                return (
                <div
                  key={fab.id}
                  className="border border-[#D9D1C4] bg-[#FBF8F3] p-3 flex flex-col gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectFabric(fab.id)}
                    className="aspect-[4/3] w-full overflow-hidden border border-[#D9D1C4] bg-[#FFFFFF] cursor-pointer"
                  >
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
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectFabric(fab.id)}
                    className="text-xs font-semibold text-[#2B2B2B] truncate text-left hover:underline underline-offset-4 cursor-pointer"
                  >
                    {fab.name}
                  </button>
                  {swatchMatch && (
                    <p className="text-[10.5px] text-[#5C5852] truncate -mt-1">
                      {swatchMatch.room} · Swatch first
                    </p>
                  )}
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#5C5852]">
                    <span className="tabular-nums">{formatINR(fab.pricePerMetre)}/m</span>
                    <button
                      type="button"
                      onClick={() => onRemoveVisitFabric(fab.id)}
                      className="text-[#5C5852] hover:text-[#7A1F32] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
