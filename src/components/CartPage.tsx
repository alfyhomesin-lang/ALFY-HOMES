import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  Download,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  SwatchBook,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../data/fabrics';
import { CURTAIN_ESTIMATE_DISCLAIMER } from '../lib/calculator';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { buildWhatsAppShareUrl } from '../lib/fabricCopy';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  checkPinCodeServiceability,
  makeSlotId,
} from '../lib/firestoreService';
import {
  MAX_SWATCHES,
  canAddAnotherSwatch,
  countSwatchItems,
  getCategoryLabel,
  getItemCategory,
  getItemIntent,
} from '../lib/selectionRules';
import {
  cartItemsToReceiptLines,
  downloadOrderReceiptPdf,
  type OrderReceiptPdfOptions,
} from '../lib/receiptPdf';
import { downloadSelectionSheetPdf } from '../lib/selectionSheetPdf';
import {
  VISIT_MEASURE_ITEMS,
  getVisitChargeDisplay,
  getVisitItemLabel,
  type VisitMeasureItemId,
} from '../lib/visitBooking';
import {
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  isLiningEligibleItem,
  normalizeLiningChoice,
  summarizeOrderLiningStatus,
} from '../lib/lining';
import {
  PRESET_PROJECT_ROOMS,
  SELECT_LATER_ROOM,
  type BookedSlotDoc,
  type CartItem,
  type ConsultancyAvailabilityConfig,
  type ContactDetails,
  type CurtainLiningChoice,
  type CustomerSession,
  type Fabric,
  type LiningConfig,
  type OrderRoomGroup,
  type PreferredContactMethod,
  type SavedItemIntent,
  type SwatchDeliveryMethod,
} from '../types';
import { CurtainLiningSelector } from './CurtainLiningSelector';
import { FabricSwatch } from './FabricSwatch';

export interface UnifiedSelectionReceipt {
  requestCode: string;
  orderCode?: string;
  swatchReference?: string;
  bookingCode?: string;
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  pinCode: string;
  notes?: string;
  roomsSummary: OrderRoomGroup[];
  orderSubtotal: number;
  swatchCount: number;
  swatchDeliveryMethod?: SwatchDeliveryMethod;
  visitDate?: string;
  visitSlot?: string;
  measureItems?: string[];
  measurementNeeded?: boolean;
  savedItemsSnapshot: CartItem[];
}

export interface SubmitUnifiedSelectionPayload {
  customerName: string;
  phone: string;
  email?: string;
  preferredContactMethod: PreferredContactMethod;
  deliveryAddress: string;
  pinCode: string;
  notes: string;
  bookConsultancy: boolean;
  swatchDeliveryMethod?: SwatchDeliveryMethod;
  preferredDate?: string;
  timeSlot?: string;
  measureItems?: VisitMeasureItemId[];
}

interface CartPageProps {
  items: CartItem[];
  allFabrics?: Fabric[];
  projectRooms: string[];
  session: CustomerSession | null;
  savedContact: ContactDetails | null;
  consultancyConfig?: ConsultancyAvailabilityConfig;
  liningConfig?: LiningConfig;
  bookedSlots?: Record<string, BookedSlotDoc>;
  onAddRoom: (roomName: string) => void;
  onRemoveRoom: (roomName: string) => void;
  onChangeItemRoom: (itemId: string, nextRoom: string) => void;
  onUpdateMetres: (itemId: string, nextMetres: number) => void;
  onUpdateItemIntent: (itemId: string, nextIntent: SavedItemIntent) => { ok: boolean; message?: string };
  onUpdateItemLining: (itemId: string, nextChoice: CurtainLiningChoice) => void;
  onToggleMeasurementNeeded: (itemId: string, needed: boolean) => void;
  onRemoveItem: (itemId: string) => void;
  onBrowseForRoom: (roomName: string) => void;
  onSelectFabric: (fabricId: string) => void;
  onContinueBrowsing: () => void;
  onOpenWhatsAppEnquiry?: (pinCode: string) => void;
  onSubmitUnifiedSelection: (
    payload: SubmitUnifiedSelectionPayload
  ) => Promise<UnifiedSelectionReceipt>;
}

function getNextAvailableDate(config: ConsultancyAvailabilityConfig): string {
  const now = new Date();
  for (let offset = 1; offset <= 45; offset++) {
    const check = new Date(now);
    check.setDate(now.getDate() + offset);
    const iso = check.toISOString().slice(0, 10);
    if (
      config.activeWeekdays.includes(check.getDay()) &&
      !config.blockedDates.includes(iso)
    ) {
      return iso;
    }
  }
  const fallback = new Date(now);
  fallback.setDate(now.getDate() + 1);
  return fallback.toISOString().slice(0, 10);
}

