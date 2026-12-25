import { useEffect, useState } from 'react';
import {
  Mail,
  MessageCircle,
  Phone,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR } from '../../data/fabrics';
import {
  addRequestInternalEntry,
  subscribeRequestInternal,
  updateConsultancyBooking,
  updateCustomerRequest,
  updateFabricOrder,
  updateSwatchRequest,
} from '../../lib/firestoreService';
import {
  canTransitionOrderStatus,
  isOrderWaitingForMeasurement,
} from '../../lib/selectionRules';
import {
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  isLiningEligibleItem,
  summarizeOrderLiningStatus,
} from '../../lib/lining';
import type {
  ConsultancyBooking,
  ConsultancyStatus,
  CustomerRequest,
  CustomerRequestStatus,
  Fabric,
  FabricOrder,
  LiningConfig,
  OrderStatus,
  RequestInternalEntry,
  RequestPriority,
  StaffMember,
  SwatchRequest,
  SwatchStatus,
} from '../../types';
import { FabricSwatch } from '../FabricSwatch';

const ORDER_STATUSES: OrderStatus[] = [
  'Placed',
  'Confirmed',
  'In Preparation',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

const SWATCH_STATUSES: SwatchStatus[] = [
  'New',
  'Confirmed',
  'Payment pending',
  'Preparing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

const CONSULTANCY_STATUSES: ConsultancyStatus[] = [
  'New',
  'Confirmed',
  'Staff Assigned',
  'Visit Scheduled',
  'Visit Completed',
  'Reschedule Requested',
  'Cancelled',
];

const REQUEST_STATUSES: CustomerRequestStatus[] = [
  'New',
  'Contacted',
  'In progress',
  'Waiting for customer',
  'Swatch requested',
  'Swatch dispatched',
  'Quotation sent',
  'Completed',
  'Cancelled',
];

const PRIORITIES: RequestPriority[] = ['Low', 'Normal', 'High', 'Urgent'];

interface StaffInboxDrawerProps {
  request: CustomerRequest | null;
  linkedConsultancy?: ConsultancyBooking | null;
  linkedOrder?: FabricOrder | null;
  linkedSwatch?: SwatchRequest | null;
  fabrics?: Fabric[];
  liningConfig?: LiningConfig;
  currentStaff: StaffMember;
  staffMembers: StaffMember[];
  onClose: () => void;
  onDeleteRequest: (req: CustomerRequest) => Promise<void>;
  onFlash: (msg: string) => void;
}

export function StaffInboxDrawer({
  request,
  linkedConsultancy = null,
  linkedOrder = null,
  linkedSwatch = null,
  fabrics = [],
  liningConfig,
  currentStaff,
  staffMembers,
  onClose,
  onDeleteRequest,
  onFlash,
}: StaffInboxDrawerProps) {
  const [entries, setEntries] = useState<RequestInternalEntry[]>([]);
  const [status, setStatus] = useState<CustomerRequestStatus>('New');
  const [priority, setPriority] = useState<RequestPriority>('Normal');
  const [assignedUid, setAssignedUid] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [quotedStr, setQuotedStr] = useState('');
  const [quoteNote, setQuoteNote] = useState('');
  const [courierRef, setCourierRef] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [contactChannel, setContactChannel] = useState<'Phone' | 'WhatsApp' | 'Email'>('Phone');
  const [contactOutcome, setContactOutcome] = useState('');
  const [saving, setSaving] = useState(false);

  // Linked Home Visit state
  const [visitStatus, setVisitStatus] = useState<ConsultancyStatus>('New');
  const [visitAssignedUid, setVisitAssignedUid] = useState('');
  const [visitMeasurements, setVisitMeasurements] = useState<Record<string, string>>({});
  const [visitSwatchesNote, setVisitSwatchesNote] = useState('');
  const [visitOutcome, setVisitOutcome] = useState('');
  const [savingVisit, setSavingVisit] = useState(false);

  // Linked Order & Swatch states (unified request view)
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('Placed');
  const [savingOrder, setSavingOrder] = useState(false);
  const [swatchStatus, setSwatchStatus] = useState<SwatchStatus>('New');
  const [swatchRefInput, setSwatchRefInput] = useState('');
  const [savingSwatch, setSavingSwatch] = useState(false);

  useEffect(() => {
    if (!request) {
      setEntries([]);
      return;
    }
    setStatus(request.status);
    setPriority(request.priority);
    setAssignedUid(request.assignedStaffUid);
    setFollowUpDate(request.followUpDate ?? '');
    setQuotedStr(
      request.quotedAmount !== undefined ? String(request.quotedAmount) : ''
    );
    setQuoteNote(request.quotationNote ?? '');
    setCourierRef(request.swatchCourierRef ?? '');

    return subscribeRequestInternal(request.id, setEntries);
  }, [request]);

  useEffect(() => {
    if (!linkedConsultancy) {
      setVisitMeasurements({});
      setVisitSwatchesNote('');
      setVisitOutcome('');
      return;
    }
    setVisitStatus(linkedConsultancy.status);
    setVisitAssignedUid(linkedConsultancy.assignedStaffUid || '');
    const map: Record<string, string> = {};
    for (const rm of linkedConsultancy.rooms) {
      map[rm.id] = rm.recordedMeasurements ?? '';
    }
    setVisitMeasurements(map);
    setVisitSwatchesNote(linkedConsultancy.swatchesTakenSummary ?? '');
    setVisitOutcome(linkedConsultancy.outcomeSummary ?? '');
  }, [linkedConsultancy]);

  useEffect(() => {
    if (linkedOrder) {
      setOrderStatus(linkedOrder.status);
    }
  }, [linkedOrder]);

  useEffect(() => {
    if (linkedSwatch) {
      setSwatchStatus(linkedSwatch.status);
      setSwatchRefInput(linkedSwatch.courierRef ?? '');
    }
  }, [linkedSwatch]);

  if (!request) return null;

  const cleanPhone = request.phone.replace(/\D/g, '');
  const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  const matchedFabric = request.fabricId
    ? fabrics.find((f) => f.id === request.fabricId)
    : undefined;
  const matchedVariant =
    matchedFabric?.variants.find((v) => v.name === request.variantName) ??
    matchedFabric?.variants[0];
  const displaySku = request.fabricSku || matchedFabric?.sku;
  const displayPhotoUrl = request.fabricPhotoUrl || matchedFabric?.photoUrl;
  const formattedCreatedAt = request.createdAt
    ? new Date(request.createdAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  const waMessage = `Hello ${request.customerName}, thank you for contacting ALFY HOMES regarding ${
    request.fabricName
      ? `${request.fabricName}${request.variantName ? ` (${request.variantName})` : ''} (${request.requestCode})`
      : `${request.category} (${request.requestCode})`
  }. How may we assist you further?`;
  const emailSubject = `ALFY HOMES — ${request.requestCode}${
    request.fabricName ? ` · ${request.fabricName}` : ''
  }`;
  const emailBody = `Dear ${request.customerName},\n\nThank you for reaching out to ALFY HOMES regarding ${
    request.fabricName || request.category
  } (${request.requestCode}).\n\nWarm regards,\n${currentStaff.displayName}\nALFY HOMES Studio`;

  const handleSaveChanges = async () => {
    setSaving(true);
    try {
      const assignedMember = staffMembers.find((m) => m.uid === assignedUid);
      const parsedQuote = quotedStr.trim()
        ? Math.max(0, Math.round(Number(quotedStr) || 0))
        : null;

      await updateCustomerRequest(
        request,
        {
          status,
          priority,
          assignedStaffUid:
            currentStaff.role === 'ADMIN' ? assignedUid : undefined,
          assignedStaffName:
            currentStaff.role === 'ADMIN'
              ? assignedMember?.displayName || ''
              : undefined,
          followUpDate: followUpDate.trim(),
          quotedAmount: parsedQuote,
          quotationNote: quoteNote.trim(),
          swatchCourierRef: courierRef.trim(),
        },
        currentStaff,
        `Updated status=${status}, priority=${priority}${
          parsedQuote !== null ? `, quote=₹${parsedQuote}` : ''
        }`
      );
      onFlash(`Saved changes for ${request.requestCode}.`);
    } finally {
      setSaving(false);
    }
  };

  const handleAddInternalNote = async () => {
    if (!internalNote.trim()) return;
    setSaving(true);
    try {
      await addRequestInternalEntry(request.id, currentStaff, {
        entryType: 'note',
        summary: internalNote.trim(),
      });
      setInternalNote('');
      onFlash('Staff-only note added.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogContact = async () => {
    if (!contactOutcome.trim()) return;
    setSaving(true);
    try {
      await addRequestInternalEntry(request.id, currentStaff, {
        entryType: 'contact',
        contactChannel,
        outcome: contactOutcome.trim(),
        summary: `${contactChannel} outreach: ${contactOutcome.trim()}`,
      });
      setContactOutcome('');
      onFlash('Contact attempt logged.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVisitUpdates = async () => {
    if (!linkedConsultancy || savingVisit) return;
    setSavingVisit(true);
    try {
      const assignedMember = staffMembers.find((m) => m.uid === visitAssignedUid);
      const nextRooms = linkedConsultancy.rooms.map((rm) => ({
        ...rm,
        recordedMeasurements: (visitMeasurements[rm.id] ?? '').trim().slice(0, 600),
      }));
      await updateConsultancyBooking(
        linkedConsultancy,
        {
          status: visitStatus,
          assignedStaffUid:
            currentStaff.role === 'ADMIN' ? visitAssignedUid : undefined,
          assignedStaffName:
            currentStaff.role === 'ADMIN'
              ? assignedMember?.displayName || ''
              : undefined,
          rooms: nextRooms,
          swatchesTakenSummary: visitSwatchesNote.trim(),
          outcomeSummary: visitOutcome.trim(),
        },
        currentStaff,
        `Updated visit status=${visitStatus}, measurements saved (${nextRooms.filter((r) => r.recordedMeasurements).length}/${nextRooms.length} items)`
      );
      if (
        visitStatus === 'Visit Completed' &&
        linkedOrder &&
        isOrderWaitingForMeasurement(linkedOrder)
      ) {
        await updateFabricOrder(
          linkedOrder,
          { measurementsCompleted: true },
          currentStaff
        );
        onFlash(
          `Saved visit updates & released measurement hold on ${linkedOrder.orderCode}.`
        );
      } else {
        onFlash(`Saved home visit updates for ${linkedConsultancy.bookingCode}.`);
      }
    } finally {
      setSavingVisit(false);
    }
  };

  const handleSaveOrderStatus = async (nextMeasurementsCompleted?: boolean) => {
    if (!linkedOrder || savingOrder) return;
    setSavingOrder(true);
    try {
      await updateFabricOrder(
        linkedOrder,
        {
          status: orderStatus,
          measurementsCompleted: nextMeasurementsCompleted,
        },
        currentStaff
      );
      onFlash(
        nextMeasurementsCompleted
          ? `Measurements recorded for ${linkedOrder.orderCode} — order unlocked.`
          : `Order ${linkedOrder.orderCode} updated to ${orderStatus}.`
      );
    } catch (err) {
      onFlash(
        err instanceof Error
          ? err.message
          : 'Unable to update order status.'
      );
    } finally {
      setSavingOrder(false);
    }
  };

  const handleSaveSwatchStatus = async () => {
    if (!linkedSwatch || savingSwatch) return;
    setSavingSwatch(true);
    try {
      await updateSwatchRequest(
        linkedSwatch,
        {
          status: swatchStatus,
          courierRef: swatchRefInput.trim(),
        },
        currentStaff
      );
      onFlash(`Swatches ${linkedSwatch.reference} updated to ${swatchStatus}.`);
    } finally {
      setSavingSwatch(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={`Request ${request.requestCode} details`}
    >
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#EAEAEA] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EAEAEA] flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <p className="text-[11px] font-mono text-[#888888]">
              {request.requestCode} · {request.category}
            </p>
            <h2 className="font-serif text-2xl text-[#111111]">
              {request.customerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 text-[#555555] hover:text-[#111111] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Direct Contact Actions */}
          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:+${waPhone}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#EAEAEA] hover:border-[#000000] text-[#111111]"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call +91 {request.phone}</span>
            </a>
            <a
              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#000000] text-white"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp with Greeting</span>
            </a>
            {request.email && (
              <a
                href={`mailto:${request.email}?subject=${encodeURIComponent(
                  emailSubject
                )}&body=${encodeURIComponent(emailBody)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#EAEAEA] hover:border-[#000000] text-[#111111]"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email {request.email}</span>
              </a>
            )}
          </div>

          {/* Customer Submission Details */}
          <div className="p-4 bg-[#FAFAFA] border border-[#EAEAEA] space-y-2.5 text-xs">
            {(request.fabricName || matchedFabric || displayPhotoUrl) && (
              <div className="flex items-center gap-3 pb-3 border-b border-[#EAEAEA]">
                {(displayPhotoUrl || matchedVariant) && (
                  <div className="w-16 h-16 shrink-0 border border-[#EAEAEA] overflow-hidden bg-white">
                    {matchedFabric && matchedVariant ? (
                      <FabricSwatch
                        hex={matchedVariant.hex}
                        accentHex={matchedVariant.accentHex}
                        weave={matchedFabric.weave}
                        opacity={matchedFabric.opacity}
                        view="flat"
                        photoUrl={displayPhotoUrl}
                        className="w-full h-full"
                        label={request.fabricName || matchedFabric.name}
                      />
                    ) : (
                      <img
                        src={displayPhotoUrl}
                        alt={request.fabricName || 'Selected fabric'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-serif text-[#111111]">
                    {request.fabricName || matchedFabric?.name}
                    {request.variantName ? ` (${request.variantName})` : ''}
                  </p>
                  {displaySku && (
                    <p className="font-mono text-[11px] text-[#888888]">
                      Product Code / SKU: {displaySku}
                    </p>
                  )}
                  {matchedFabric && (
                    <p className="font-mono text-[11px] text-[#555555] mt-0.5">
                      {formatINR(matchedFabric.pricePerMetre)}/m · {matchedFabric.widthCm} cm
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between gap-2">
              <span className="text-[#888888]">Request Date</span>
              <span className="font-mono text-[#111111] text-right">
                {formattedCreatedAt}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#888888]">Preferred Contact</span>
              <span className="text-[#111111] font-medium">
                {request.preferredContactMethod}
              </span>
            </div>
            {request.intendedApplication && (
              <div className="flex justify-between gap-2">
                <span className="text-[#888888]">Intended Application</span>
                <span className="text-[#111111] text-right">
                  {request.intendedApplication}
                </span>
              </div>
            )}
            {request.preferredColour && (
              <div className="flex justify-between gap-2">
                <span className="text-[#888888]">Preferred Colour</span>
                <span className="text-[#111111] text-right">
                  {request.preferredColour}
                </span>
              </div>
            )}
            {request.requiredQuantity && (
              <div className="flex justify-between gap-2">
                <span className="text-[#888888]">Required Quantity</span>
                <span className="text-[#111111] text-right">
                  {request.requiredQuantity}
                </span>
              </div>
            )}
            {request.budget && (
              <div className="flex justify-between gap-2">
                <span className="text-[#888888]">Customer Budget</span>
                <span className="text-[#111111] text-right">
                  {request.budget}
                </span>
              </div>
            )}
            {request.deliveryAddress && (
              <div className="flex justify-between gap-2">
                <span className="text-[#888888]">Address</span>
                <span className="text-[#111111] text-right max-w-sm">
                  {request.deliveryAddress}
                </span>
              </div>
            )}
            {request.message && (
              <div className="pt-2 border-t border-[#EAEAEA]">
                <p className="text-[#888888] mb-1">Customer brief</p>
                <p className="text-[#111111] whitespace-pre-line leading-relaxed">
                  {request.message}
                </p>
              </div>
            )}
            {request.finderSummary && (
              <div className="pt-2 border-t border-[#EAEAEA]">
                <p className="text-[#888888] mb-1">Fabric Finder Preferences</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(request.finderSummary).map(([k, v]) => (
                    <div key={k} className="text-[11px]">
                      <span className="text-[#888888]">{k}: </span>
                      <span className="text-[#111111]">
                        {Array.isArray(v) ? v.join(', ') : v}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Separate Linked Order & Swatch Statuses (Unified Request View) */}
          {(linkedOrder || linkedSwatch) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {linkedOrder && (
                <div className="border border-[#B08D57]/60 bg-[#FBF8F3] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#EAEAEA]">
                    <div>
                      <p className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#555555]">
                        Order Status · {linkedOrder.orderCode}
                      </p>
                      <p className="text-xs font-mono text-[#111111] mt-0.5">
                        Cloth {formatINR(linkedOrder.subtotal)} · {linkedOrder.items.length} item{linkedOrder.items.length === 1 ? '' : 's'}
                      </p>
                      {(() => {
                        const lSum = summarizeOrderLiningStatus(
                          linkedOrder.items,
                          liningConfig
                        );
                        if (!lSum.hasAnyLining) return null;
                        return (
                          <p className="text-[11px] font-mono text-[#555555] mt-0.5">
                            Lining:{' '}
                            {lSum.hasUnconfirmedLining
                              ? LINING_TO_BE_CONFIRMED
                              : formatINR(lSum.confirmedLiningSubtotal)}
                          </p>
                        );
                      })()}
                    </div>
                    {isOrderWaitingForMeasurement(linkedOrder) && (
                      <span className="px-2 py-0.5 text-[10px] font-mono bg-[#F7ECEE] text-[#7A1F32] border border-[#D8B4BC]">
                        Measurement needed
                      </span>
                    )}
                    {linkedOrder.measurementNeeded && linkedOrder.measurementsCompleted && (
                      <span className="px-2 py-0.5 text-[10px] font-mono bg-[#DDE2D5] text-[#2B2B2B] border border-[#C6CEBC]">
                        Measured
                      </span>
                    )}
                  </div>

                  {linkedOrder.items.some((it) => {
                    const fab = fabrics.find((f) => f.id === it.fabricId);
                    return (
                      it.mode !== 'swatch' &&
                      (isLiningEligibleItem(it, fab) || Boolean(it.liningChoice))
                    );
                  }) && (
                    <div className="bg-white border border-[#EAEAEA] p-2.5 space-y-1 text-[11px]">
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
                        Curtain Lining Breakdown
                      </p>
                      {linkedOrder.items.map((it, idx) => {
                        const fab = fabrics.find((f) => f.id === it.fabricId);
                        if (
                          it.mode === 'swatch' ||
                          (!isLiningEligibleItem(it, fab) && !it.liningChoice)
                        ) {
                          return null;
                        }
                        const bd = buildLiningBreakdown(it, liningConfig);
                        return (
                          <div key={`${it.fabricId}-${idx}`} className="text-[#111111]">
                            <span>
                              {it.fabricName} ({it.room}):{' '}
                              <strong>{bd.choiceLabel}</strong>
                            </span>
                            {bd.hasLining && (
                              <span className="text-[#555555] font-mono">
                                {' '}
                                · Qty {bd.quantityText} · {bd.costText}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <label className="block">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Order status
                    </span>
                    <select
                      value={orderStatus}
                      onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    >
                      {ORDER_STATUSES.map((st) => {
                        const blocked = !canTransitionOrderStatus(linkedOrder, st);
                        return (
                          <option key={st} value={st} disabled={blocked}>
                            {st}{blocked ? ' (waiting for measurements)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>

                  {isOrderWaitingForMeasurement(linkedOrder) && (
                    <p className="text-[11px] text-[#7A1F32]">
                      Held until measured. Record measurements on the visit or release the hold below.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={savingOrder}
                      onClick={() => void handleSaveOrderStatus()}
                      className="bg-[#2B2B2B] text-white px-3.5 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {savingOrder ? 'Saving...' : 'Save Order Status'}
                    </button>
                    {isOrderWaitingForMeasurement(linkedOrder) && (
                      <button
                        type="button"
                        disabled={savingOrder}
                        onClick={() => void handleSaveOrderStatus(true)}
                        className="bg-[#7A1F32] text-white px-3.5 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Mark Measured
                      </button>
                    )}
                  </div>
                </div>
              )}

              {linkedSwatch && (
                <div className="border border-[#B08D57]/60 bg-[#FBF8F3] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#EAEAEA]">
                    <div>
                      <p className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#555555]">
                        Swatch Status · {linkedSwatch.reference}
                      </p>
                      <p className="text-xs text-[#111111] mt-0.5">
                        {linkedSwatch.items.length} cutting{linkedSwatch.items.length === 1 ? '' : 's'} ·{' '}
                        <span className="font-medium">
                          {linkedSwatch.swatchDeliveryMethod === 'bring-to-visit'
                            ? 'Bring to visit'
                            : 'Deliver separately'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Swatch status
                    </span>
                    <select
                      value={swatchStatus}
                      onChange={(e) => setSwatchStatus(e.target.value as SwatchStatus)}
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    >
                      {SWATCH_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Courier / tracking ref
                    </span>
                    <input
                      type="text"
                      value={swatchRefInput}
                      onChange={(e) => setSwatchRefInput(e.target.value)}
                      placeholder="Optional tracking ID"
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs font-mono text-[#111111]"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={savingSwatch}
                    onClick={() => void handleSaveSwatchStatus()}
                    className="bg-[#2B2B2B] text-white px-3.5 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {savingSwatch ? 'Saving...' : 'Save Swatch Status'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Linked Home Visit Details, Fabrics to Carry & Measurements */}
          {linkedConsultancy && (
            <div className="border border-[#111111] bg-[#FAFAFA] p-4 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#EAEAEA]">
                <div>
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.12em] text-[#555555]">
                    Home Visit · {linkedConsultancy.bookingCode}
                  </p>
                  <p className="text-xs font-mono text-[#111111] mt-0.5">
                    {linkedConsultancy.preferredDate} · {linkedConsultancy.timeSlot} · PIN {linkedConsultancy.pinCode}
                  </p>
                </div>
                <span className="px-2 py-0.5 text-[11px] font-mono bg-white border border-[#EAEAEA] text-[#111111]">
                  {linkedConsultancy.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Visit Status
                  </span>
                  <select
                    value={visitStatus}
                    onChange={(e) =>
                      setVisitStatus(e.target.value as ConsultancyStatus)
                    }
                    className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  >
                    {CONSULTANCY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                {currentStaff.role === 'ADMIN' ? (
                  <label className="block">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Assigned Person
                    </span>
                    <select
                      value={visitAssignedUid}
                      onChange={(e) => setVisitAssignedUid(e.target.value)}
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    >
                      <option value="">Unassigned</option>
                      {staffMembers
                        .filter((m) => m.active)
                        .map((m) => (
                          <option key={m.uid} value={m.uid}>
                            {m.displayName} ({m.role})
                          </option>
                        ))}
                    </select>
                  </label>
                ) : (
                  <div className="text-xs">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Assigned Person
                    </span>
                    <p className="py-2 text-[#111111] font-medium">
                      {linkedConsultancy.assignedStaffName || 'Unassigned'}
                    </p>
                  </div>
                )}
              </div>

              {/* Fabrics to carry */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[#555555] uppercase tracking-[0.06em]">
                  Fabrics to Carry ({linkedConsultancy.selectedFabrics.length})
                </p>
                {linkedConsultancy.selectedFabrics.length === 0 ? (
                  <p className="text-xs text-[#888888]">
                    No specific fabrics selected for this visit.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {linkedConsultancy.selectedFabrics.map((sw, idx) => {
                      const fabObj = fabrics.find((f) => f.id === sw.fabricId);
                      return (
                        <div
                          key={`${sw.fabricId}-${idx}`}
                          className="flex items-center gap-2.5 p-2 bg-white border border-[#EAEAEA]"
                        >
                          <div className="w-9 h-9 shrink-0 border border-[#EAEAEA] overflow-hidden">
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
                          <div className="min-w-0 text-xs">
                            <p className="font-medium text-[#111111] truncate">
                              {sw.fabricName}
                            </p>
                            <p className="text-[11px] text-[#555555] truncate">
                              {sw.variantName}
                              {sw.fabricSku ? ` · ${sw.fabricSku}` : ''}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Record measurements during the visit */}
              <div className="space-y-2.5 pt-2 border-t border-[#EAEAEA]">
                <p className="text-[11px] font-medium text-[#555555] uppercase tracking-[0.06em]">
                  Measurements Recorded During Visit
                </p>
                {linkedConsultancy.rooms.map((rm) => (
                  <label key={rm.id} className="block">
                    <span className="block text-[11px] text-[#111111] font-medium mb-1">
                      {rm.roomName}
                      {rm.serviceNeeded ? ` · ${rm.serviceNeeded}` : ''}
                    </span>
                    <input
                      type="text"
                      value={visitMeasurements[rm.id] ?? ''}
                      onChange={(e) =>
                        setVisitMeasurements((prev) => ({
                          ...prev,
                          [rm.id]: e.target.value,
                        }))
                      }
                      placeholder="e.g., Width 240 cm × Drop 275 cm, ceiling track"
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    />
                  </label>
                ))}

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Swatches Shown / Taken Note
                  </span>
                  <input
                    type="text"
                    value={visitSwatchesNote}
                    onChange={(e) => setVisitSwatchesNote(e.target.value)}
                    placeholder="Optional note on swatches carried or shortlisted"
                    className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Visit Outcome Summary
                  </span>
                  <textarea
                    rows={2}
                    value={visitOutcome}
                    onChange={(e) => setVisitOutcome(e.target.value)}
                    placeholder="Summary from site visit & next step"
                    className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={savingVisit}
                onClick={handleSaveVisitUpdates}
                className="bg-[#111111] text-white px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {savingVisit ? 'Saving visit...' : 'Save Visit Updates'}
              </button>
            </div>
          )}

          {/* Workflow Controls */}
          <div className="space-y-4 border border-[#EAEAEA] p-4">
            <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-[#555555]">
              Workflow &amp; Quotation
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] text-[#555555] mb-1">
                  Status
                </span>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as CustomerRequestStatus)
                  }
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                >
                  {REQUEST_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-[#555555] mb-1">
                  Priority
                </span>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as RequestPriority)
                  }
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              {currentStaff.role === 'ADMIN' && (
                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Assign to Staff Member
                  </span>
                  <select
                    value={assignedUid}
                    onChange={(e) => setAssignedUid(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  >
                    <option value="">Unassigned</option>
                    {staffMembers
                      .filter((m) => m.active)
                      .map((m) => (
                        <option key={m.uid} value={m.uid}>
                          {m.displayName} ({m.role})
                        </option>
                      ))}
                  </select>
                </label>
              )}

              <label className="block">
                <span className="block text-[11px] text-[#555555] mb-1">
                  Follow-up Date
                </span>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
                />
              </label>

              <label className="block">
                <span className="block text-[11px] text-[#555555] mb-1">
                  Quoted Amount (INR)
                </span>
                <input
                  type="number"
                  min="0"
                  value={quotedStr}
                  onChange={(e) => setQuotedStr(e.target.value)}
                  placeholder="e.g., 28500"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
                />
              </label>

              <label className="block">
                <span className="block text-[11px] text-[#555555] mb-1">
                  Courier / Swatch Tracking Ref
                </span>
                <input
                  type="text"
                  value={courierRef}
                  onChange={(e) => setCourierRef(e.target.value)}
                  placeholder="Optional tracking ID"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-[11px] text-[#555555] mb-1">
                Quotation Note
              </span>
              <input
                type="text"
                value={quoteNote}
                onChange={(e) => setQuoteNote(e.target.value)}
                placeholder="Includes blackout stitching, channel installation..."
                className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveChanges}
                className="bg-[#000000] text-white px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Workflow Updates'}
              </button>

              {currentStaff.role === 'ADMIN' && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteRequest(request);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#8A2C2C] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>

          {/* Contact Attempt Logger */}
          <div className="border border-[#EAEAEA] p-4 space-y-2.5">
            <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-[#555555]">
              Log Customer Contact Attempt
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={contactChannel}
                onChange={(e) =>
                  setContactChannel(
                    e.target.value as 'Phone' | 'WhatsApp' | 'Email'
                  )
                }
                className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-2 text-xs text-[#111111]"
              >
                <option value="Phone">Phone</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Email">Email</option>
              </select>
              <input
                type="text"
                value={contactOutcome}
                onChange={(e) => setContactOutcome(e.target.value)}
                placeholder="e.g., Spoke with client, requested sheer swatches"
                className="flex-1 bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
              />
              <button
                type="button"
                disabled={saving || !contactOutcome.trim()}
                onClick={handleLogContact}
                className="bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-40"
              >
                Log
              </button>
            </div>
          </div>

          {/* Staff-Only Internal Notes & Timeline */}
          <div className="border border-[#EAEAEA] p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-[#555555]">
              Internal Staff Notes &amp; Timeline (Private to Staff)
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={internalNote}
                onChange={(e) => setInternalNote(e.target.value)}
                placeholder="Add private studio note..."
                className="flex-1 bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
              />
              <button
                type="button"
                disabled={saving || !internalNote.trim()}
                onClick={handleAddInternalNote}
                className="inline-flex items-center gap-1 bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3 h-3" />
                <span>Post</span>
              </button>
            </div>

            {entries.length === 0 ? (
              <p className="text-xs text-[#888888] pt-2">
                No activity logged yet.
              </p>
            ) : (
              <div className="space-y-2 pt-2 max-h-60 overflow-y-auto">
                {entries.map((ent) => (
                  <div
                    key={ent.id}
                    className="p-2.5 bg-[#FAFAFA] border border-[#EAEAEA] text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[#888888] mb-0.5">
                      <span>
                        {ent.authorName} · {ent.entryType.toUpperCase()}
                      </span>
                      <span>
                        {new Date(ent.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[#111111]">{ent.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {request.quotedAmount !== undefined && (
            <p className="text-xs font-mono text-[#555555]">
              Current quote: {formatINR(request.quotedAmount)}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
