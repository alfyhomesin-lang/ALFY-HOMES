import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  SwatchBook,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../data/fabrics';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import {
  PRESET_PROJECT_ROOMS,
  SELECT_LATER_ROOM,
  type CartItem,
  type ContactDetails,
  type CustomerSession,
  type Fabric,
  type OrderRoomGroup,
  type PreferredContactMethod,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

export interface SubmittedSwatchReceipt {
  reference: string;
  requestCode: string;
  customerName: string;
  address: string;
  itemCount: number;
  totalConsideredMetres: number;
}

export interface SubmittedOrderReceipt {
  orderCode: string;
  requestCode: string;
  customerName: string;
  deliveryAddress: string;
  pinCode: string;
  roomsSummary: OrderRoomGroup[];
  subtotal: number;
}

interface CartPageProps {
  items: CartItem[];
  allFabrics?: Fabric[];
  projectRooms: string[];
  session: CustomerSession | null;
  savedContact: ContactDetails | null;
  onAddRoom: (roomName: string) => void;
  onRemoveRoom: (roomName: string) => void;
  onChangeItemRoom: (itemId: string, nextRoom: string) => void;
  onUpdateMetres: (itemId: string, nextMetres: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCartAfterOrder?: () => void;
  onBrowseForRoom: (roomName: string) => void;
  onSelectFabric: (fabricId: string) => void;
  onContinueBrowsing: () => void;
  onGoToBooking: () => void;
  onSubmitSwatchRequest: (payload: {
    customerName: string;
    phone: string;
    email?: string;
    preferredContactMethod: PreferredContactMethod;
    address: string;
    consideredByItem: Record<string, number>;
    selectedItemIds: string[];
    notes: string;
  }) => Promise<SubmittedSwatchReceipt>;
  onSubmitFabricOrder: (payload: {
    customerName: string;
    phone: string;
    email?: string;
    preferredContactMethod: PreferredContactMethod;
    deliveryAddress: string;
    pinCode: string;
    notes: string;
  }) => Promise<SubmittedOrderReceipt>;
}

export function CartPage({
  items,
  allFabrics = [],
  projectRooms,
  session,
  savedContact,
  onAddRoom,
  onRemoveRoom,
  onChangeItemRoom,
  onUpdateMetres,
  onRemoveItem,
  onBrowseForRoom,
  onSelectFabric,
  onContinueBrowsing,
  onGoToBooking,
  onSubmitSwatchRequest,
  onSubmitFabricOrder,
}: CartPageProps) {
  const sameMobileSaved =
    session &&
    savedContact &&
    normalizeIndianMobile(savedContact.phone) ===
      normalizeIndianMobile(session.mobile);

  const [activePanel, setActivePanel] = useState<'none' | 'checkout' | 'swatch'>('none');
  const [newRoomInput, setNewRoomInput] = useState('');
  const [showAddRoom, setShowAddRoom] = useState(false);

  const [customerName, setCustomerName] = useState(
    session ? session.name : (savedContact?.name ?? '')
  );
  const [phone, setPhone] = useState(
    session ? session.mobile : (savedContact?.phone ?? '')
  );
  const [email, setEmail] = useState(session?.email ?? savedContact?.email ?? '');
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<PreferredContactMethod>('WhatsApp');
  const [address, setAddress] = useState(
    session
      ? sameMobileSaved
        ? savedContact.address
        : ''
      : (savedContact?.address ?? '')
  );
  const [pinCode, setPinCode] = useState(savedContact?.pinCode ?? '');
  const [notes, setNotes] = useState('');

  const [excludedIds, setExcludedIds] = useState<Record<string, boolean>>({});
  const [consideredMetres, setConsideredMetres] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] =
    useState<SubmittedSwatchReceipt | null>(null);
  const [submittedOrder, setSubmittedOrder] =
    useState<SubmittedOrderReceipt | null>(null);

