import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Download,
  MessageCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { FABRICS, MATERIAL_LABELS } from '../data/fabrics';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { buildWhatsAppShareUrl } from '../lib/fabricCopy';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  checkPinCodeServiceability,
  makeSlotId,
} from '../lib/firestoreService';
import { downloadConsultancyReceiptPdf } from '../lib/receiptPdf';
import {
  MAX_VISIT_FABRICS,
  VISIT_MEASURE_ITEMS,
  buildVisitRooms,
  deriveMeasurementServiceType,
  deriveVisitServiceType,
  fabricToVisitSelection,
  getVisitChargeDisplay,
  getVisitItemLabel,
  type VisitMeasureItemId,
} from '../lib/visitBooking';
import type {
  BookedSlotDoc,
  CartItem,
  ConsultancyAvailabilityConfig,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancySwatchSelection,
  ContactDetails,
  CustomerSession,
  Fabric,
  MeasurementServiceType,
  PreferredContactMethod,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

export interface ConsultancyReceipt {
  bookingCode: string;
  requestCode: string;
  serviceType: ConsultancyServiceType;
  customerName: string;
  phone: string;
  address: string;
  pinCode: string;
  preferredDate: string;
  timeSlot: string;
  rooms: ConsultancyRoomSpec[];
  selectedFabrics: ConsultancySwatchSelection[];
  measurementServiceType?: MeasurementServiceType;
}

interface BookingPageProps {
  session: CustomerSession | null;
  firebaseUserEmail?: string | null;
  savedContact: ContactDetails | null;
  allFabrics?: Fabric[];
  visitFabricIds?: string[];
  swatchFirstItems?: CartItem[];
  preselectedFabricId?: string | null;
  onSyncVisitFabricIds?: (nextIds: string[]) => void;
  onRemoveSwatchFirstFabric?: (fabricId: string) => void;
  consultancyConfig?: ConsultancyAvailabilityConfig;
  bookedSlots?: Record<string, BookedSlotDoc>;
  onOpenWhatsAppEnquiry?: (pinCode: string) => void;
  onSubmitConsultancy: (payload: {
    serviceType: ConsultancyServiceType;
    customerName: string;
    phone: string;
    email?: string;
    preferredContactMethod: PreferredContactMethod;
    address: string;
    pinCode: string;
    preferredDate: string;
    timeSlot: string;
    rooms: ConsultancyRoomSpec[];
    selectedFabrics: ConsultancySwatchSelection[];
    measurementServiceType?: MeasurementServiceType;
    measurementFollowUp?: Record<string, string>;
    notes?: string;
  }) => Promise<ConsultancyReceipt>;
  onContinueBrowsing: () => void;
  onGoToAccount?: () => void;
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

export function BookingPage({
  session,
  firebaseUserEmail,
  savedContact,
  allFabrics = FABRICS,
  visitFabricIds = [],
  swatchFirstItems = [],
  preselectedFabricId = null,
  onSyncVisitFabricIds,
  onRemoveSwatchFirstFabric,
  consultancyConfig = DEFAULT_CONSULTANCY_CONFIG,
  bookedSlots = {},
  onOpenWhatsAppEnquiry,
  onSubmitConsultancy,
  onContinueBrowsing,
  onGoToAccount,
}: BookingPageProps) {
  const sameMobileSaved =
    session &&
    savedContact &&
    session.mobile &&
    normalizeIndianMobile(savedContact.phone) ===
      normalizeIndianMobile(session.mobile);

  // 1. Items to measure
  const [measureItems, setMeasureItems] = useState<VisitMeasureItemId[]>([
    'curtains',
  ]);

  // 2. Contact details
  const [customerName, setCustomerName] = useState(
    session ? session.name : (savedContact?.name ?? '')
  );
  const [phone, setPhone] = useState(
    session?.mobile || savedContact?.phone || ''
  );
  const [address, setAddress] = useState(
    session
      ? sameMobileSaved
        ? savedContact.address
        : ''
      : (savedContact?.address ?? '')
  );
  const [pinCode, setPinCode] = useState(savedContact?.pinCode ?? '');

  // 3. Date & slot
  const [preferredDate, setPreferredDate] = useState(() =>
    getNextAvailableDate(consultancyConfig)
  );
  const [timeSlot, setTimeSlot] = useState('');

  // 4. Selected fabrics (optional, max 10) — auto-include Swatch first & preselected fabrics with saved shades/rooms
  const [selectedFabrics, setSelectedFabrics] = useState<
    ConsultancySwatchSelection[]
  >(() => {
    const swatchByFabricId = new Map<string, CartItem>();
    for (const item of swatchFirstItems) {
      if (!swatchByFabricId.has(item.fabricId)) {
        swatchByFabricId.set(item.fabricId, item);
      }
    }
    const swatchIds = Array.from(swatchByFabricId.keys());
    const mergedIds = Array.from(
      new Set([
        ...(preselectedFabricId ? [preselectedFabricId] : []),
        ...swatchIds,
        ...visitFabricIds,
      ])
    );
    const out: ConsultancySwatchSelection[] = [];
    for (const id of mergedIds.slice(0, MAX_VISIT_FABRICS)) {
      const fab = allFabrics.find((f) => f.id === id);
      if (fab) {
        const savedSwatch = swatchByFabricId.get(id);
        out.push(
          fabricToVisitSelection(fab, savedSwatch?.variantId, savedSwatch?.room)
        );
      }
    }
    return out;
  });
  const [showFabricPicker, setShowFabricPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConsultancyReceipt | null>(null);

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
            ? 'Blocked'
            : remaining === 0
              ? 'Booked'
              : remaining === 1
                ? '1 left'
                : 'Open',
      };
    });
  }, [bookedSlots, consultancyConfig, preferredDate, dateStatus.valid]);

  const effectiveTimeSlot = useMemo(() => {
    const chosen = slotOptions.find(
      (s) => s.slotLabel === timeSlot && s.available
    );
    if (chosen) return chosen.slotLabel;
    return slotOptions.find((s) => s.available)?.slotLabel ?? '';
  }, [slotOptions, timeSlot]);

  const pickerResults = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return allFabrics
      .filter((f) => f.available !== false && f.stockStatus !== 'unavailable')
      .filter((f) => {
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.sku.toLowerCase().includes(q) ||
          f.material.toLowerCase().includes(q) ||
          f.variants.some((v) => v.name.toLowerCase().includes(q))
        );
      })
      .slice(0, 12);
  }, [allFabrics, pickerSearch]);

  const syncIds = (nextList: ConsultancySwatchSelection[]) => {
    onSyncVisitFabricIds?.(
      Array.from(new Set(nextList.map((item) => item.fabricId))).slice(
        0,
        MAX_VISIT_FABRICS
      )
    );
  };

  const toggleMeasureItem = (id: VisitMeasureItemId) => {
    setMeasureItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFabric = (fabric: Fabric) => {
    const alreadyPicked = selectedFabrics.some((f) => f.fabricId === fabric.id);
    let next: ConsultancySwatchSelection[];
    if (alreadyPicked) {
      next = selectedFabrics.filter((f) => f.fabricId !== fabric.id);
    } else if (selectedFabrics.length >= MAX_VISIT_FABRICS) {
      return;
    } else {
      const savedSwatch = swatchFirstItems.find(
        (item) => item.fabricId === fabric.id
      );
      next = [
        ...selectedFabrics,
        fabricToVisitSelection(fabric, savedSwatch?.variantId, savedSwatch?.room),
      ];
    }
    setSelectedFabrics(next);
    syncIds(next);
    if (
      alreadyPicked &&
      swatchFirstItems.some((item) => item.fabricId === fabric.id)
    ) {
      onRemoveSwatchFirstFabric?.(fabric.id);
    }
  };

  const handleRemoveFabric = (fabricId: string) => {
    const wasSwatchFirst = swatchFirstItems.some(
      (item) => item.fabricId === fabricId
    );
    const next = selectedFabrics.filter((f) => f.fabricId !== fabricId);
    setSelectedFabrics(next);
    syncIds(next);
    if (wasSwatchFirst) {
      onRemoveSwatchFirstFabric?.(fabricId);
    }
  };

  const handleShadeChange = (
    fabricId: string,
    nextVariantName: string,
    nextHex: string
  ) => {
    setSelectedFabrics((prev) =>
      prev.map((item) =>
        item.fabricId === fabricId
          ? { ...item, variantName: nextVariantName, variantHex: nextHex }
          : item
      )
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (measureItems.length === 0 && selectedFabrics.length === 0) {
      setError('Select at least one item to measure or one fabric to see.');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (address.trim().length < 10) {
      setError('Please enter your full home address.');
      return;
    }
    if (!pinCheck.validFormat) {
      setError('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (!pinCheck.serviceable) {
      setError(pinCheck.message);
      return;
    }
    if (!dateStatus.valid) {
      setError(dateStatus.reason);
      return;
    }
    if (!effectiveTimeSlot) {
      setError('No open slots remain for that date. Please pick another date.');
      return;
    }
    if (!consent) {
      setError('Please confirm consent so our team can contact you for this visit.');
      return;
    }

    const serviceType = deriveVisitServiceType(
      measureItems,
      selectedFabrics.length
    );
    const rooms = buildVisitRooms(measureItems, selectedFabrics);
    const measurementServiceType = deriveMeasurementServiceType(measureItems);
    const itemsLabel =
      measureItems.length > 0
        ? measureItems.map(getVisitItemLabel).join(', ')
        : 'Swatch viewing only';

    setSubmitting(true);
    try {
      const saved = await onSubmitConsultancy({
        serviceType,
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: (firebaseUserEmail || session?.email || savedContact?.email || '').trim() || undefined,
        preferredContactMethod: 'WhatsApp',
        address: address.trim(),
        pinCode: pinCheck.normalized,
        preferredDate,
        timeSlot: effectiveTimeSlot,
        rooms,
        selectedFabrics: selectedFabrics.slice(0, MAX_VISIT_FABRICS),
        measurementServiceType,
        measurementFollowUp: {
          'Items to measure': itemsLabel,
          Consent: `Given on ${new Date().toISOString().slice(0, 10)}`,
        },
      });
      setReceipt(saved);
      try {
        downloadConsultancyReceiptPdf({
          booking: saved,
          allFabrics,
          visitChargeLabel: visitChargeText,
        });
      } catch {
        // Confirmation screen also offers manual receipt PDF button
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your booking right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 pt-12 pb-16">
        <div className="bg-[#FBF8F3] border border-[#B08D57]/60 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B]">
            <Check className="w-4 h-4 shrink-0 text-[#7A1F32]" />
            <span>Home visit saved</span>
          </div>

          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#2B2B2B] uppercase tracking-[-0.02em]">
            Reference: {receipt.bookingCode}
          </h1>
          <p className="text-xs font-mono text-[#5C5852]">
            Request ref: {receipt.requestCode}
          </p>

          <dl className="pt-4 border-t border-[#B08D57]/45 space-y-3 text-sm">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5C5852]">Date &amp; time</dt>
              <dd className="font-mono text-[#2B2B2B]">
                {receipt.preferredDate} · {receipt.timeSlot}
              </dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5C5852]">Items to measure</dt>
              <dd className="text-[#2B2B2B] sm:text-right">
                {receipt.rooms.map((r) => r.roomName).join(', ')}
              </dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5C5852]">Address &amp; PIN</dt>
              <dd className="text-[#2B2B2B] sm:text-right max-w-xs">
                {receipt.address} · {receipt.pinCode}
              </dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5C5852]">Visit charge</dt>
              <dd className="text-[#2B2B2B] sm:text-right text-xs">
                {visitChargeText}
              </dd>
            </div>
            {receipt.selectedFabrics.length > 0 && (
              <div className="pt-3 border-t border-[#D9D1C4]">
                <dt className="text-[#5C5852] text-xs mb-2">
                  Fabrics to carry ({receipt.selectedFabrics.length})
                </dt>
                <dd className="space-y-1 text-xs text-[#2B2B2B]">
                  {receipt.selectedFabrics.map((sw, idx) => (
                    <p key={`${sw.fabricId}-${idx}`}>
                      {sw.fabricName} — {sw.variantName}
                    </p>
                  ))}
                </dd>
              </div>
            )}
          </dl>

          <p className="text-xs text-[#2B2B2B] bg-[#DDE2D5] border border-[#C6CEBC] px-3.5 py-2.5 leading-relaxed">
            Your formal consultancy receipt PDF has been generated automatically. Our team will contact {receipt.phone} to confirm before arriving.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                downloadConsultancyReceiptPdf({
                  booking: receipt,
                  allFabrics,
                  visitChargeLabel: visitChargeText,
                })
              }
              className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#F7F2EA] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] text-[#2B2B2B] px-5 py-2.5 text-xs font-medium cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Receipt (PDF)</span>
            </button>
            <a
              href={buildWhatsAppShareUrl(
                `Hello ALFY HOMES, my consultancy booking reference is ${receipt.bookingCode} (Request ${receipt.requestCode}). Date: ${receipt.preferredDate}, Slot: ${receipt.timeSlot}, PIN: ${receipt.pinCode}.${receipt.selectedFabrics.length > 0 ? ` Fabrics: ${receipt.selectedFabrics.map((f) => f.fabricName).join(', ')}.` : ''}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.08em] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onContinueBrowsing}
              className="border border-[#D9D1C4] bg-[#FBF8F3] hover:border-[#2B2B2B] text-[#2B2B2B] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
            >
              Browse Fabrics
            </button>
            {onGoToAccount && (
              <button
                type="button"
                onClick={onGoToAccount}
                className="border border-[#D9D1C4] text-[#2B2B2B] hover:border-[#B08D57] px-5 py-2.5 text-xs font-medium cursor-pointer"
              >
                {firebaseUserEmail ? 'View in Account' : 'Optional: Sign in to track'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-16">
      <header className="pb-5 border-b border-[#B08D57]/55">
        <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#5C5852] mb-1.5">
          Home Visit · No Login Required
        </p>
        <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#2B2B2B] uppercase tracking-[-0.025em] leading-[1.06]">
          Book a home visit: see swatches and get measured
        </h1>
        <p className="mt-2 text-xs text-[#5C5852]">
          Coverage: {consultancyConfig.serviceAreaLabel}
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        {/* 1. Items to measure */}
        <section className="bg-[#FBF8F3] border border-[#D9D1C4] p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold">
              1. Items to measure
            </h2>
            <span className="text-[11px] text-[#5C5852]">
              Select one or more
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {VISIT_MEASURE_ITEMS.map((item) => {
              const active = measureItems.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleMeasureItem(item.id)}
                  aria-pressed={active}
                  className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                      : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#B08D57]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Contact & PIN */}
        <section className="bg-[#FBF8F3] border border-[#D9D1C4] p-5 space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold">
            2. Name, mobile, address &amp; PIN code
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                Name *
              </span>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                Mobile (10 digits) *
              </span>
              <input
                type="tel"
                required
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98200 12345"
                className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm font-mono text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <label className="block sm:col-span-2">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                Address *
              </span>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Flat, building, street, locality, city"
                className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                PIN code *
              </span>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={pinCode}
                onChange={(e) =>
                  setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="400001"
                className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2.5 text-sm font-mono text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
              />
            </label>
          </div>

          {pinCode.length === 6 && (
            <div
              className={`p-3 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                pinCheck.serviceable
                  ? 'bg-[#DDE2D5] border-[#C6CEBC] text-[#2B2B2B]'
                  : 'bg-[#F7ECEE] border-[#D8B4BC] text-[#7A1F32]'
              }`}
            >
              <div className="flex items-start gap-2">
                {pinCheck.serviceable ? (
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{pinCheck.message}</span>
              </div>
              {!pinCheck.serviceable && onOpenWhatsAppEnquiry && (
                <button
                  type="button"
                  onClick={() => onOpenWhatsAppEnquiry(pinCheck.normalized)}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-3.5 py-1.5 text-[11px] font-medium shrink-0 cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Ask on WhatsApp</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* 3. Date & Time */}
        <section className="bg-[#FBF8F3] border border-[#D9D1C4] p-5 space-y-3.5">
          <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#7A1F32]" />
            <span>3. Available date &amp; time</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-start">
            <label className="block">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                Date *
              </span>
              <input
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm font-mono text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
              />
            </label>
            <div className="sm:col-span-2">
              <span className="block text-[11px] text-[#5C5852] mb-1">
                Time slot *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {slotOptions.map((slot) => {
                  const active =
                    slot.available && effectiveTimeSlot === slot.slotLabel;
                  return (
                    <button
                      key={slot.slotLabel}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setTimeSlot(slot.slotLabel)}
                      className={`px-3 py-2 border text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B] cursor-pointer'
                          : slot.available
                            ? 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#B08D57] cursor-pointer'
                            : 'bg-[#F7F2EA]/60 text-[#8F8A82] border-[#E4DDD2] cursor-not-allowed'
                      }`}
                    >
                      <span className="font-mono text-[11.5px] truncate">
                        {slot.slotLabel}
                      </span>
                      <span
                        className={`text-[10px] font-mono shrink-0 ${
                          active ? 'text-[#DDE2D5]' : 'text-[#5C5852]'
                        }`}
                      >
                        {slot.statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {!dateStatus.valid && (
            <p className="text-xs text-[#7A1F32]">{dateStatus.reason}</p>
          )}
        </section>

        {/* 4. Selected fabrics (optional), charge, consent & Confirm (Sage highlight band) */}
        <section className="bg-[#DDE2D5] border border-[#C6CEBC] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold">
                4. Selected fabrics (optional · {selectedFabrics.length}/{MAX_VISIT_FABRICS})
              </h2>
              <p className="text-[11px] text-[#3D4238] mt-0.5">
                Up to {MAX_VISIT_FABRICS} fabrics our team will carry to your home.
                {swatchFirstItems.length > 0 &&
                  ' Your Swatch first fabrics are automatically included below.'}
              </p>
            </div>
            {selectedFabrics.length < MAX_VISIT_FABRICS && (
              <button
                type="button"
                onClick={() => setShowFabricPicker((v) => !v)}
                className="inline-flex items-center gap-1 border border-[#2B2B2B] bg-[#FBF8F3] px-3 py-1.5 text-[11px] font-medium text-[#2B2B2B] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>{showFabricPicker ? 'Close picker' : 'Add fabric'}</span>
              </button>
            )}
          </div>

          {selectedFabrics.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {selectedFabrics.map((sw) => {
                const fabObj = allFabrics.find((f) => f.id === sw.fabricId);
                return (
                  <div
                    key={sw.fabricId}
                    className="flex items-center gap-2.5 p-2 bg-[#FBF8F3] border border-[#C6CEBC]"
                  >
                    <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#D9D1C4] bg-[#F7F2EA]">
                      <FabricSwatch
                        hex={sw.variantHex || '#888888'}
                        accentHex={sw.variantHex || '#666666'}
                        weave={fabObj?.weave || 'linen-slub'}
                        opacity={fabObj?.opacity || 'light-filtering'}
                        view="flat"
                        photoUrl={sw.photoUrl ?? fabObj?.photoUrl}
                        className="w-full h-full"
                        label={sw.fabricName}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#2B2B2B] truncate">
                        {sw.fabricName}
                      </p>
                      {sw.room && sw.room !== 'Home visit' && (
                        <p className="text-[10.5px] text-[#5C5852] truncate">
                          Saved for {sw.room} · Swatch first
                        </p>
                      )}
                      {fabObj && fabObj.variants.length > 1 ? (
                        <select
                          aria-label={`Shade for ${sw.fabricName}`}
                          value={sw.variantName}
                          onChange={(e) => {
                            const nextVar = fabObj.variants.find(
                              (v) => v.name === e.target.value
                            );
                            if (nextVar) {
                              handleShadeChange(
                                sw.fabricId,
                                nextVar.name,
                                nextVar.hex
                              );
                            }
                          }}
                          className="mt-0.5 text-[11px] bg-[#F7F2EA] border border-[#D9D1C4] px-1.5 py-0.5 text-[#2B2B2B] max-w-full"
                        >
                          {fabObj.variants.map((v) => (
                            <option key={v.id} value={v.name}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <p className="text-[11px] text-[#5C5852] truncate">
                          {sw.variantName}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFabric(sw.fabricId)}
                      aria-label={`Remove ${sw.fabricName}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#5C5852] hover:text-[#7A1F32] transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {showFabricPicker && (
            <div className="p-3 bg-[#FBF8F3] border border-[#C6CEBC] space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5C5852] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search by fabric name, code or material..."
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] pl-8 pr-3 py-1.5 text-xs text-[#2B2B2B]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                {pickerResults.map((fabric) => {
                  const picked = selectedFabrics.some(
                    (f) => f.fabricId === fabric.id
                  );
                  const disabled =
                    !picked && selectedFabrics.length >= MAX_VISIT_FABRICS;
                  return (
                    <button
                      key={fabric.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleAddFabric(fabric)}
                      className={`p-2 border text-left flex items-center gap-2 text-xs ${
                        picked
                          ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B] cursor-pointer'
                          : disabled
                            ? 'bg-[#F7F2EA]/60 text-[#8F8A82] border-[#E4DDD2] cursor-not-allowed'
                            : 'bg-[#F7F2EA] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#B08D57] cursor-pointer'
                      }`}
                    >
                      <span className="truncate flex-1 font-medium">
                        {fabric.name}
                      </span>
                      <span
                        className={`text-[10px] shrink-0 ${
                          picked ? 'text-[#DDE2D5]' : 'text-[#5C5852]'
                        }`}
                      >
                        {picked ? 'Added' : MATERIAL_LABELS[fabric.material]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Visit charge & consent */}
          <div className="pt-3 border-t border-[#B08D57]/55 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs">
              <span className="font-mono uppercase tracking-[0.1em] text-[#3D4238]">
                Visit charge
              </span>
              <span className="text-[#2B2B2B] font-medium sm:text-right">
                {visitChargeText}
              </span>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#2B2B2B] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#7A1F32] shrink-0"
              />
              <span>
                I consent to ALFY HOMES contacting me by phone or WhatsApp to
                confirm and carry out this home visit.
              </span>
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onContinueBrowsing}
              className="text-xs text-[#2B2B2B] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
            >
              Back to browsing
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#7A1F32] hover:bg-[#611827] disabled:opacity-50 text-[#F7F2EA] px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
            >
              {submitting ? 'Saving booking...' : 'Confirm home visit'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
