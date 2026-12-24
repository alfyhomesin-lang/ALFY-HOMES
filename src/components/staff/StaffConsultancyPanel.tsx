import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Lock, Send, Trash2, Unlock, X } from 'lucide-react';
import {
  addConsultancyInternalNote,
  deleteConsultancyBooking,
  makeSlotId,
  saveConsultancyConfig,
  subscribeConsultancyInternal,
  toggleBlockedSlot,
  updateConsultancyBooking,
  updateFabricOrder,
} from '../../lib/firestoreService';
import { isOrderWaitingForMeasurement } from '../../lib/selectionRules';
import type {
  BookedSlotDoc,
  ConsultancyAvailabilityConfig,
  ConsultancyBooking,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancyStatus,
  FabricOrder,
  RequestInternalEntry,
  StaffMember,
} from '../../types';

const CONSULTANCY_STATUSES: ConsultancyStatus[] = [
  'New',
  'Confirmed',
  'Staff Assigned',
  'Visit Scheduled',
  'Visit Completed',
  'Reschedule Requested',
  'Cancelled',
];

const WEEKDAY_NAMES = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
];

interface StaffConsultancyPanelProps {
  bookings: ConsultancyBooking[];
  orders?: FabricOrder[];
  currentStaff: StaffMember;
  staffMembers: StaffMember[];
  onFlash: (msg: string) => void;
}