  const fabricPhotoMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of allFabrics) {
      if (f.photoUrl) map.set(f.id, f.photoUrl);
    }
    return map;
  }, [allFabrics]);

  // Group cart items under room headings, also preserving empty user-added rooms
  const groupedByRoom = useMemo(() => {
    const map = new Map<string, CartItem[]>();
    for (const r of projectRooms) {
      if (r.trim()) map.set(r.trim(), []);
    }
    for (const item of items) {
      const key = item.room || SELECT_LATER_ROOM;
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [items, projectRooms]);

  const allRoomOptions = useMemo(() => {
    const merged = new Set<string>([
      ...projectRooms,
      ...items.map((i) => i.room),
      ...PRESET_PROJECT_ROOMS,
      SELECT_LATER_ROOM,
    ]);
    return Array.from(merged).filter(Boolean);
  }, [projectRooms, items]);

  const totals = useMemo(() => {
    let metres = 0;
    let clothTotal = 0;
    let swatchOnlyCount = 0;
    for (const item of items) {
      if (item.mode === 'swatch') {
        swatchOnlyCount += 1;
      } else {
        metres += item.metres;
        clothTotal += item.metres * item.pricePerMetre;
      }
    }
    return {
      itemCount: items.length,
      roomCount: groupedByRoom.length,
      metres,
      clothTotal,
      swatchOnlyCount,
    };
  }, [items, groupedByRoom.length]);

  const syncContactPrefill = () => {
    if (session) {
      setCustomerName((prev) => prev || session.name);
      if (session.mobile) setPhone((prev) => prev || session.mobile);
      if (session.email) setEmail((prev) => prev || session.email || '');
      if (
        savedContact &&
        session.mobile &&
        normalizeIndianMobile(savedContact.phone) ===
          normalizeIndianMobile(session.mobile)
      ) {
        setAddress((prev) => prev || savedContact.address);
        if (savedContact.pinCode) setPinCode((prev) => prev || savedContact.pinCode || '');
      }
    }
  };

  const openPanel = (panel: 'checkout' | 'swatch') => {
    syncContactPrefill();
    setActivePanel(panel);
    setError(null);
  };

  const handleAddRoomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newRoomInput.trim();
    if (!cleaned) return;
    onAddRoom(cleaned);
    setNewRoomInput('');
    setShowAddRoom(false);
  };

  const handleSubmitSwatch = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const selectedItemIds = items
      .filter((i) => !excludedIds[i.id])
      .map((i) => i.id);

    if (selectedItemIds.length === 0) {
      setError('Please tick at least one fabric to include in your swatch pack.');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name so we can address the parcel.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address, or leave it blank.');
      return;
    }
    if (preferredContactMethod === 'Email' && !email.trim()) {
      setError('Please include your email address if you prefer email updates.');
      return;
    }
    if (address.trim().length < 12) {
      setError('Please enter your full postal address including flat/building and PIN code.');
      return;
    }

    const consideredByItem: Record<string, number> = {};
    for (const item of items) {
      if (!excludedIds[item.id]) {
        const val = consideredMetres[item.id];
        consideredByItem[item.id] =
          typeof val === 'number' && Number.isFinite(val)
            ? Math.max(0, val)
            : item.metres;
      }
    }

    setSubmitting(true);
    try {
      const req = await onSubmitSwatchRequest({
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: email.trim() || undefined,
        preferredContactMethod,
        address: address.trim(),
        consideredByItem,
        selectedItemIds,
        notes: notes.trim(),
      });
      setSubmittedRequest(req);
      setActivePanel('none');
      setNotes('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your swatch request right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (items.length === 0) {
      setError('Add at least one fabric to place an order.');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address, or leave it blank.');
      return;
    }
    if (preferredContactMethod === 'Email' && !email.trim()) {
      setError('Please enter your email address if you prefer email updates.');
      return;
    }
    if (address.trim().length < 10) {
      setError('Please enter your complete delivery address.');
      return;
    }
    const cleanPin = pinCode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setError('Please enter a valid 6-digit PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const receipt = await onSubmitFabricOrder({
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: email.trim() || undefined,
        preferredContactMethod,
        deliveryAddress: address.trim(),
        pinCode: cleanPin,
        notes: notes.trim(),
      });
      setSubmittedOrder(receipt);
      setActivePanel('none');
      setNotes('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to place your order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-16">
      <div className="pb-6 border-b border-[#D6D6D3] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#A7957E] mb-1.5">
            Room-Wise Fabric Project · Organised Space by Space
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
            Your Project Bag.
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {items.length > 0 && (
            <p className="text-sm text-[#525252] font-mono tabular-nums">
              {totals.roomCount} room{totals.roomCount === 1 ? '' : 's'} ·{' '}
              {totals.itemCount} item{totals.itemCount === 1 ? '' : 's'} ·{' '}
              {totals.metres} m
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowAddRoom((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#FFFFFF] hover:bg-[#F6F5F2] px-3.5 py-2 text-xs font-medium text-[#111111] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add another room</span>
          </button>
        </div>
      </div>

      {/* Add room inline bar */}
      {showAddRoom && (
        <form
          onSubmit={handleAddRoomSubmit}
          className="mt-5 p-4 bg-[#F5F4F1] border border-[#D8D6D1] flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <label className="flex-1 block">
            <span className="block text-xs text-[#555555] mb-1">
              Room name (stays ready so you can assign fabrics or swatches to it)
            </span>
            <input
              type="text"
              autoFocus
              value={newRoomInput}
              onChange={(e) => setNewRoomInput(e.target.value)}
              placeholder="e.g., Study, Formal Lounge, Verandah"
              className="w-full bg-white border border-[#D8D6D1] px-3 py-2 text-sm text-[#171717]"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_PROJECT_ROOMS.slice(0, 4).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  onAddRoom(preset);
                  setShowAddRoom(false);
                }}
                className="px-2.5 py-2 text-xs border border-[#D8D6D1] bg-white hover:border-[#171717] text-[#171717] cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="bg-[#171717] text-white px-4 py-2 text-xs font-medium cursor-pointer shrink-0"
          >
            Create room
          </button>
        </form>
      )}

      {/* Order confirmation receipt (Room-wise preserved) */}
      {submittedOrder && (
        <div className="mt-8 bg-[#F5F4F1] border border-[#171717]/35 p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Check className="w-5 h-5 text-[#171717] shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <p className="text-xs font-mono text-[#171717]">
                Order Placed · {submittedOrder.orderCode} · Ref{' '}
                {submittedOrder.requestCode}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#171717]">
                Thank you, {submittedOrder.customerName}. Your room-wise order is confirmed.
              </h2>
              <p className="text-sm text-[#52504D]">
                Delivering to {submittedOrder.deliveryAddress} (PIN{' '}
                {submittedOrder.pinCode}). Our studio will confirm roll allocation, tailoring details if requested, and invoice settlement before dispatch.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#D8D6D1] space-y-3">
            {submittedOrder.roomsSummary.map((grp) => (
              <div
                key={grp.roomName}
                className="bg-white border border-[#D8D6D1] p-4 text-xs"
              >
                <div className="flex items-baseline justify-between gap-3 pb-2 border-b border-[#D8D6D1]">
                  <span className="font-serif text-lg text-[#171717]">
                    {grp.roomName}
                  </span>
                  <span className="font-mono tabular-nums text-[#171717]">
                    {grp.roomSubtotal > 0 ? formatINR(grp.roomSubtotal) : 'Free swatch'}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[#555555]">
                  {grp.items.map((gi, idx) => (
                    <li key={`${gi.fabricId}-${idx}`} className="flex justify-between gap-2">
                      <span>
                        {gi.fabricName} ({gi.variantName}) ·{' '}
                        {gi.mode === 'swatch' ? 'Swatch cutting' : `${gi.metres} m (${gi.mode})`}
                      </span>
                      <span className="font-mono tabular-nums text-[#171717]">
                        {gi.mode === 'swatch'
                          ? 'Free'
                          : formatINR(gi.metres * gi.pricePerMetre)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Swatch confirmation receipt */}
      {submittedRequest && (
        <div className="mt-8 bg-[#F5F4F1] border border-[#171717]/30 p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <Check className="w-5 h-5 text-[#171717] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-xs font-mono text-[#171717]">
                Swatch Ref: {submittedRequest.reference} · Enquiry{' '}
                {submittedRequest.requestCode}
              </p>
              <h2 className="font-serif text-2xl text-[#171717]">
                Free swatch request received, {submittedRequest.customerName}.
              </h2>
              <p className="text-sm text-[#555555] leading-relaxed">
                We logged {submittedRequest.itemCount} fabric cutting
                {submittedRequest.itemCount === 1 ? '' : 's'}
                {submittedRequest.totalConsideredMetres > 0
                  ? ` (considering ~${submittedRequest.totalConsideredMetres} m)`
                  : ''}{' '}
                for {submittedRequest.address}. Our studio dispatch desk will
                prepare your pack and update you via {preferredContactMethod}.
              </p>
            </div>
          </div>
        </div>
      )}

      {items.length === 0 && groupedByRoom.length === 0 ? (
        <div className="py-20 text-center border-b border-[#D8D6D1]">
          <h2 className="font-serif text-3xl font-normal text-[#171717]">
            Your project cart is empty.
          </h2>
          <p className="mt-2.5 text-sm text-[#555555] max-w-md mx-auto leading-relaxed">
            Every fabric you add from the collection or Fabric Finder can be assigned to a specific room so your order stays neatly organised.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onContinueBrowsing}
              className="inline-flex items-center gap-2 bg-[#171717] text-white px-6 py-3 text-sm font-medium cursor-pointer"
            >
              <span>Browse the collection</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoToBooking}
              className="inline-flex items-center gap-2 border border-[#171717] text-[#171717] px-6 py-3 text-sm font-medium cursor-pointer"
            >
              <span>Book Free Consultancy</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Room-by-room list */}
          <div className="lg:col-span-7 space-y-9">
            {groupedByRoom.map(([roomName, roomItems]) => {
              const roomMetres = roomItems.reduce(
                (sum, i) => sum + (i.mode === 'swatch' ? 0 : i.metres),
                0
              );
              const roomSubtotal = roomItems.reduce(
                (sum, i) =>
                  sum + (i.mode === 'swatch' ? 0 : i.metres * i.pricePerMetre),
                0
              );

              return (
                <section
                  key={roomName}
                  className="border border-[#D8D6D1] bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3 border-b border-[#171717]/20">
                    <div>
                      <h2 className="font-serif text-2xl font-medium text-[#171717]">
                        {roomName}
                      </h2>
                      <p className="text-xs font-mono tabular-nums text-[#888888] mt-0.5">
                        {roomItems.length} fabric{roomItems.length === 1 ? '' : 's'}
                        {roomMetres > 0 ? ` · ${roomMetres} m` : ''}
                        {roomSubtotal > 0 ? ` · Room subtotal ${formatINR(roomSubtotal)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onBrowseForRoom(roomName)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#171717] underline underline-offset-4 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add fabrics to {roomName}</span>
                      </button>
                      {roomItems.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onRemoveRoom(roomName)}
                          className="text-xs text-[#888888] hover:text-[#171717] cursor-pointer"
                        >
                          Remove room
                        </button>
                      )}
                    </div>
                  </div>

                  {roomItems.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#888888]">
                      No fabrics assigned to {roomName} yet.{' '}
                      <button
                        type="button"
                        onClick={() => onBrowseForRoom(roomName)}
                        className="text-[#171717] underline underline-offset-4 cursor-pointer"
                      >
                        Browse fabrics for {roomName}
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#D8D6D1]">
                      {roomItems.map((item) => {
                        const photo = item.photoUrl ?? fabricPhotoMap.get(item.fabricId);
                        return (
                          <div
                            key={item.id}
                            className="py-5 flex items-start gap-4"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectFabric(item.fabricId)}
                              className="w-20 h-20 shrink-0 border border-[#D8D6D1] overflow-hidden cursor-pointer bg-[#F5F4F1]"
                              aria-label={`Open ${item.fabricName}`}
                            >
                              <FabricSwatch
                                hex={item.variantHex}
                                accentHex={item.variantAccentHex}
                                weave={item.weave}
                                opacity={item.opacity}
                                view="flat"
                                photoUrl={photo}
                                className="w-full h-full"
                              />
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onSelectFabric(item.fabricId)}
                                    className="font-serif text-xl font-medium text-[#171717] hover:underline underline-offset-4 text-left cursor-pointer"
                                  >
                                    {item.fabricName}
                                  </button>
                                  <p className="text-xs text-[#555555] mt-0.5">
                                    {item.variantName} ·{' '}
                                    {item.mode === 'swatch'
                                      ? 'Swatch cutting (free)'
                                      : `${item.mode === 'curtains' ? 'Curtains' : item.mode === 'sheers' ? 'Sheers' : 'Upholstery'} · ${formatINR(item.pricePerMetre)}/m`}
                                  </p>
                                  {item.note && (
                                    <p className="text-[11.5px] text-[#888888] mt-1 font-mono">
                                      {item.note}
                                    </p>
                                  )}
                                </div>

                                <p className="font-mono text-sm tabular-nums text-[#171717] whitespace-nowrap shrink-0">
                                  {item.mode === 'swatch'
                                    ? 'Free'
                                    : formatINR(item.metres * item.pricePerMetre)}
                                </p>
                              </div>

                              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-3">
                                  {item.mode === 'swatch' ? (
                                    <span className="text-xs text-[#555555]">
                                      12 × 12 cm cloth cutting
                                    </span>
                                  ) : (
                                    <div className="inline-flex items-center border border-[#D8D6D1] bg-white">
                                      <button
                                        type="button"
                                        aria-label={`Decrease metres for ${item.fabricName}`}
                                        onClick={() =>
                                          onUpdateMetres(
                                            item.id,
                                            Math.max(1, item.metres - 1)
                                          )
                                        }
                                        className="w-8 h-8 flex items-center justify-center text-[#171717] hover:bg-[#F5F4F1] cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="px-3 font-mono text-xs tabular-nums text-[#171717]">
                                        {item.metres} m
                                      </span>
                                      <button
                                        type="button"
                                        aria-label={`Increase metres for ${item.fabricName}`}
                                        onClick={() =>
                                          onUpdateMetres(item.id, item.metres + 1)
                                        }
                                        className="w-8 h-8 flex items-center justify-center text-[#171717] hover:bg-[#F5F4F1] cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}

                                  {/* Change / Move Room selector */}
                                  <label className="inline-flex items-center gap-1.5 text-xs text-[#555555]">
                                    <span>Room:</span>
                                    <select
                                      value={item.room}
                                      aria-label={`Change room for ${item.fabricName}`}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === '__new__') {
                                          setShowAddRoom(true);
                                        } else {
                                          onChangeItemRoom(item.id, val);
                                        }
                                      }}
                                      className="bg-[#F5F4F1] border border-[#D8D6D1] px-2 py-1 text-xs text-[#171717]"
                                    >
                                      {allRoomOptions.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                      <option value="__new__">+ Add new room...</option>
                                    </select>
                                  </label>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => onRemoveItem(item.id)}
                                  className="inline-flex items-center gap-1 text-xs text-[#888888] hover:text-[#171717] py-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Room-Wise Checkout Form */}
            {activePanel === 'checkout' && items.length > 0 && (
              <section className="bg-white border border-[#171717]/35 p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D8D6D1]">
                  <div>
                    <p className="text-xs text-[#555555] font-medium">
                      Room-wise fabric order
                    </p>
                    <h2 className="font-serif text-3xl font-normal text-[#171717] mt-0.5">
                      Checkout summary by room
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePanel('none')}
                    className="text-xs text-[#555555] hover:text-[#171717] underline underline-offset-4 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {/* Organized grouped summary */}
                <div className="mt-5 space-y-3 bg-[#F5F4F1] border border-[#D8D6D1] p-4">
                  {groupedByRoom
                    .filter(([, rItems]) => rItems.length > 0)
                    .map(([roomName, rItems]) => {
                      const roomTotal = rItems.reduce(
                        (s, it) => s + (it.mode === 'swatch' ? 0 : it.metres * it.pricePerMetre),
                        0
                      );
                      return (
                        <div key={roomName} className="pb-2.5 border-b last:border-b-0 border-[#D8D6D1] text-xs">
                          <div className="flex justify-between font-medium text-[#171717] mb-1">
                            <span>{roomName}</span>
                            <span className="font-mono tabular-nums">
                              {roomTotal > 0 ? formatINR(roomTotal) : 'Free'}
                            </span>
                          </div>
                          {rItems.map((it) => (
                            <p key={it.id} className="text-[#555555] pl-2">
                              • {it.fabricName} ({it.variantName}) —{' '}
                              {it.mode === 'swatch' ? 'Swatch' : `${it.metres} m (${it.mode})`}
                            </p>
                          ))}
                        </div>
                      );
                    })}
                </div>

                <form onSubmit={handleSubmitOrder} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Full name *
                      </span>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Priya Nair"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Mobile number (10 digits) *
                      </span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="98200 12345"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm font-mono text-[#171717]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Email {preferredContactMethod === 'Email' ? '*' : '(optional)'}
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        6-digit PIN code *
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="400001"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm font-mono text-[#171717]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Preferred contact
                      </span>
                      <select
                        value={preferredContactMethod}
                        onChange={(e) =>
                          setPreferredContactMethod(e.target.value as PreferredContactMethod)
                        }
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      >
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Phone">Phone call</option>
                        <option value="Email">Email</option>
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1.5">
                      Delivery address *
                    </span>
                    <textarea
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat / Wing, Building, Road, Locality, City"
                      className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1.5">
                      Project or tailoring instructions (optional)
                    </span>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Cut master bedroom roll as 2 single pieces, keep living room uncut"
                      className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                    />
                  </label>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3.5 py-2.5"
                    >
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <p className="text-xs font-mono tabular-nums text-[#171717]">
                      Order Total: {totals.clothTotal > 0 ? formatINR(totals.clothTotal) : 'Complimentary Swatches'}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-[#171717] hover:bg-[#171717] disabled:opacity-50 text-white px-6 py-3 text-sm font-medium cursor-pointer"
                    >
                      {submitting ? 'Placing order...' : 'Confirm Room-Wise Order'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Inline Free Swatch Request form */}
            {activePanel === 'swatch' && items.length > 0 && (
              <section className="bg-white border border-[#171717]/30 p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D8D6D1]">
                  <div>
                    <p className="text-xs text-[#171717] font-medium">
                      Complimentary postal service
                    </p>
                    <h2 className="font-serif text-3xl font-normal text-[#171717] mt-0.5">
                      Request free swatches by post
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePanel('none')}
                    className="text-xs text-[#555555] hover:text-[#171717] underline underline-offset-4 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <form onSubmit={handleSubmitSwatch} className="mt-5 space-y-5">
                  <div>
                    <p className="text-xs font-medium text-[#555555] mb-2.5">
                      Fabrics &amp; approximate metres you are considering
                    </p>
                    <div className="divide-y divide-[#D8D6D1] border border-[#D8D6D1] bg-[#F5F4F1]">
                      {items.map((item) => {
                        const checked = !excludedIds[item.id];
                        const val = consideredMetres[item.id] ?? item.metres;
                        return (
                          <div
                            key={item.id}
                            className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setExcludedIds((prev) => ({
                                    ...prev,
                                    [item.id]: !e.target.checked,
                                  }))
                                }
                                className="w-4 h-4 accent-[#171717]"
                              />
                              <span
                                className="w-4 h-4 border border-black/20 shrink-0"
                                style={{ backgroundColor: item.variantHex }}
                              />
                              <span className="truncate text-[#171717]">
                                {item.fabricName} ({item.variantName}) ·{' '}
                                <span className="text-[#888888]">{item.room}</span>
                              </span>
                            </label>
                            {checked && (
                              <label className="inline-flex items-center gap-1.5 text-[#555555] shrink-0">
                                <span>Est. m:</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="200"
                                  value={val}
                                  onChange={(e) =>
                                    setConsideredMetres((prev) => ({
                                      ...prev,
                                      [item.id]: Math.max(
                                        0,
                                        parseInt(e.target.value, 10) || 0
                                      ),
                                    }))
                                  }
                                  className="w-16 bg-white border border-[#D8D6D1] px-2 py-1 font-mono tabular-nums text-[#171717]"
                                />
                              </label>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Full name
                      </span>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Priya Nair"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Mobile number (10 digits)
                      </span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="98200 12345"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm font-mono text-[#171717]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Email {preferredContactMethod === 'Email' ? '*' : '(optional)'}
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1.5">
                        Preferred contact method
                      </span>
                      <select
                        value={preferredContactMethod}
                        onChange={(e) =>
                          setPreferredContactMethod(
                            e.target.value as PreferredContactMethod
                          )
                        }
                        className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                      >
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Phone">Phone call</option>
                        <option value="Email">Email</option>
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1.5">
                      Postal address
                    </span>
                    <textarea
                      rows={2}
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Flat / Wing, Building, Road, Locality, City PIN"
                      className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1.5">
                      Notes (optional)
                    </span>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Comparing shades for a west-facing bedroom window"
                      className="w-full bg-[#F5F4F1] border border-[#D8D6D1] px-3 py-2.5 text-sm text-[#171717]"
                    />
                  </label>

                  {error && (
                    <p
                      role="alert"
                      className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3.5 py-2.5"
                    >
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <p className="text-[11.5px] text-[#888888]">
                      Complimentary courier cuttings dispatched from Mumbai.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="bg-[#171717] hover:bg-[#171717] disabled:opacity-50 text-white px-6 py-3 text-sm font-medium cursor-pointer"
                    >
                      {submitting ? 'Sending request...' : 'Send free swatch request'}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>

          {/* Summary sidebar */}
          <aside className="lg:col-span-5 bg-[#F5F4F1] border border-[#D8D6D1] p-6 sm:p-8 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl font-normal text-[#171717]">
              Project summary
            </h2>

            <dl className="mt-5 space-y-3 text-sm pb-5 border-b border-[#D8D6D1]">
              <div className="flex justify-between">
                <dt className="text-[#555555]">Rooms in project</dt>
                <dd className="font-mono tabular-nums text-[#171717]">
                  {totals.roomCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#555555]">Total items</dt>
                <dd className="font-mono tabular-nums text-[#171717]">
                  {totals.itemCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#555555]">Total cloth metres</dt>
                <dd className="font-mono tabular-nums text-[#171717]">
                  {totals.metres} m
                </dd>
              </div>
              {totals.swatchOnlyCount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#555555]">Swatch-only cuttings</dt>
                  <dd className="font-mono tabular-nums text-[#171717]">
                    {totals.swatchOnlyCount} (free)
                  </dd>
                </div>
              )}
            </dl>

            {/* Per-room subtotals breakdown */}
            {groupedByRoom.some(([, ri]) => ri.length > 0) && (
              <div className="py-4 border-b border-[#D8D6D1] space-y-2 text-xs">
                <p className="text-[11px] uppercase tracking-[0.08em] text-[#888888] font-mono">
                  Room subtotals
                </p>
                {groupedByRoom
                  .filter(([, ri]) => ri.length > 0)
                  .map(([rName, ri]) => {
                    const rSub = ri.reduce(
                      (s, it) => s + (it.mode === 'swatch' ? 0 : it.metres * it.pricePerMetre),
                      0
                    );
                    return (
                      <div key={rName} className="flex justify-between text-[#555555]">
                        <span>{rName}</span>
                        <span className="font-mono tabular-nums text-[#171717]">
                          {rSub > 0 ? formatINR(rSub) : 'Free swatch'}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}

            <div className="py-5 flex items-baseline justify-between">
              <span className="text-sm text-[#555555]">
                Overall project total
              </span>
              <span className="font-mono text-2xl font-medium tabular-nums text-[#171717]">
                {totals.clothTotal > 0 ? formatINR(totals.clothTotal) : 'Free'}
              </span>
            </div>
            <p className="text-[11.5px] text-[#888888] leading-relaxed mb-6">
              Uses live per-metre catalogue pricing. Final invoice confirms roll yardage, lining, stitching, or tracks if requested.
            </p>

            <div className="space-y-2.5">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => openPanel('checkout')}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#171717] hover:bg-[#171717] text-white px-5 py-3.5 text-sm font-medium cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Proceed to Room-Wise Checkout</span>
                </button>
              )}

              <button
                type="button"
                onClick={onGoToBooking}
                className="w-full inline-flex items-center justify-center gap-2.5 border border-[#171717] bg-white text-[#171717] hover:bg-[#F5F4F1] px-5 py-3 text-sm font-medium cursor-pointer"
              >
                <span>Book Home Swatch &amp; Measure Visit</span>
                <span className="px-1.5 py-[2px] text-[9.5px] leading-none font-mono tracking-[0.08em] uppercase bg-[#171717] text-white">
                  Free
                </span>
              </button>

              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => openPanel('swatch')}
                  className="w-full inline-flex items-center justify-center gap-2 border border-[#D8D6D1] bg-white text-[#171717] hover:border-[#171717] px-5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  <SwatchBook className="w-3.5 h-3.5" />
                  <span>Courier complimentary 12×12 cm cuttings</span>
                </button>
              )}

              <button
                type="button"
                onClick={onContinueBrowsing}
                className="w-full text-center text-xs text-[#555555] hover:text-[#171717] underline underline-offset-4 py-2 cursor-pointer"
              >
                Continue browsing fabrics
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