export function CartPage({
  items,
  allFabrics = [],
  projectRooms,
  session,
  savedContact,
  consultancyConfig = DEFAULT_CONSULTANCY_CONFIG,
  liningConfig,
  bookedSlots = {},
  onAddRoom,
  onChangeItemRoom,
  onUpdateMetres,
  onUpdateItemIntent,
  onUpdateItemLining,
  onToggleMeasurementNeeded,
  onRemoveItem,
  onBrowseForRoom,
  onSelectFabric,
  onContinueBrowsing,
  onOpenWhatsAppEnquiry,
  onSubmitUnifiedSelection,
}: CartPageProps) {
  const sameMobileSaved =
    session &&
    savedContact &&
    normalizeIndianMobile(savedContact.phone) ===
      normalizeIndianMobile(session.mobile);

  const [newRoomInput, setNewRoomInput] = useState('');
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [swatchAlert, setSwatchAlert] = useState<string | null>(null);

  // Customer details (collected ONCE)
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

  // Optional consultancy state
  const [bookConsultancy, setBookConsultancy] = useState(false);
  const [swatchDeliveryMethod, setSwatchDeliveryMethod] =
    useState<SwatchDeliveryMethod>('bring-to-visit');
  const [measureItems, setMeasureItems] = useState<VisitMeasureItemId[]>([
    'curtains',
  ]);
  const [preferredDate, setPreferredDate] = useState(() =>
    getNextAvailableDate(consultancyConfig)
  );
  const [timeSlot, setTimeSlot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<UnifiedSelectionReceipt | null>(null);

  useEffect(() => {
    const nextName = session?.name || savedContact?.name || '';
    const nextPhone = session?.mobile || savedContact?.phone || '';
    const nextEmail = session?.email || savedContact?.email || '';
    const nextAddress = session
      ? sameMobileSaved
        ? savedContact.address
        : ''
      : (savedContact?.address ?? '');
    const nextPin = savedContact?.pinCode ?? '';

    if (nextName) setCustomerName((cur) => cur || nextName);
    if (nextPhone) setPhone((cur) => cur || nextPhone);
    if (nextEmail) setEmail((cur) => cur || nextEmail);
    if (nextAddress) setAddress((cur) => cur || nextAddress);
    if (nextPin) setPinCode((cur) => cur || nextPin);
  }, [session, savedContact, sameMobileSaved]);

  const fabricPhotoMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of allFabrics) {
      if (f.photoUrl) map.set(f.id, f.photoUrl);
    }
    return map;
  }, [allFabrics]);

  const orderItems = useMemo(
    () => items.filter((i) => getItemIntent(i) === 'order'),
    [items]
  );
  const swatchItems = useMemo(
    () => items.filter((i) => getItemIntent(i) === 'swatch'),
    [items]
  );
  const swatchCount = useMemo(() => countSwatchItems(items), [items]);
  const anyOrderNeedsMeasurement = useMemo(
    () => orderItems.some((i) => Boolean(i.measurementNeeded)),
    [orderItems]
  );

  const allRoomOptions = useMemo(() => {
    const merged = new Set<string>([
      ...projectRooms,
      ...items.map((i) => i.room),
      ...PRESET_PROJECT_ROOMS,
      SELECT_LATER_ROOM,
    ]);
    return Array.from(merged).filter(Boolean);
  }, [projectRooms, items]);

  const orderTotals = useMemo(() => {
    let metres = 0;
    let clothTotal = 0;
    const roomSet = new Set<string>();
    for (const item of items) {
      if (item.room.trim()) roomSet.add(item.room.trim());
    }
    for (const item of orderItems) {
      metres += item.metres;
      clothTotal += item.metres * item.pricePerMetre;
    }
    const liningSummary = summarizeOrderLiningStatus(orderItems, liningConfig);
    return {
      roomCount: roomSet.size,
      metres,
      clothTotal,
      liningSummary,
    };
  }, [items, orderItems, liningConfig]);

  const visitChargeText = getVisitChargeDisplay(consultancyConfig);

  const pinCheck = useMemo(
    () => checkPinCodeServiceability(pinCode, consultancyConfig),
    [pinCode, consultancyConfig]
  );

  const dateStatus = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!preferredDate) {
      return { valid: false, reason: 'Please choose a date.' };
    }
    if (preferredDate < todayIso) {
      return { valid: false, reason: 'Please choose today or a future date.' };
    }
    if (consultancyConfig.blockedDates.includes(preferredDate)) {
      return {
        valid: false,
        reason: 'This date is closed or fully booked. Please pick another date.',
      };
    }
    const [y, m, d] = preferredDate.split('-').map(Number);
    const dayObj = new Date(y, (m || 1) - 1, d || 1);
    if (!consultancyConfig.activeWeekdays.includes(dayObj.getDay())) {
      return {
        valid: false,
        reason: 'Visits are not available on this weekday. Please pick another day.',
      };
    }
    return { valid: true, reason: '' };
  }, [preferredDate, consultancyConfig]);

  const slotOptions = useMemo(() => {
    return consultancyConfig.timeSlots.map((slotLabel) => {
      const id = makeSlotId(preferredDate, slotLabel);
      const doc = bookedSlots[id];
      const cap = doc?.capacity || consultancyConfig.defaultSlotCapacity || 2;
      const bookedCount = doc?.bookedCount ?? 0;
      const blocked = Boolean(doc?.blockedByStaff);
      const remaining = Math.max(0, cap - bookedCount);
      const available = dateStatus.valid && !blocked && remaining > 0;
      return {
        slotLabel,
        available,
        statusLabel: !dateStatus.valid
          ? 'Unavailable'
          : blocked
            ? 'Unavailable'
            : remaining === 0
              ? 'Full'
              : `${remaining} left`,
      };
    });
  }, [preferredDate, bookedSlots, consultancyConfig, dateStatus.valid]);

  useEffect(() => {
    if (!bookConsultancy) return;
    const stillValid = slotOptions.some(
      (opt) => opt.slotLabel === timeSlot && opt.available
    );
    if (!stillValid) {
      const firstOpen = slotOptions.find((opt) => opt.available)?.slotLabel ?? '';
      if (firstOpen !== timeSlot) {
        setTimeSlot(firstOpen);
      }
    }
  }, [bookConsultancy, slotOptions, timeSlot]);

  const handleToggleMeasureItem = (id: VisitMeasureItemId) => {
    setMeasureItems((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddRoomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newRoomInput.trim();
    if (!cleaned) return;
    onAddRoom(cleaned);
    setNewRoomInput('');
    setShowAddRoom(false);
  };

  const handleIntentToggle = (itemId: string, nextIntent: SavedItemIntent) => {
    if (nextIntent === 'swatch') {
      const check = canAddAnotherSwatch(items, itemId);
      if (!check.allowed) {
        setSwatchAlert(check.message ?? `Maximum ${MAX_SWATCHES} swatches allowed.`);
        return;
      }
    }
    const res = onUpdateItemIntent(itemId, nextIntent);
    if (!res.ok && res.message) {
      setSwatchAlert(res.message);
    } else {
      setSwatchAlert(null);
    }
  };

  const handleDownloadPdf = (snapshotItems?: CartItem[], ref?: string, visitLabel?: string, swatchLabel?: string) => {
    downloadSelectionSheetPdf({
      items: snapshotItems ?? items,
      projectRooms,
      liningConfig,
      customerName: customerName.trim() || undefined,
      phone: phone.trim() || undefined,
      referenceCode: ref,
      visitScheduleLabel: visitLabel,
      swatchDeliveryLabel: swatchLabel,
    });
  };

  const buildUnifiedReceiptPdfOptions = (
    res: UnifiedSelectionReceipt,
    emailValue?: string,
    noteValue?: string
  ): OrderReceiptPdfOptions => ({
    receiptTitle: res.bookingCode
      ? 'OFFICIAL ORDER & CONSULTANCY RECEIPT'
      : res.orderCode
        ? 'OFFICIAL FABRIC ORDER RECEIPT'
        : 'OFFICIAL SWATCH REQUEST RECEIPT',
    orderCode: res.orderCode,
    requestCode: res.requestCode,
    swatchReference: res.swatchReference,
    bookingCode: res.bookingCode,
    customerName: res.customerName,
    phone: res.phone,
    email: emailValue,
    deliveryAddress: res.deliveryAddress,
    pinCode: res.pinCode,
    items: cartItemsToReceiptLines(res.savedItemsSnapshot),
    liningConfig,
    subtotal: res.orderSubtotal,
    swatchCount: res.swatchCount,
    swatchDeliveryLabel: res.swatchReference
      ? res.swatchDeliveryMethod === 'bring-to-visit'
        ? 'Bring swatches to visit'
        : 'Deliver swatches separately'
      : undefined,
    visitScheduleLabel: res.bookingCode
      ? `${res.visitDate} · ${res.visitSlot}`
      : undefined,
    measureItemsLabel:
      res.measureItems && res.measureItems.length > 0
        ? res.measureItems.join(', ')
        : undefined,
    measurementNeeded: res.measurementNeeded,
    notes: noteValue,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (items.length === 0) {
      setError('Add at least one fabric to submit your selection.');
      return;
    }
    if (swatchItems.length > MAX_SWATCHES) {
      setError(`You can include up to ${MAX_SWATCHES} swatches. Switch extra swatches to "Order fabric" or remove them.`);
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

    if (bookConsultancy) {
      if (!pinCheck.serviceable) {
        setError(
          `Home visits are currently paused or outside our area for PIN ${cleanPin}. You can uncheck consultancy to submit your fabrics/swatches or message us on WhatsApp.`
        );
        return;
      }
      if (!dateStatus.valid) {
        setError(dateStatus.reason);
        return;
      }
      const chosenSlot = slotOptions.find((s) => s.slotLabel === timeSlot && s.available);
      if (!chosenSlot) {
        setError('Please pick an available date and time slot for the consultancy visit.');
        return;
      }
      if (measureItems.length === 0 && swatchItems.length === 0) {
        setError('Please select at least one item to measure for your consultancy visit.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await onSubmitUnifiedSelection({
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: email.trim() || undefined,
        preferredContactMethod,
        deliveryAddress: address.trim(),
        pinCode: cleanPin,
        notes: notes.trim(),
        bookConsultancy,
        swatchDeliveryMethod:
          swatchItems.length > 0
            ? bookConsultancy
              ? swatchDeliveryMethod
              : 'deliver'
            : undefined,
        preferredDate: bookConsultancy ? preferredDate : undefined,
        timeSlot: bookConsultancy ? timeSlot : undefined,
        measureItems: bookConsultancy ? measureItems : undefined,
      });
      setReceipt(res);
      try {
        downloadOrderReceiptPdf(
          buildUnifiedReceiptPdfOptions(res, email.trim() || undefined, notes.trim() || undefined)
        );
      } catch {
        // Receipt confirmation card keeps manual PDF download button
      }
      setNotes('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your request right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderItemRow = (item: CartItem) => {
    const intent = getItemIntent(item);
    const categoryLabel = getCategoryLabel(getItemCategory(item));
    const photo = item.photoUrl ?? fabricPhotoMap.get(item.fabricId);
    const sourceFabric = allFabrics.find((f) => f.id === item.fabricId);
    const showLining =
      intent === 'order' &&
      (isLiningEligibleItem(item, sourceFabric) ||
        (item.liningChoice && item.liningChoice !== 'none'));
    const liningBd = showLining
      ? buildLiningBreakdown(item, liningConfig)
      : null;

    return (
      <div key={item.id} className="py-5 flex items-start gap-4">
        <button
          type="button"
          onClick={() => onSelectFabric(item.fabricId)}
          className="w-20 h-20 shrink-0 border border-[#D9D1C4] overflow-hidden cursor-pointer bg-[#F7F2EA]"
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
                className="font-serif text-xl font-medium text-[#2B2B2B] hover:underline underline-offset-4 text-left cursor-pointer"
              >
                {item.fabricName}
              </button>
              <p className="text-xs text-[#5C5852] mt-0.5">
                {item.variantName} · {categoryLabel}
                {item.fabricSku ? ` · ${item.fabricSku}` : ''}
                {intent === 'order' ? ` · ${formatINR(item.pricePerMetre)}/m` : ''}
              </p>
              {liningBd && liningBd.hasLining && (
                <p className="text-xs text-[#2B2B2B] mt-1">
                  Lining: <strong>{liningBd.choiceLabel}</strong> ({liningBd.stitchNote}) · Qty: <strong className="font-mono">{liningBd.quantityText}</strong> · Cost: <strong className="font-mono">{liningBd.costText}</strong>
                </p>
              )}
              {item.note && (
                <p className="text-[11.5px] text-[#5C5852] mt-1 font-mono">
                  {item.note}
                </p>
              )}
            </div>
            <p className="font-mono text-sm tabular-nums text-[#2B2B2B] whitespace-nowrap shrink-0">
              {intent === 'swatch'
                ? 'Swatch'
                : formatINR(item.metres * item.pricePerMetre)}
            </p>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Toggle intent */}
              <div className="inline-flex border border-[#D9D1C4] bg-[#F7F2EA] p-0.5">
                <button
                  type="button"
                  onClick={() => handleIntentToggle(item.id, 'order')}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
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
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    intent === 'swatch'
                      ? 'bg-[#2B2B2B] text-[#F7F2EA]'
                      : 'text-[#5C5852] hover:text-[#2B2B2B]'
                  }`}
                >
                  Swatch first
                </button>
              </div>

              {intent === 'order' ? (
                <>
                  <div className="inline-flex items-center border border-[#D9D1C4] bg-[#FBF8F3]">
                    <button
                      type="button"
                      aria-label={`Decrease metres for ${item.fabricName}`}
                      onClick={() =>
                        onUpdateMetres(item.id, Math.max(1, item.metres - 1))
                      }
                      className="w-8 h-8 flex items-center justify-center text-[#2B2B2B] hover:bg-[#F7F2EA] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-3 font-mono text-xs tabular-nums text-[#2B2B2B]">
                      {item.metres} m
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase metres for ${item.fabricName}`}
                      onClick={() => onUpdateMetres(item.id, item.metres + 1)}
                      className="w-8 h-8 flex items-center justify-center text-[#2B2B2B] hover:bg-[#F7F2EA] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs text-[#2B2B2B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.measurementNeeded)}
                      onChange={(e) =>
                        onToggleMeasurementNeeded(item.id, e.target.checked)
                      }
                      className="accent-[#7A1F32]"
                    />
                    <span>Measurement needed</span>
                  </label>
                </>
              ) : (
                <span className="text-xs text-[#5C5852]">
                  12 × 12 cm cutting
                </span>
              )}

              {/* Room selector */}
              <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5852]">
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
                  className="bg-[#F7F2EA] border border-[#D9D1C4] px-2 py-1 text-xs text-[#2B2B2B]"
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
              className="inline-flex items-center gap-1 text-xs text-[#5C5852] hover:text-[#7A1F32] py-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>

          {showLining && (
            <div className="mt-3">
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
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-16">
      {/* Header */}
      <div className="pb-6 border-b border-[#B08D57]/55 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852] mb-1.5">
            One Review Screen · Orders, Swatches &amp; Optional Consultancy
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em]">
            Review &amp; Submit.
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#F7F2EA] px-3.5 py-2 text-xs font-medium text-[#2B2B2B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download selection sheet (PDF)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddRoom((v) => !v)}
            className="inline-flex items-center gap-1.5 border border-[#D9D1C4] bg-[#FBF8F3] hover:border-[#2B2B2B] px-3.5 py-2 text-xs font-medium text-[#2B2B2B] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add room</span>
          </button>
        </div>
      </div>

      {swatchAlert && (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-3 bg-[#F7ECEE] border border-[#D8B4BC] px-4 py-3 text-xs text-[#7A1F32]"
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

      {/* Add room inline bar */}
      {showAddRoom && (
        <form
          onSubmit={handleAddRoomSubmit}
          className="mt-5 p-4 bg-[#DDE2D5] border border-[#C6CEBC] flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <label className="flex-1 block">
            <span className="block text-xs text-[#5C5852] mb-1">
              Room name
            </span>
            <input
              type="text"
              autoFocus
              value={newRoomInput}
              onChange={(e) => setNewRoomInput(e.target.value)}
              placeholder="e.g., Study, Formal Lounge, Verandah"
              className="w-full bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-sm text-[#2B2B2B]"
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
                className="px-2.5 py-2 text-xs border border-[#D9D1C4] bg-[#FBF8F3] hover:border-[#2B2B2B] text-[#2B2B2B] cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="bg-[#2B2B2B] text-[#F7F2EA] px-4 py-2 text-xs font-medium cursor-pointer shrink-0"
          >
            Create room
          </button>
        </form>
      )}

      {/* Confirmation Receipt */}
      {receipt && (
        <section className="mt-8 bg-[#FBF8F3] border border-[#B08D57] p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <Check className="w-5 h-5 text-[#7A1F32] shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <p className="text-xs font-mono text-[#7A1F32] uppercase tracking-[0.1em]">
                Request received · {receipt.requestCode}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#2B2B2B]">
                Thank you, {receipt.customerName}. Everything is saved in one request.
              </h2>
              <p className="text-sm text-[#5C5852]">
                We will confirm price, stock and delivery before you pay. No online payment yet.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-y border-[#D9D1C4] py-4">
            {receipt.orderCode && (
              <div>
                <dt className="text-[#5C5852]">Fabric order ref</dt>
                <dd className="font-mono font-medium text-[#2B2B2B] mt-0.5">
                  {receipt.orderCode}
                  {receipt.measurementNeeded ? ' · Waiting for measurements' : ''}
                </dd>
              </div>
            )}
            {receipt.swatchReference && (
              <div>
                <dt className="text-[#5C5852]">Swatch ref ({receipt.swatchCount})</dt>
                <dd className="font-mono font-medium text-[#2B2B2B] mt-0.5">
                  {receipt.swatchReference} ·{' '}
                  {receipt.swatchDeliveryMethod === 'bring-to-visit'
                    ? 'Bring to visit'
                    : 'Deliver separately'}
                </dd>
              </div>
            )}
            {receipt.bookingCode && (
              <div>
                <dt className="text-[#5C5852]">Consultancy visit ref</dt>
                <dd className="font-mono font-medium text-[#2B2B2B] mt-0.5">
                  {receipt.bookingCode} · {receipt.visitDate} ({receipt.visitSlot})
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                downloadOrderReceiptPdf(
                  buildUnifiedReceiptPdfOptions(receipt, receipt.email, receipt.notes)
                )
              }
              className="inline-flex items-center gap-2 bg-[#2B2B2B] hover:bg-[#1A1A1A] text-[#F7F2EA] px-4 py-2.5 text-xs font-medium cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Official Receipt (PDF)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleDownloadPdf(
                  receipt.savedItemsSnapshot,
                  receipt.requestCode,
                  receipt.bookingCode
                    ? `${receipt.visitDate} · ${receipt.visitSlot}`
                    : undefined,
                  receipt.swatchReference
                    ? receipt.swatchDeliveryMethod === 'bring-to-visit'
                      ? 'Bring to visit'
                      : 'Deliver separately'
                    : undefined
                )
              }
              className="inline-flex items-center gap-2 border border-[#2B2B2B] bg-[#F7F2EA] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] px-4 py-2.5 text-xs font-medium text-[#2B2B2B] cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Selection Sheet (PDF)</span>
            </button>

            <a
              href={buildWhatsAppShareUrl(
                `Hello ALFY HOMES, my selection request reference is ${receipt.requestCode}.` +
                  (receipt.orderCode ? ` Order: ${receipt.orderCode}.` : '') +
                  (receipt.swatchReference
                    ? ` Swatches: ${receipt.swatchReference} (${
                        receipt.swatchDeliveryMethod === 'bring-to-visit'
                          ? 'bring to visit'
                          : 'deliver'
                      }).`
                    : '') +
                  (receipt.bookingCode
                    ? ` Consultancy: ${receipt.bookingCode} on ${receipt.visitDate} (${receipt.visitSlot}).`
                    : '') +
                  ` PIN: ${receipt.pinCode}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-4 py-2.5 text-xs font-medium transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={onContinueBrowsing}
              className="text-xs text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 cursor-pointer"
            >
              Continue browsing
            </button>
          </div>
        </section>
      )}

      {items.length === 0 ? (
        !receipt && (
          <div className="py-20 text-center border-b border-[#D9D1C4]">
            <h2 className="font-serif text-3xl font-normal text-[#2B2B2B]">
              Your project cart is empty.
            </h2>
            <p className="mt-2.5 text-sm text-[#5C5852] max-w-md mx-auto leading-relaxed">
              Save fabrics from Browse or Find Fabric — pick a room, category, and whether to Order fabric or Swatch first (up to {MAX_SWATCHES} swatches).
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onContinueBrowsing}
                className="inline-flex items-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-6 py-3 text-sm font-medium cursor-pointer transition-colors"
              >
                <span>Browse fabrics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
        >
          {/* Left column: Two separate lists + unified details & optional consultancy */}
          <div className="lg:col-span-7 space-y-8">
            {/* LIST 1: ORDER FABRIC */}
            <section className="border border-[#D9D1C4] bg-[#FBF8F3] p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#2B2B2B]/20">
                <div>
                  <h2 className="font-serif text-2xl font-medium text-[#2B2B2B]">
                    Order fabric ({orderItems.length})
                  </h2>
                  <p className="text-xs text-[#5C5852] mt-0.5">
                    {orderItems.length > 0
                      ? `${orderTotals.metres} m total · Est. ${formatINR(orderTotals.clothTotal)}`
                      : 'No fabrics marked to order yet.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onBrowseForRoom(projectRooms[0] || 'Living Room')}
                  className="text-xs font-medium text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
                >
                  + Add fabric
                </button>
              </div>

              {orderItems.length === 0 ? (
                <p className="py-5 text-xs text-[#5C5852]">
                  Switch any swatch below to &ldquo;Order fabric&rdquo; if you want to order yardage right away.
                </p>
              ) : (
                <div className="divide-y divide-[#D9D1C4]">
                  {orderItems.map(renderItemRow)}
                </div>
              )}

              {anyOrderNeedsMeasurement && (
                <p className="mt-3 text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3 py-2">
                  Items marked &ldquo;Measurement needed&rdquo; will wait until site measurements are recorded before cutting or dispatch.
                </p>
              )}
            </section>

            {/* LIST 2: SWATCH FIRST (max 5) */}
            <section className="border border-[#D9D1C4] bg-[#FBF8F3] p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#2B2B2B]/20">
                <div>
                  <h2 className="font-serif text-2xl font-medium text-[#2B2B2B]">
                    Swatch first ({swatchCount}/{MAX_SWATCHES})
                  </h2>
                  <p className="text-xs text-[#5C5852] mt-0.5">
                    12 × 12 cm cuttings to review in your room light. Maximum {MAX_SWATCHES} swatches per request.
                  </p>
                </div>
              </div>

              {swatchItems.length === 0 ? (
                <p className="py-5 text-xs text-[#5C5852]">
                  No swatches selected. You can switch up to {MAX_SWATCHES} saved fabrics to &ldquo;Swatch first&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-[#D9D1C4]">
                  {swatchItems.map(renderItemRow)}
                </div>
              )}
            </section>

            {/* OPTIONAL CONSULTANCY */}
            <section className="border border-[#C6CEBC] bg-[#DDE2D5] p-5 sm:p-6 space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bookConsultancy}
                  onChange={(e) => setBookConsultancy(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#7A1F32]"
                />
                <div>
                  <span className="font-serif text-xl font-medium text-[#2B2B2B] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#7A1F32]" />
                    <span>Also book a home consultancy visit (optional)</span>
                  </span>
                  <span className="block text-xs text-[#5C5852] mt-0.5">
                    Our team can visit to measure windows/furniture and review fabrics in your space.
                  </span>
                </div>
              </label>

              {bookConsultancy && (
                <div className="space-y-5 pt-4 border-t border-[#2B2B2B]/15">
                  {/* Bring swatches vs deliver (only shown if swatches exist) */}
                  {swatchItems.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#2B2B2B]">
                        How would you like to receive your {swatchCount}{' '}
                        {swatchCount === 1 ? 'swatch' : 'swatches'}?
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <label
                          className={`flex items-start gap-2.5 p-3 border text-xs cursor-pointer transition-colors ${
                            swatchDeliveryMethod === 'bring-to-visit'
                              ? 'bg-[#FBF8F3] border-[#2B2B2B]'
                              : 'bg-[#FBF8F3]/60 border-[#C6CEBC] hover:border-[#2B2B2B]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="swatchDeliveryMethod"
                            checked={swatchDeliveryMethod === 'bring-to-visit'}
                            onChange={() => setSwatchDeliveryMethod('bring-to-visit')}
                            className="mt-0.5 accent-[#7A1F32]"
                          />
                          <span>
                            <span className="font-medium text-[#2B2B2B] block">
                              Bring swatches to the visit
                            </span>
                            <span className="text-[#5C5852]">
                              Our consultant carries them on your booked date
                            </span>
                          </span>
                        </label>

                        <label
                          className={`flex items-start gap-2.5 p-3 border text-xs cursor-pointer transition-colors ${
                            swatchDeliveryMethod === 'deliver'
                              ? 'bg-[#FBF8F3] border-[#2B2B2B]'
                              : 'bg-[#FBF8F3]/60 border-[#C6CEBC] hover:border-[#2B2B2B]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="swatchDeliveryMethod"
                            checked={swatchDeliveryMethod === 'deliver'}
                            onChange={() => setSwatchDeliveryMethod('deliver')}
                            className="mt-0.5 accent-[#7A1F32]"
                          />
                          <span>
                            <span className="font-medium text-[#2B2B2B] block">
                              Deliver swatches separately
                            </span>
                            <span className="text-[#5C5852]">
                              Couriered to your delivery address below
                            </span>
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Items to measure */}
                  <div>
                    <p className="text-xs font-medium text-[#2B2B2B] mb-2">
                      Items to measure
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {VISIT_MEASURE_ITEMS.map((item) => {
                        const active = measureItems.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleMeasureItem(item.id)}
                            className={`px-3 py-1.5 text-xs border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                                : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B]'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                    {measureItems.length > 0 && (
                      <p className="text-[11px] text-[#5C5852] mt-1.5">
                        Selected: {measureItems.map(getVisitItemLabel).join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Date & live time slots */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="block text-xs font-medium text-[#2B2B2B] mb-1">
                        Preferred visit date *
                      </span>
                      <input
                        type="date"
                        value={preferredDate}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => {
                          setPreferredDate(e.target.value);
                          setTimeSlot('');
                        }}
                        className="w-full bg-[#FBF8F3] border border-[#D9D1C4] px-3 py-2 text-sm font-mono text-[#2B2B2B]"
                      />
                      {!dateStatus.valid && (
                        <span className="block text-[11px] text-[#7A1F32] mt-1">
                          {dateStatus.reason}
                        </span>
                      )}
                    </label>

                    <div>
                      <span className="block text-xs font-medium text-[#2B2B2B] mb-1">
                        Available time slot *
                      </span>
                      <div className="grid grid-cols-1 gap-1.5">
                        {slotOptions.map((opt) => (
                          <button
                            key={opt.slotLabel}
                            type="button"
                            disabled={!opt.available}
                            onClick={() => setTimeSlot(opt.slotLabel)}
                            className={`flex items-center justify-between px-3 py-2 text-xs border transition-colors ${
                              timeSlot === opt.slotLabel && opt.available
                                ? 'bg-[#7A1F32] text-[#F7F2EA] border-[#7A1F32] cursor-pointer'
                                : opt.available
                                  ? 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B] cursor-pointer'
                                  : 'bg-[#F7F2EA]/70 text-[#8E8980] border-[#D9D1C4] cursor-not-allowed'
                            }`}
                          >
                            <span>{opt.slotLabel}</span>
                            <span className="font-mono text-[10.5px]">
                              {opt.statusLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Visit charge transparency */}
                  <div className="text-xs bg-[#FBF8F3] border border-[#D9D1C4] px-3.5 py-2.5 flex flex-wrap justify-between gap-2">
                    <span className="text-[#5C5852]">Visit charge</span>
                    <span className="font-medium text-[#2B2B2B]">{visitChargeText}</span>
                  </div>

                  {/* PIN check when consultancy enabled */}
                  {pinCode.replace(/\D/g, '').length === 6 && !pinCheck.serviceable && (
                    <div className="bg-[#F7ECEE] border border-[#D8B4BC] p-3 text-xs text-[#7A1F32] flex flex-col gap-2">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{pinCheck.message}</span>
                      </div>
                      {onOpenWhatsAppEnquiry && (
                        <button
                          type="button"
                          onClick={() => onOpenWhatsAppEnquiry(pinCheck.normalized)}
                          className="self-start inline-flex items-center gap-1.5 underline font-medium cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Ask on WhatsApp</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Customer Details (Collected ONCE) */}
            <section className="border border-[#D9D1C4] bg-[#FBF8F3] p-5 sm:p-6 space-y-4">
              <div className="pb-2 border-b border-[#D9D1C4]">
                <h2 className="font-serif text-2xl font-medium text-[#2B2B2B]">
                  Your details
                </h2>
                <p className="text-xs text-[#5C5852] mt-0.5">
                  Entered once for your order, swatches{bookConsultancy ? ', and home visit' : ''}. Remembered on this device.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-xs text-[#5C5852] mb-1.5">
                    Full name *
                  </span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-[#5C5852] mb-1.5">
                    Mobile number (10 digits) *
                  </span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98200 12345"
                    className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm font-mono text-[#2B2B2B]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block">
                  <span className="block text-xs text-[#5C5852] mb-1.5">
                    Email {preferredContactMethod === 'Email' ? '*' : '(optional)'}
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-[#5C5852] mb-1.5">
                    6-digit PIN code *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) =>
                      setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="400001"
                    className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm font-mono text-[#2B2B2B]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-[#5C5852] mb-1.5">
                    Preferred contact
                  </span>
                  <select
                    value={preferredContactMethod}
                    onChange={(e) =>
                      setPreferredContactMethod(
                        e.target.value as PreferredContactMethod
                      )
                    }
                    className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B]"
                  >
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Phone">Phone call</option>
                    <option value="Email">Email</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="block text-xs text-[#5C5852] mb-1.5">
                  Delivery / visit address *
                </span>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat / Wing, Building, Road, Locality, City"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#5C5852] mb-1.5">
                  Notes (optional)
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any tailoring, cutting, or visit note"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B]"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3.5 py-2.5"
                >
                  {error}
                </p>
              )}
            </section>
          </div>

          {/* Right column: Summary sidebar (Sage highlight section) */}
          <aside className="lg:col-span-5 bg-[#DDE2D5] border border-[#C6CEBC] p-6 sm:p-8 lg:sticky lg:top-24 space-y-5">
            <h2 className="font-serif text-2xl font-normal text-[#2B2B2B]">
              Selection summary
            </h2>

            <dl className="space-y-2.5 text-sm pb-5 border-b border-[#2B2B2B]/15">
              <div className="flex justify-between">
                <dt className="text-[#5C5852]">Rooms</dt>
                <dd className="font-mono tabular-nums text-[#2B2B2B]">
                  {orderTotals.roomCount}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5C5852]">Order fabrics</dt>
                <dd className="font-mono tabular-nums text-[#2B2B2B]">
                  {orderItems.length} ({orderTotals.metres} m)
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5C5852]">Swatches (max {MAX_SWATCHES})</dt>
                <dd className="font-mono tabular-nums text-[#2B2B2B]">
                  {swatchCount} / {MAX_SWATCHES}
                </dd>
              </div>
              {swatchItems.length > 0 && bookConsultancy && (
                <div className="flex justify-between text-xs">
                  <dt className="text-[#5C5852]">Swatch handover</dt>
                  <dd className="text-[#2B2B2B] font-medium">
                    {swatchDeliveryMethod === 'bring-to-visit'
                      ? 'Bring to visit'
                      : 'Deliver separately'}
                  </dd>
                </div>
              )}
              {bookConsultancy && (
                <div className="flex justify-between text-xs">
                  <dt className="text-[#5C5852]">Consultancy visit</dt>
                  <dd className="text-[#2B2B2B] font-mono">
                    {preferredDate}{timeSlot ? ` · ${timeSlot}` : ''}
                  </dd>
                </div>
              )}
            </dl>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-[#5C5852]">
                  Est. cloth subtotal
                </span>
                <span className="font-mono text-2xl font-medium tabular-nums text-[#2B2B2B]">
                  {orderTotals.clothTotal > 0
                    ? formatINR(orderTotals.clothTotal)
                    : 'Swatch pack'}
                </span>
              </div>

              {orderTotals.liningSummary.hasAnyLining && (
                <div className="bg-[#FBF8F3] border border-[#C6CEBC] px-3 py-2.5 space-y-1.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[#5C5852]">
                      Curtain lining (stitched)
                    </span>
                    <span className="font-mono font-semibold text-[#2B2B2B]">
                      {orderTotals.liningSummary.hasUnconfirmedLining
                        ? LINING_TO_BE_CONFIRMED
                        : formatINR(orderTotals.liningSummary.confirmedLiningSubtotal)}
                    </span>
                  </div>
                  {orderItems
                    .filter((it) => it.liningChoice && it.liningChoice !== 'none')
                    .map((it) => {
                      const bd = buildLiningBreakdown(it, liningConfig);
                      return (
                        <div
                          key={`sum-${it.id}`}
                          className="flex flex-wrap items-baseline justify-between gap-2 text-[11px] text-[#5C5852]"
                        >
                          <span>
                            {it.fabricName}: {bd.choiceLabel}
                          </span>
                          <span className="font-mono text-[#2B2B2B]">
                            Qty {bd.quantityText} · {bd.costText}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <p className="text-[11.5px] text-[#2B2B2B] bg-[#F7F2EA] border border-[#B08D57]/55 px-3 py-2.5 leading-relaxed">
              {CURTAIN_ESTIMATE_DISCLAIMER}
            </p>

            {anyOrderNeedsMeasurement && (
              <p className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3 py-2">
                Includes items marked &ldquo;Measurement needed&rdquo; — held until measured.
              </p>
            )}

            <p className="text-[11.5px] text-[#5C5852] leading-relaxed">
              We will confirm price, stock and delivery before you pay. No online payment yet.
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] disabled:opacity-50 text-[#F7F2EA] px-5 py-3.5 text-sm font-medium cursor-pointer transition-colors"
              >
                {bookConsultancy ? (
                  <SwatchBook className="w-4 h-4" />
                ) : (
                  <ShoppingBag className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? 'Submitting request...'
                    : bookConsultancy
                      ? 'Submit selection & book visit'
                      : 'Submit selection request'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadPdf(
                    undefined,
                    undefined,
                    bookConsultancy && timeSlot
                      ? `${preferredDate} · ${timeSlot}`
                      : undefined,
                    swatchItems.length > 0
                      ? bookConsultancy && swatchDeliveryMethod === 'bring-to-visit'
                        ? 'Bring to visit'
                        : 'Deliver separately'
                      : undefined
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] hover:bg-[#F7F2EA] px-5 py-2.5 text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download selection sheet (PDF)</span>
              </button>

              <button
                type="button"
                onClick={onContinueBrowsing}
                className="w-full text-center text-xs text-[#5C5852] hover:text-[#2B2B2B] underline underline-offset-4 py-2 cursor-pointer"
              >
                Continue browsing fabrics
              </button>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