export function StaffConsultancyPanel({
  bookings,
  orders = [],
  currentStaff,
  staffMembers,
  onFlash,
}: StaffConsultancyPanelProps) {
  const [filterType, setFilterType] = useState<'all' | ConsultancyServiceType>(
    'all'
  );
  const [filterStatus, setFilterStatus] = useState<'all' | ConsultancyStatus>(
    'all'
  );
  const [selected, setSelected] = useState<ConsultancyBooking | null>(null);

  // Drawer editable local state
  const [status, setStatus] = useState<ConsultancyStatus>('New');
  const [assignedUid, setAssignedUid] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState('');
  const [roomsDraft, setRoomsDraft] = useState<ConsultancyRoomSpec[]>([]);
  const [swatchesTaken, setSwatchesTaken] = useState('');
  const [outcome, setOutcome] = useState('');
  const [internalEntries, setInternalEntries] = useState<RequestInternalEntry[]>(
    []
  );
  const [noteInput, setNoteInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!selected) {
      setInternalEntries([]);
      return;
    }
    setStatus(selected.status);
    setAssignedUid(selected.assignedStaffUid);
    setVisitDate(selected.preferredDate);
    setVisitSlot(selected.timeSlot);
    setRoomsDraft(selected.rooms.map((r) => ({ ...r })));
    setSwatchesTaken(selected.swatchesTakenSummary ?? '');
    setOutcome(selected.outcomeSummary ?? '');
    return subscribeConsultancyInternal(selected.id, setInternalEntries);
  }, [selected]);

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      if (filterType !== 'all' && b.serviceType !== filterType) return false;
      if (filterStatus !== 'all' && b.status !== filterStatus) return false;
      return true;
    });
  }, [bookings, filterType, filterStatus]);

  const handleSaveBooking = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const assignedMember = staffMembers.find((m) => m.uid === assignedUid);
      await updateConsultancyBooking(
        selected,
        {
          status,
          assignedStaffUid:
            currentStaff.role === 'ADMIN' ? assignedUid : selected.assignedStaffUid,
          assignedStaffName:
            currentStaff.role === 'ADMIN'
              ? assignedMember?.displayName || ''
              : selected.assignedStaffName,
          preferredDate: visitDate,
          timeSlot: visitSlot,
          rooms: roomsDraft,
          swatchesTakenSummary: swatchesTaken.trim(),
          outcomeSummary: outcome.trim(),
        },
        currentStaff,
        `Status=${status}${
          assignedMember ? `, Staff=${assignedMember.displayName}` : ''
        }${outcome.trim() ? ', recorded post-visit outcome' : ''}`
      );
      const linkedOrder = orders.find(
        (o) =>
          o.linkedBookingId === selected.id ||
          (selected.linkedRequestId && o.linkedRequestId === selected.linkedRequestId)
      );
      if (
        status === 'Visit Completed' &&
        linkedOrder &&
        isOrderWaitingForMeasurement(linkedOrder)
      ) {
        await updateFabricOrder(
          linkedOrder,
          { measurementsCompleted: true },
          currentStaff
        );
        onFlash(
          `Updated ${selected.bookingCode} & released measurement hold on ${linkedOrder.orderCode}.`
        );
      } else {
        onFlash(`Updated consultation ${selected.bookingCode}.`);
      }
      setSelected(null);
    } finally {
      setSaving(false);
    }
  };

  const handlePostInternalNote = async () => {
    if (!selected || !noteInput.trim()) return;
    setSaving(true);
    try {
      await addConsultancyInternalNote(
        selected.id,
        currentStaff,
        noteInput.trim()
      );
      setNoteInput('');
      onFlash('Internal visit note saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-normal text-[#111111]">
            Consultancy Visits ({filtered.length})
          </h2>
          <p className="text-xs text-[#555555]">
            Manage at-home swatch visits, home measurement visits, room-wise
            recorded measurements &amp; reschedule requests.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={filterType}
            onChange={(e) =>
              setFilterType(e.target.value as 'all' | ConsultancyServiceType)
            }
            className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
          >
            <option value="all">All Types</option>
            <option value="swatch">At-Home Swatch Consultation</option>
            <option value="measurement">Measurement Visit</option>
            <option value="combined">Combined Consultation</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as 'all' | ConsultancyStatus)
            }
            className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
          >
            <option value="all">All Statuses</option>
            {CONSULTANCY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 bg-white border border-[#EAEAEA] text-center text-xs text-[#555555]">
          No consultancy bookings match the current filter.
        </div>
      ) : (
        <div className="bg-white border border-[#EAEAEA] divide-y divide-[#EAEAEA]">
          {filtered.map((bk) => (
            <div
              key={bk.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAFA] transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#888888]">
                  <span className="text-[#111111] font-medium">
                    {bk.bookingCode}
                  </span>
                  <span>
                    ·{' '}
                    {bk.serviceType === 'swatch'
                      ? 'Swatches'
                      : bk.serviceType === 'measurement'
                        ? 'Measurement'
                        : 'Combined'}
                  </span>
                  <span>
                    · {bk.preferredDate} ({bk.timeSlot})
                  </span>
                  <span>· PIN {bk.pinCode}</span>
                </div>
                <p className="text-sm font-medium text-[#111111]">
                  {bk.customerName}{' '}
                  <span className="font-mono text-xs font-normal text-[#555555]">
                    · +91 {bk.phone}
                  </span>
                </p>
                <p className="text-xs text-[#555555] truncate">
                  Rooms: {bk.rooms.map((r) => r.roomName).join(', ')}
                  {bk.selectedFabrics.length > 0
                    ? ` · ${bk.selectedFabrics.length} swatch(es)`
                    : ''}
                  {bk.assignedStaffName
                    ? ` · Assigned: ${bk.assignedStaffName}`
                    : ''}
                </p>
                {bk.rescheduleRequest && bk.status === 'Reschedule Requested' && (
                  <p className="text-xs text-[#8A2C2C] font-medium">
                    Customer requested reschedule: {bk.rescheduleRequest.requestedDate} ·{' '}
                    {bk.rescheduleRequest.requestedSlot}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 text-[11px] font-mono border border-[#EAEAEA] bg-[#FAFAFA] text-[#111111]">
                  {bk.status}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(bk)}
                  className="bg-[#000000] text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail & Post-Visit Recording Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#EAEAEA]">
            <div className="px-6 py-5 border-b border-[#EAEAEA] flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
              <div>
                <p className="text-[11px] font-mono text-[#888888]">
                  {selected.bookingCode} ·{' '}
                  {selected.serviceType.toUpperCase()}
                </p>
                <h3 className="font-serif text-2xl text-[#111111]">
                  {selected.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 text-[#555555] hover:text-[#111111] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="p-4 bg-[#FAFAFA] border border-[#EAEAEA] text-xs space-y-1.5">
                <p>
                  <span className="text-[#888888]">Phone:</span>{' '}
                  <span className="font-mono">+91 {selected.phone}</span>
                </p>
                <p>
                  <span className="text-[#888888]">Address:</span>{' '}
                  {selected.address} · PIN {selected.pinCode}
                </p>
                {selected.measurementServiceType && (
                  <p>
                    <span className="text-[#888888]">Measurement Type:</span>{' '}
                    {selected.measurementServiceType}
                  </p>
                )}
                {selected.selectedFabrics.length > 0 && (
                  <div className="pt-2 border-t border-[#EAEAEA]">
                    <p className="text-[#888888] mb-1">
                      Swatches requested for visit ({selected.selectedFabrics.length}):
                    </p>
                    <ul className="space-y-0.5 text-[#111111]">
                      {selected.selectedFabrics.map((sw, i) => (
                        <li key={`${sw.fabricId}-${i}`}>
                          {sw.fabricName} — {sw.variantName} ({sw.room})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Status, Specialist, Date/Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Booking Status
                  </span>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as ConsultancyStatus)
                    }
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  >
                    {CONSULTANCY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>

                {currentStaff.role === 'ADMIN' && (
                  <label className="block">
                    <span className="block text-[11px] text-[#555555] mb-1">
                      Assign Specialist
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
                            {m.displayName}
                          </option>
                        ))}
                    </select>
                  </label>
                )}

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Scheduled Date
                  </span>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Scheduled Slot
                  </span>
                  <input
                    type="text"
                    value={visitSlot}
                    onChange={(e) => setVisitSlot(e.target.value)}
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                </label>
              </div>

              {/* Post-Visit Measurements per Room */}
              <div className="border border-[#EAEAEA] p-4 space-y-3">
                <h4 className="text-xs font-medium uppercase tracking-[0.08em] text-[#555555]">
                  Post-Visit Measurements &amp; Outcome (Only recorded after visit)
                </h4>
                {roomsDraft.map((rm, idx) => (
                  <div
                    key={rm.id}
                    className="p-3 bg-[#FAFAFA] border border-[#EAEAEA] space-y-2"
                  >
                    <p className="text-xs font-medium text-[#111111]">
                      {rm.roomName}
                      {rm.details ? ` — ${rm.details}` : ''}
                    </p>
                    <input
                      type="text"
                      value={rm.recordedMeasurements ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRoomsDraft((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, recordedMeasurements: val }
                              : item
                          )
                        );
                      }}
                      placeholder={`Actual measurements for ${rm.roomName} (e.g., W: 284 cm × H: 262 cm, 2 tracks)`}
                      className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    />
                  </div>
                ))}

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Swatches Taken / Approved During Visit
                  </span>
                  <input
                    type="text"
                    value={swatchesTaken}
                    onChange={(e) => setSwatchesTaken(e.target.value)}
                    placeholder="Optional summary of shortlisted fabrics"
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                </label>

                <label className="block">
                  <span className="block text-[11px] text-[#555555] mb-1">
                    Consultation Outcome Summary
                  </span>
                  <textarea
                    rows={2}
                    value={outcome}
                    onChange={(e) => setOutcome(e.target.value)}
                    placeholder="Summary visible to customer once recorded..."
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                </label>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveBooking}
                    className="bg-[#000000] text-white px-5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save Visit Updates'}
                  </button>

                  {currentStaff.role === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteConsultancyBooking(selected, currentStaff);
                        setSelected(null);
                        onFlash(`Deleted consultation ${selected.bookingCode}.`);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[#8A2C2C] hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Staff-Only Internal Notes */}
              <div className="border border-[#EAEAEA] p-4 space-y-3">
                <h4 className="text-xs font-medium uppercase tracking-[0.08em] text-[#555555]">
                  Internal Staff Notes (Hidden from Customer)
                </h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Internal logistics or follow-up note..."
                    className="flex-1 bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />
                  <button
                    type="button"
                    disabled={saving || !noteInput.trim()}
                    onClick={handlePostInternalNote}
                    className="inline-flex items-center gap-1 bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-40"
                  >
                    <Send className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {internalEntries.map((ent) => (
                    <div
                      key={ent.id}
                      className="p-2 bg-[#FAFAFA] border border-[#EAEAEA] text-xs"
                    >
                      <span className="font-mono text-[10.5px] text-[#888888] block">
                        {ent.authorName} ·{' '}
                        {new Date(ent.createdAt).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[#111111]">{ent.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface StaffCoveragePanelProps {
  config: ConsultancyAvailabilityConfig;
  bookedSlots: Record<string, BookedSlotDoc>;
  currentStaff: StaffMember;
  onFlash: (msg: string) => void;
}

export function StaffCoveragePanel({
  config,
  bookedSlots,
  currentStaff,
  onFlash,
}: StaffCoveragePanelProps) {
  const [areaLabel, setAreaLabel] = useState(config.serviceAreaLabel);
  const [pinStart, setPinStart] = useState(config.pinRangeStart);
  const [pinEnd, setPinEnd] = useState(config.pinRangeEnd);
  const [extraPinsText, setExtraPinsText] = useState(
    config.extraPinCodes.join(', ')
  );
  const [blockedPinsText, setBlockedPinsText] = useState(
    config.blockedPinCodes.join(', ')
  );
  const [activeDays, setActiveDays] = useState<number[]>(config.activeWeekdays);
  const [slotsText, setSlotsText] = useState(config.timeSlots.join('\n'));
  const [capacity, setCapacity] = useState(String(config.defaultSlotCapacity));
  const [blockedDatesText, setBlockedDatesText] = useState(
    config.blockedDates.join(', ')
  );
  const [inspectDate, setInspectDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAreaLabel(config.serviceAreaLabel);
    setPinStart(config.pinRangeStart);
    setPinEnd(config.pinRangeEnd);
    setExtraPinsText(config.extraPinCodes.join(', '));
    setBlockedPinsText(config.blockedPinCodes.join(', '));
    setActiveDays(config.activeWeekdays);
    setSlotsText(config.timeSlots.join('\n'));
    setCapacity(String(config.defaultSlotCapacity));
    setBlockedDatesText(config.blockedDates.join(', '));
  }, [config]);

  const toggleDay = (day: number) => {
    setActiveDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await saveConsultancyConfig(
        {
          serviceAreaLabel: areaLabel,
          pinRangeStart: pinStart,
          pinRangeEnd: pinEnd,
          extraPinCodes: extraPinsText
            .split(/[\s,]+/)
            .map((s) => s.trim())
            .filter(Boolean),
          blockedPinCodes: blockedPinsText
            .split(/[\s,]+/)
            .map((s) => s.trim())
            .filter(Boolean),
          activeWeekdays: activeDays,
          timeSlots: slotsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          defaultSlotCapacity: Math.max(1, parseInt(capacity, 10) || 2),
          blockedDates: blockedDatesText
            .split(/[\s,]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        },
        currentStaff
      );
      onFlash('Consultancy service areas & time slots updated live.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#111111]">
          Consultancy Availability &amp; Service Coverage
        </h2>
        <p className="text-xs text-[#555555]">
          Control eligible PIN codes, working weekdays, time slots, and slot
          locks visible to customers on the Consultancy page.
        </p>
      </div>

      <div className="bg-white border border-[#EAEAEA] p-5 space-y-4">
        <label className="block">
          <span className="block text-xs text-[#555555] mb-1">
            Service Area Description
          </span>
          <input
            type="text"
            value={areaLabel}
            onChange={(e) => setAreaLabel(e.target.value)}
            className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              PIN Range Start
            </span>
            <input
              type="text"
              maxLength={6}
              value={pinStart}
              onChange={(e) => setPinStart(e.target.value.replace(/\D/g, ''))}
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              PIN Range End
            </span>
            <input
              type="text"
              maxLength={6}
              value={pinEnd}
              onChange={(e) => setPinEnd(e.target.value.replace(/\D/g, ''))}
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Max Visits per Time Slot
            </span>
            <input
              type="number"
              min="1"
              max="20"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Additional Eligible PINs (comma separated)
            </span>
            <input
              type="text"
              value={extraPinsText}
              onChange={(e) => setExtraPinsText(e.target.value)}
              placeholder="e.g., 401107, 421301"
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>

          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Blocked / Paused PINs (comma separated)
            </span>
            <input
              type="text"
              value={blockedPinsText}
              onChange={(e) => setBlockedPinsText(e.target.value)}
              placeholder="e.g., 400099"
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>
        </div>

        <div>
          <span className="block text-xs text-[#555555] mb-2">
            Working Days for Visits
          </span>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_NAMES.map((day) => {
              const active = activeDays.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => toggleDay(day.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs border cursor-pointer ${
                    active
                      ? 'bg-[#000000] text-white border-[#000000]'
                      : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  <span>{day.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Time Slots (one per line)
            </span>
            <textarea
              rows={4}
              value={slotsText}
              onChange={(e) => setSlotsText(e.target.value)}
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
            />
          </label>

          <label className="block">
            <span className="block text-xs text-[#555555] mb-1">
              Blocked Holiday Dates (YYYY-MM-DD, comma separated)
            </span>
            <textarea
              rows={4}
              value={blockedDatesText}
              onChange={(e) => setBlockedDatesText(e.target.value)}
              placeholder="2026-11-08, 2026-12-25"
              className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSaveConfig}
          className="bg-[#000000] text-white px-5 py-2.5 text-xs font-medium cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Availability Settings'}
        </button>
      </div>

      {/* Per-Date Slot Occupancy & Block/Unblock Inspector */}
      <div className="bg-white border border-[#EAEAEA] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#555555]" />
            <h3 className="text-sm font-medium text-[#111111]">
              Slot Capacity &amp; Lock Controls by Date
            </h3>
          </div>
          <input
            type="date"
            value={inspectDate}
            onChange={(e) => setInspectDate(e.target.value)}
            className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-1.5 text-xs font-mono text-[#111111]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {config.timeSlots.map((slotLabel) => {
            const slotId = makeSlotId(inspectDate, slotLabel);
            const doc = bookedSlots[slotId];
            const bookedCount = doc?.bookedCount ?? 0;
            const slotCap = doc?.capacity || config.defaultSlotCapacity || 2;
            const isBlocked = Boolean(doc?.blockedByStaff);

            return (
              <div
                key={slotLabel}
                className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-medium text-[#111111]">
                    {slotLabel}
                  </p>
                  <p className="text-[11px] font-mono text-[#555555]">
                    {bookedCount} / {slotCap} booked{' '}
                    {isBlocked ? '· Blocked' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await toggleBlockedSlot(
                      inspectDate,
                      slotLabel,
                      !isBlocked,
                      config.defaultSlotCapacity,
                      currentStaff
                    );
                    onFlash(
                      `${isBlocked ? 'Unblocked' : 'Blocked'} ${inspectDate} · ${slotLabel}.`
                    );
                  }}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs border cursor-pointer ${
                    isBlocked
                      ? 'bg-[#000000] text-white border-[#000000]'
                      : 'bg-white text-[#111111] border-[#EAEAEA] hover:border-[#000000]'
                  }`}
                >
                  {isBlocked ? (
                    <>
                      <Unlock className="w-3 h-3" />
                      <span>Unblock</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3 h-3" />
                      <span>Block Slot</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
