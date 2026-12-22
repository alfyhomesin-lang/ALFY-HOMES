import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { formatINR } from '../data/fabrics';
import {
  PRESET_PROJECT_ROOMS,
  SELECT_LATER_ROOM,
  type CartItemMode,
  type Fabric,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

interface RoomAssignModalProps {
  open: boolean;
  fabric: Fabric | null;
  initialVariantId?: string;
  initialMode?: CartItemMode;
  initialMetres?: number;
  initialRoom?: string;
  existingRooms: string[];
  onClose: () => void;
  onConfirm: (payload: {
    room: string;
    fabric: Fabric;
    variantId: string;
    mode: CartItemMode;
    metres: number;
    note?: string;
  }) => void;
}

export function RoomAssignModal({
  open,
  fabric,
  initialVariantId,
  initialMode,
  initialMetres = 4,
  initialRoom,
  existingRooms,
  onClose,
  onConfirm,
}: RoomAssignModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [mode, setMode] = useState<CartItemMode>(initialMode ?? 'curtains');
  const [metresStr, setMetresStr] = useState(String(initialMetres || 4));
  const [selectedRoom, setSelectedRoom] = useState<string>('Living Room');
  const [showNewRoomInput, setShowNewRoomInput] = useState(false);
  const [customRoomName, setCustomRoomName] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open || !fabric) return;
    setSelectedVariantId(initialVariantId || fabric.variants[0]?.id || '');
    const defaultMode: CartItemMode =
      initialMode ??
      (fabric.opacity === 'sheer' || fabric.material === 'sheer'
        ? 'sheers'
        : fabric.use === 'upholstery'
          ? 'upholstery'
          : 'curtains');
    setMode(defaultMode);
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
  }, [open, fabric, initialVariantId, initialMode, initialMetres, initialRoom, existingRooms]);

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

  const handleConfirm = () => {
    const resolvedRoom = showNewRoomInput
      ? customRoomName.trim() || 'Other'
      : selectedRoom;

    onConfirm({
      room: resolvedRoom,
      fabric,
      variantId: variant.id,
      mode,
      metres: mode === 'swatch' ? 0 : parsedMetres,
      note: note.trim() || undefined,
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
      <div className="w-full max-w-lg bg-white border border-[#000000]/20 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EAEAEA]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 shrink-0 border border-[#EAEAEA] overflow-hidden bg-[#FAFAFA]">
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
              <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#A7957E]">
                Assign to your project
              </p>
              <h2
                id="room-assign-title"
                className="font-display font-bold text-lg sm:text-xl uppercase text-[#111111] truncate"
              >
                Which room is this fabric for?
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close room picker"
            className="p-1.5 text-[#555555] hover:text-[#111111] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-3 text-xs border-b border-[#EAEAEA] pb-3">
            <span className="font-medium text-[#111111]">
              {fabric.name} · {variant.name}
            </span>
            <span className="font-mono tabular-nums text-[#555555]">
              {formatINR(fabric.pricePerMetre)}/m
            </span>
          </div>

          {/* Shade selection */}
          {fabric.variants.length > 1 && (
            <div>
              <p className="text-xs font-medium text-[#555555] mb-2">
                Shade: <span className="text-[#111111]">{variant.name}</span>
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
                        active ? 'border-[#000000]' : 'border-[#EAEAEA] hover:border-[#888888]'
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

          {/* Room choices */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-medium text-[#555555]">
                Select a room {existingRooms.length > 0 ? '(includes rooms in your cart)' : ''}
              </span>
              <button
                type="button"
                onClick={() => setShowNewRoomInput((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] underline underline-offset-4 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Room</span>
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
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAFAFA] text-[#111111] border-[#EAEAEA] hover:border-[#111111]'
                    }`}
                  >
                    <span className="truncate">
                      {roomName}
                      {isExisting ? ' (In cart)' : ''}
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
                    ? 'bg-[#000000] text-white border-[#000000]'
                    : 'bg-white text-[#555555] border-[#EAEAEA] hover:border-[#111111]'
                }`}
              >
                <span>{SELECT_LATER_ROOM} — assign room when reviewing cart</span>
                {!showNewRoomInput && selectedRoom === SELECT_LATER_ROOM && (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            </div>

            {showNewRoomInput && (
              <div className="mt-3">
                <label className="block text-xs text-[#555555] mb-1">
                  New room or space name
                </label>
                <input
                  type="text"
                  autoFocus
                  value={customRoomName}
                  onChange={(e) => setCustomRoomName(e.target.value)}
                  placeholder="e.g., Parents' Bedroom, Pooja Room, Lounge..."
                  className="w-full bg-[#FAFAFA] border border-[#000000] px-3 py-2 text-sm text-[#111111]"
                />
              </div>
            )}
          </div>

          {/* Usage mode + metres */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1 border-t border-[#EAEAEA]">
            <div>
              <span className="block text-xs text-[#555555] mb-1.5">Add as</span>
              <div className="grid grid-cols-2 border border-[#EAEAEA] bg-[#FAFAFA] p-0.5">
                {(
                  [
                    { id: 'curtains', label: 'Curtains' },
                    { id: 'sheers', label: 'Sheers' },
                    { id: 'upholstery', label: 'Upholstery' },
                    { id: 'swatch', label: 'Swatch' },
                  ] as { id: CartItemMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                      mode === m.id
                        ? 'bg-[#000000] text-white'
                        : 'text-[#555555] hover:text-[#111111]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {mode !== 'swatch' ? (
              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Quantity (metres)
                </span>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={metresStr}
                  onChange={(e) => setMetresStr(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm font-mono tabular-nums text-[#111111]"
                />
              </label>
            ) : (
              <div className="flex items-end pb-2 text-xs text-[#555555]">
                12 × 12 cm complimentary cutting
              </div>
            )}
          </div>

          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Requirement note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Bay window curtains, 3-seater sofa, accent cushion..."
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-sm text-[#111111]"
            />
          </label>
        </div>

        <div className="px-6 py-4 border-t border-[#EAEAEA] bg-[#FAFAFA] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#555555] hover:text-[#111111] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="bg-[#000000] hover:bg-[#111111] text-white px-5 py-2.5 text-xs font-medium cursor-pointer"
          >
            {mode === 'swatch'
              ? 'Add Free Swatch to Room'
              : `Add ${parsedMetres} m · ${formatINR(parsedMetres * fabric.pricePerMetre)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
