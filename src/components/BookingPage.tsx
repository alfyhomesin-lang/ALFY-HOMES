import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Image as ImageIcon,
  MapPin,
  Plus,
  Ruler,
  Search,
  Sparkles,
  SwatchBook,
  Trash2,
} from 'lucide-react';
import { FABRICS, MATERIAL_LABELS, formatINR } from '../data/fabrics';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  checkPinCodeServiceability,
  makeSlotId,
} from '../lib/firestoreService';
import {
  MEDIA_ASSETS,
  PRESET_PROJECT_ROOMS,
  type BookedSlotDoc,
  type CartItem,
  type ConsultancyAvailabilityConfig,
  type ConsultancyRoomSpec,
  type ConsultancyServiceType,
  type ConsultancySwatchSelection,
  type ContactDetails,
  type CustomerSession,
  type Fabric,
  type MaterialType,
  type MeasurementServiceType,
  type PreferredContactMethod,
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
  cartItems: CartItem[];
  allFabrics?: Fabric[];
  wishlistIds?: string[];
  finderSavedIds?: string[];
  consultancyConfig?: ConsultancyAvailabilityConfig;
  bookedSlots?: Record<string, BookedSlotDoc>;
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

const MEASUREMENT_SERVICES: {
  id: MeasurementServiceType;
  subtitle: string;
}[] = [
  { id: 'Curtain Measurements', subtitle: 'Track/rod widths, drop heights & fullness' },
  { id: 'Sheer Measurements', subtitle: 'Daylight filtering & layered double-track check' },
  { id: 'Sofa Measurements', subtitle: 'Sectional, 3-seater, 2-seater & cushion yardage' },
  { id: 'Chair Measurements', subtitle: 'Dining, lounge, accent chair & headboard sizing' },
  { id: 'Other Furniture Measurements', subtitle: 'Bench, ottoman, pouffe & custom upholstery' },
  { id: 'Multiple Requirements', subtitle: 'Whole-home drapery & furniture site survey' },
];

const PICKER_CATEGORIES: { id: 'all' | MaterialType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'linen', label: 'Linen' },
  { id: 'velvet', label: 'Velvet' },
  { id: 'boucle', label: 'Bouclé' },
  { id: 'sheer', label: 'Sheers' },
  { id: 'chenille', label: 'Chenille' },
  { id: 'jacquard', label: 'Jacquard' },
  { id: 'cotton', label: 'Cotton' },
  { id: 'suede', label: 'Suede' },
  { id: 'leather', label: 'Leather' },
];

function getNextAvailableDate(config: ConsultancyAvailabilityConfig): string {
  const d = new Date();
  for (let offset = 1; offset <= 30; offset++) {
    const check = new Date(d);
    check.setDate(d.getDate() + offset);
    const iso = check.toISOString().slice(0, 10);
    const weekday = check.getDay();
    if (
      config.activeWeekdays.includes(weekday) &&
      !config.blockedDates.includes(iso)
    ) {
      return iso;
    }
  }
  const fallback = new Date(d);
  fallback.setDate(d.getDate() + 1);
  return fallback.toISOString().slice(0, 10);
}

export function BookingPage({
  session,
  firebaseUserEmail,
  savedContact,
  cartItems,
  allFabrics = FABRICS,
  wishlistIds = [],
  finderSavedIds = [],
  consultancyConfig = DEFAULT_CONSULTANCY_CONFIG,
  bookedSlots = {},
  onSubmitConsultancy,
  onContinueBrowsing,
  onGoToAccount,
}: BookingPageProps) {
  const sameMobileSaved =
    session &&
    savedContact &&
    normalizeIndianMobile(savedContact.phone) ===
      normalizeIndianMobile(session.mobile);

  // Selected swatches pre-seeded from cart if any
  const [selectedSwatches, setSelectedSwatches] = useState<
    ConsultancySwatchSelection[]
  >(() => {
    const seen = new Set<string>();
    const out: ConsultancySwatchSelection[] = [];
    for (const item of cartItems) {
      const key = `${item.fabricId}::${item.variantName}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const matched = allFabrics.find((f) => f.id === item.fabricId);
      out.push({
        fabricId: item.fabricId,
        fabricName: item.fabricName,
        fabricSku: matched?.sku,
        variantName: item.variantName,
        room:
          item.room && item.room !== 'Select Later' ? item.room : 'Living Room',
        photoUrl: item.photoUrl ?? matched?.photoUrl,
        variantHex: item.variantHex,
      });
    }
    return out;
  });

  // Rooms pre-seeded from cart or defaulting to Living Room
  const [rooms, setRooms] = useState<ConsultancyRoomSpec[]>(() => {
    const cartRoomNames = Array.from(
      new Set(
        cartItems
          .map((i) => i.room)
          .filter((r) => Boolean(r) && r !== 'Select Later')
      )
    );
    if (cartRoomNames.length > 0) {
      return cartRoomNames.map((name, idx) => {
        const matched = cartItems.filter((i) => i.room === name);
        return {
          id: `rm-seed-${idx}`,
          roomName: name,
          serviceNeeded: 'Consultancy',
          details: matched
            .map((m) =>
              m.mode === 'swatch'
                ? `${m.fabricName} (${m.variantName})`
                : `${m.fabricName} (~${m.metres} m)`
            )
            .join(', '),
          swatchFabricIds: matched.map((m) => m.fabricId),
        };
      });
    }
    return [
      {
        id: 'rm-initial',
        roomName: 'Living Room',
        serviceNeeded: 'Consultancy',
        details: '',
        swatchFabricIds: [],
      },
    ];
  });

  const [serviceType, setServiceType] =
    useState<ConsultancyServiceType>('swatch');

  // Fabric picker state
  const [fabricSourceTab, setFabricSourceTab] = useState<
    'catalogue' | 'wishlist' | 'finder' | 'cart'
  >('catalogue');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState<'all' | MaterialType>(
    'all'
  );
  const [customRoomInput, setCustomRoomInput] = useState('');

  // Measurement Service & Conditional Follow-ups
  const [measurementServiceType, setMeasurementServiceType] =
    useState<MeasurementServiceType>('Curtain Measurements');
  const [curtainMountStyle, setCurtainMountStyle] = useState('Concealed track / pelmet');
  const [curtainLiningNeed, setCurtainLiningNeed] = useState('Not decided yet');
  const [sheerLayering, setSheerLayering] = useState('Layered with main curtain');
  const [upholsteryCount, setUpholsteryCount] = useState('1 sofa / seating set');

  // Contact, Address, PIN Code, Date & Slot
  const [customerName, setCustomerName] = useState(
    session ? session.name : (savedContact?.name ?? '')
  );
  const [phone, setPhone] = useState(
    session ? session.mobile : (savedContact?.phone ?? '')
  );
  const [email, setEmail] = useState(
    firebaseUserEmail || session?.email || savedContact?.email || ''
  );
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
  const [preferredDate, setPreferredDate] = useState(() =>
    getNextAvailableDate(consultancyConfig)
  );
  const [timeSlot, setTimeSlot] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConsultancyReceipt | null>(null);

  const needsSwatch = serviceType === 'swatch' || serviceType === 'combined';
  const needsMeasurement =
    serviceType === 'measurement' || serviceType === 'combined';

  // Live PIN code serviceability validation
  const pinCheck = useMemo(
    () => checkPinCodeServiceability(pinCode, consultancyConfig),
    [pinCode, consultancyConfig]
  );

  // Date & weekday availability check
  const dateStatus = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!preferredDate) {
      return { valid: false, reason: 'Please select a visit date.' };
    }
    if (preferredDate < todayIso) {
      return { valid: false, reason: 'Please choose today or a future date.' };
    }
    if (consultancyConfig.blockedDates.includes(preferredDate)) {
      return {
        valid: false,
        reason: 'This date is unavailable due to a studio holiday or full booking schedule. Please select another day.',
      };
    }
    const [y, m, d] = preferredDate.split('-').map(Number);
    const dayObj = new Date(y, (m || 1) - 1, d || 1);
    const weekday = dayObj.getDay();
    if (!consultancyConfig.activeWeekdays.includes(weekday)) {
      return {
        valid: false,
        reason: 'Consultations are closed on this day of the week. Please pick another working day.',
      };
    }
    return { valid: true, reason: '' };
  }, [preferredDate, consultancyConfig]);

  // Real time slots availability computed from bookedSlots + consultancyConfig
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
        blocked,
        remaining,
        bookedCount,
        capacity: cap,
        statusLabel: !dateStatus.valid
          ? 'Unavailable'
          : blocked
            ? 'Blocked'
            : remaining === 0
              ? 'Booked'
              : remaining === 1
                ? '1 slot left'
                : 'Available',
      };
    });
  }, [bookedSlots, consultancyConfig, preferredDate, dateStatus.valid]);

  // Auto-clear selected slot if it becomes unavailable
  const effectiveTimeSlot = useMemo(() => {
    const match = slotOptions.find((s) => s.slotLabel === timeSlot && s.available);
    if (match) return match.slotLabel;
    const firstAvail = slotOptions.find((s) => s.available);
    return firstAvail?.slotLabel ?? '';
  }, [slotOptions, timeSlot]);

  // Filtered fabrics for Step 1 swatch picker
  const sourceFabrics = useMemo(() => {
    let base: Fabric[] = allFabrics.filter(
      (f) => f.available !== false && f.stockStatus !== 'unavailable'
    );
    if (fabricSourceTab === 'wishlist') {
      base = base.filter((f) => wishlistIds.includes(f.id));
    } else if (fabricSourceTab === 'finder') {
      base = base.filter((f) => finderSavedIds.includes(f.id));
    } else if (fabricSourceTab === 'cart') {
      const cartIds = new Set(cartItems.map((c) => c.fabricId));
      base = base.filter((f) => cartIds.has(f.id));
    }

    const q = pickerSearch.trim().toLowerCase();
    return base
      .filter((f) => {
        if (
          pickerCategory !== 'all' &&
          f.material !== pickerCategory &&
          f.fabricCategory !== pickerCategory
        ) {
          return false;
        }
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          f.sku.toLowerCase().includes(q) ||
          f.material.toLowerCase().includes(q) ||
          f.variants.some((v) => v.name.toLowerCase().includes(q))
        );
      })
      .slice(0, 18);
  }, [
    allFabrics,
    fabricSourceTab,
    wishlistIds,
    finderSavedIds,
    cartItems,
    pickerCategory,
    pickerSearch,
  ]);

  const toggleFabricForConsultancy = (fabric: Fabric, variantIdx = 0) => {
    const variant = fabric.variants[variantIdx] ?? fabric.variants[0];
    setSelectedSwatches((prev) => {
      const exists = prev.some(
        (s) => s.fabricId === fabric.id && s.variantName === variant.name
      );
      if (exists) {
        return prev.filter(
          (s) => !(s.fabricId === fabric.id && s.variantName === variant.name)
        );
      }
      return [
        ...prev,
        {
          fabricId: fabric.id,
          fabricName: fabric.name,
          fabricSku: fabric.sku,
          variantName: variant.name,
          room: rooms[0]?.roomName || 'Living Room',
          photoUrl: fabric.photoUrl,
          variantHex: variant.hex,
        },
      ];
    });
  };

  const changeSwatchShade = (
    fabricId: string,
    oldVariantName: string,
    nextVariantName: string,
    nextHex: string
  ) => {
    setSelectedSwatches((prev) =>
      prev.map((s) =>
        s.fabricId === fabricId && s.variantName === oldVariantName
          ? { ...s, variantName: nextVariantName, variantHex: nextHex }
          : s
      )
    );
  };

  const togglePresetRoom = (roomName: string) => {
    setRooms((prev) => {
      const exists = prev.some((r) => r.roomName === roomName);
      if (exists) {
        if (prev.length <= 1) return prev;
        return prev.filter((r) => r.roomName !== roomName);
      }
      return [
        ...prev,
        {
          id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          roomName,
          serviceNeeded: needsMeasurement ? measurementServiceType : 'Swatch Inspection',
          details: '',
          swatchFabricIds: [],
        },
      ];
    });
  };

  const addCustomRoom = () => {
    const clean = customRoomInput.trim();
    if (!clean) return;
    if (rooms.some((r) => r.roomName.toLowerCase() === clean.toLowerCase())) {
      setCustomRoomInput('');
      return;
    }
    setRooms((prev) => [
      ...prev,
      {
        id: `rm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        roomName: clean,
        serviceNeeded: needsMeasurement ? measurementServiceType : 'Swatch Inspection',
        details: '',
        swatchFabricIds: [],
      },
    ]);
    setCustomRoomInput('');
  };

  const removeRoom = (id: string) => {
    setRooms((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  const updateRoomField = (
    id: string,
    field: 'details' | 'serviceNeeded' | 'referenceNote' | 'referencePhotoName',
    value: string
  ) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const toggleFabricInRoom = (roomId: string, fabricId: string) => {
    setRooms((prev) =>
      prev.map((rm) => {
        if (rm.id !== roomId) return rm;
        const cur = rm.swatchFabricIds ?? [];
        const has = cur.includes(fabricId);
        return {
          ...rm,
          swatchFabricIds: has
            ? cur.filter((fid) => fid !== fabricId)
            : [...cur, fabricId],
        };
      })
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (needsSwatch && selectedSwatches.length === 0) {
      setError('Please select at least one fabric swatch for our team to bring.');
      return;
    }

    const cleanedRooms = rooms.filter((r) => r.roomName.trim().length > 0);
    if (cleanedRooms.length === 0) {
      setError('Please select or add at least one room.');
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
      setError('Please provide an email address when Email is your preferred contact method.');
      return;
    }
    if (address.trim().length < 10) {
      setError('Please enter your complete residential address.');
      return;
    }
    if (!pinCheck.validFormat) {
      setError('Please enter a valid 6-digit PIN code to verify home visit eligibility.');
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
      setError('No slots remain for the chosen date. Please select another date.');
      return;
    }

    const followUp: Record<string, string> = {};
    if (needsMeasurement) {
      if (
        measurementServiceType === 'Curtain Measurements' ||
        measurementServiceType === 'Multiple Requirements'
      ) {
        followUp['Track / Rod Preference'] = curtainMountStyle;
        followUp['Lining Requirement'] = curtainLiningNeed;
      }
      if (
        measurementServiceType === 'Sheer Measurements' ||
        measurementServiceType === 'Multiple Requirements'
      ) {
        followUp['Sheer Arrangement'] = sheerLayering;
      }
      if (
        measurementServiceType === 'Sofa Measurements' ||
        measurementServiceType === 'Chair Measurements' ||
        measurementServiceType === 'Other Furniture Measurements' ||
        measurementServiceType === 'Multiple Requirements'
      ) {
        followUp['Furniture Scope'] = upholsteryCount;
      }
    }

    // Sync room names onto swatch items using per-room assignment if ticked
    const enrichedSwatches = selectedSwatches.map((sw) => {
      const assignedRooms = cleanedRooms
        .filter((rm) => (rm.swatchFabricIds ?? []).includes(sw.fabricId))
        .map((rm) => rm.roomName);
      return {
        ...sw,
        room:
          assignedRooms.length > 0
            ? assignedRooms.join(', ')
            : cleanedRooms[0].roomName,
      };
    });

    setSubmitting(true);
    try {
      const res = await onSubmitConsultancy({
        serviceType,
        customerName: customerName.trim(),
        phone: normalizeIndianMobile(phone),
        email: email.trim() || undefined,
        preferredContactMethod,
        address: address.trim(),
        pinCode: pinCheck.normalized,
        preferredDate,
        timeSlot: effectiveTimeSlot,
        rooms: cleanedRooms,
        selectedFabrics: needsSwatch ? enrichedSwatches : [],
        measurementServiceType: needsMeasurement
          ? measurementServiceType
          : undefined,
        measurementFollowUp:
          Object.keys(followUp).length > 0 ? followUp : undefined,
        notes: notes.trim() || undefined,
      });
      setReceipt(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to confirm your booking right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-12">
        <div className="bg-white border border-[#EAEAEA] p-7 sm:p-10">
          <div className="inline-flex flex-wrap items-center gap-3 text-xs font-mono text-[#111111] mb-3">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Confirmed · Free Service (₹0)</span>
            </span>
            <span>Booking: {receipt.bookingCode}</span>
            <span>Ref: {receipt.requestCode}</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] uppercase tracking-[-0.025em]">
            {receipt.serviceType === 'swatch'
              ? 'Your Free Home Swatch Visit is Confirmed.'
              : receipt.serviceType === 'measurement'
                ? 'Your Free Measurement Visit is Confirmed.'
                : 'Your Combined Free Consultation is Confirmed.'}
          </h1>
          <p className="mt-3 text-sm text-[#555555] leading-relaxed">
            Thank you, {receipt.customerName}. Our studio specialist has
            reserved your slot and will connect before arriving.
          </p>

          <dl className="mt-7 pt-6 border-t border-[#EAEAEA] space-y-3 text-sm">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#888888]">Scheduled date &amp; slot</dt>
              <dd className="font-mono text-[#111111]">
                {receipt.preferredDate} · {receipt.timeSlot}
              </dd>
            </div>
            {receipt.measurementServiceType && (
              <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                <dt className="text-[#888888]">Measurement requirement</dt>
                <dd className="text-[#111111] font-medium">
                  {receipt.measurementServiceType}
                </dd>
              </div>
            )}
            <div className="pt-2 border-t border-[#EAEAEA]">
              <dt className="text-[#888888] mb-2">
                Rooms ({receipt.rooms.length})
              </dt>
              <dd className="space-y-1.5">
                {receipt.rooms.map((r) => (
                  <p key={r.id} className="text-[#111111]">
                    <span className="font-medium">{r.roomName}</span>
                    {r.details ? ` — ${r.details}` : ''}
                  </p>
                ))}
              </dd>
            </div>
            {receipt.selectedFabrics.length > 0 && (
              <div className="pt-2 border-t border-[#EAEAEA]">
                <dt className="text-[#888888] mb-2">
                  Selected Swatches ({receipt.selectedFabrics.length})
                </dt>
                <dd className="space-y-1">
                  {receipt.selectedFabrics.map((sw, idx) => (
                    <p
                      key={`${sw.fabricId}-${idx}`}
                      className="text-[#111111]"
                    >
                      {sw.fabricName} —{' '}
                      <span className="text-[#555555]">{sw.variantName}</span>{' '}
                      <span className="text-xs text-[#888888]">({sw.room})</span>
                    </p>
                  ))}
                </dd>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 pt-2 border-t border-[#EAEAEA]">
              <dt className="text-[#888888]">Address &amp; PIN</dt>
              <dd className="text-[#111111] sm:text-right max-w-sm">
                {receipt.address} · PIN {receipt.pinCode}
              </dd>
            </div>
          </dl>

          <div className="mt-8 flex flex-wrap gap-3">
            {onGoToAccount && (
              <button
                type="button"
                onClick={onGoToAccount}
                className="bg-[#171717] text-white px-5 py-3 text-sm font-medium cursor-pointer"
              >
                {firebaseUserEmail
                  ? 'Manage in My Consultations'
                  : 'Sign in with Google to track visit'}
              </button>
            )}
            <button
              type="button"
              onClick={onContinueBrowsing}
              className="border border-[#EAEAEA] text-[#111111] px-5 py-3 text-sm font-medium cursor-pointer"
            >
              Return to collection
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-16">
      {/* Editorial Consultancy Introduction */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-12 border-b border-[#D6D6D3]">
        <div className="lg:col-span-7 space-y-5">
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E]">
            Complimentary At-Home Consultancy · Mumbai Studio
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em] leading-[1.02]">
            Bring Store at Your Home.
          </h1>
          <p className="font-editorial-serif text-lg sm:text-xl text-[#111111] leading-relaxed max-w-2xl">
            Experience fabrics in your own space before making your decision.
          </p>
          <p className="text-sm text-[#525252] leading-relaxed max-w-2xl">
            Not sure which fabric to choose or need help with measurements? Our
            team brings physical swatches and measuring precision directly to your
            rooms, right from the comfort of your home.
          </p>

          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 border-t border-l border-[#D6D6D3] max-w-xl">
            <div className="p-4 bg-[#F6F5F2] border-r border-b border-[#D6D6D3]">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#A7957E] mb-1">
                Service A
              </p>
              <p className="text-xs font-display font-bold uppercase text-[#111111]">
                Free At-Home Swatch Consultation
              </p>
              <p className="text-[11px] text-[#525252] mt-1">
                Compare colours, weaves &amp; daylight against your walls &amp; furniture
              </p>
            </div>
            <div className="p-4 bg-[#F6F5F2] border-r border-b border-[#D6D6D3]">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#A7957E] mb-1">
                Service B
              </p>
              <p className="text-xs font-display font-bold uppercase text-[#111111]">
                Free Measurement Visit
              </p>
              <p className="text-[11px] text-[#525252] mt-1">
                Precision window, sheer track &amp; sofa yardage sizing by specialists
              </p>
            </div>
          </div>

          <p className="text-[11px] font-mono text-[#66635E]">
            Complimentary with zero obligation · Coverage: {consultancyConfig.serviceAreaLabel}
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] overflow-hidden border border-[#D6D6D3] bg-[#F6F5F2]">
            <img
              src={MEDIA_ASSETS.swatchConsultPhoto}
              alt="At-home fabric swatch consultation tray with curated linen, sheer, and velvet samples"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Dedicated Service Selection: A. Free Swatch Booking | B. Free Measurement Booking | C. Both Together */}
      <section className="mt-10">
        <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#66635E] mb-3.5">
          Choose Your Home Appointment Type
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 border-t border-l border-[#D6D6D3]">
          <button
            type="button"
            onClick={() => setServiceType('swatch')}
            className={`p-6 text-left border-r border-b border-[#D6D6D3] transition-colors cursor-pointer flex flex-col justify-between ${
              serviceType === 'swatch'
                ? 'bg-[#111111] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <SwatchBook className="w-4 h-4" />
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#A7957E]">
                  01 · Free Service
                </span>
              </div>
              <h2 className="font-display font-bold text-lg uppercase">
                Book Free Swatches at Home
              </h2>
              <p
                className={`mt-2 text-xs leading-relaxed ${
                  serviceType === 'swatch' ? 'text-white/80' : 'text-[#525252]'
                }`}
              >
                Experience the fabrics in your own space. Feel the textures and
                compare colours in your room lighting.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setServiceType('measurement')}
            className={`p-6 text-left border-r border-b border-[#D6D6D3] transition-colors cursor-pointer flex flex-col justify-between ${
              serviceType === 'measurement'
                ? 'bg-[#111111] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <Ruler className="w-4 h-4" />
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#A7957E]">
                  02 · Free Service
                </span>
              </div>
              <h2 className="font-display font-bold text-lg uppercase">
                Book Free Measurement Visit
              </h2>
              <p
                className={`mt-2 text-xs leading-relaxed ${
                  serviceType === 'measurement'
                    ? 'text-white/80'
                    : 'text-[#525252]'
                }`}
              >
                Precision window, sheer, sofa, chair &amp; upholstery yardage
                measurements with zero guesswork.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setServiceType('combined')}
            className={`p-6 text-left border-r border-b border-[#D6D6D3] transition-colors cursor-pointer flex flex-col justify-between ${
              serviceType === 'combined'
                ? 'bg-[#111111] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <Sparkles className="w-4 h-4" />
                <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#A7957E]">
                  03 · Combined Visit
                </span>
              </div>
              <h2 className="font-display font-bold text-lg uppercase">
                Swatches + Measurement Together
              </h2>
              <p
                className={`mt-2 text-xs leading-relaxed ${
                  serviceType === 'combined' ? 'text-white/80' : 'text-[#525252]'
                }`}
              >
                Bring selected fabric swatches to inspect while our specialist
                measures every window and furniture piece.
              </p>
            </div>
          </button>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-9 grid grid-cols-1 lg:grid-cols-12 gap-9 items-start"
      >
        <div className="lg:col-span-8 space-y-8">
          {/* ═══════════ SERVICE 1: AT-HOME SWATCHES STEP 1 ═══════════ */}
          {needsSwatch && (
            <section className="bg-white border border-[#EAEAEA] p-5 sm:p-7 space-y-5">
              <div className="pb-4 border-b border-[#EAEAEA]">
                <p className="text-[11px] font-mono tracking-[0.1em] uppercase text-[#888888]">
                  Book Free Fabric Swatches at Home · Step 1
                </p>
                <h2 className="font-serif text-2xl font-normal text-[#111111] mt-0.5">
                  Select Fabrics to Experience at Home
                </h2>
                <p className="text-xs text-[#555555] mt-1 leading-relaxed">
                  Experience the fabrics in your own space. Our team will bring
                  selected fabric swatches to your home so you can feel the
                  textures, compare colours against your light, and inspect them
                  beside your furniture.
                </p>
              </div>

              {/* Source tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap border border-[#EAEAEA] bg-[#FAFAFA] p-0.5">
                  {(
                    [
                      { id: 'catalogue', label: 'Catalogue' },
                      { id: 'wishlist', label: `Wishlist (${wishlistIds.length})` },
                      { id: 'finder', label: `Finder Saved (${finderSavedIds.length})` },
                      { id: 'cart', label: `Project Cart (${cartItems.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFabricSourceTab(t.id)}
                      className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                        fabricSourceTab === t.id
                          ? 'bg-[#171717] text-white'
                          : 'text-[#555555] hover:text-[#111111]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#888888] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Search fabric or shade..."
                    className="w-full bg-[#FAFAFA] border border-[#EAEAEA] pl-8 pr-2.5 py-1.5 text-xs text-[#111111]"
                  />
                </div>
              </div>

              {/* Material pills */}
              <div className="flex flex-wrap gap-1.5">
                {PICKER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPickerCategory(cat.id)}
                    className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                      pickerCategory === cat.id
                        ? 'bg-[#171717] text-white border-[#171717]'
                        : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA] hover:border-[#171717]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Fabric grid */}
              {sourceFabrics.length === 0 ? (
                <div className="p-6 text-center bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#555555]">
                  {fabricSourceTab === 'wishlist'
                    ? 'You have not bookmarked any fabrics in your Wishlist yet. Switch to Catalogue to browse all fabrics.'
                    : fabricSourceTab === 'finder'
                      ? 'No saved Fabric Finder selections yet. Switch to Catalogue to select swatches.'
                      : 'No matching fabrics found for that filter.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {sourceFabrics.map((fabric) => {
                    const primary = fabric.variants[0];
                    const isPicked = selectedSwatches.some(
                      (s) => s.fabricId === fabric.id
                    );
                    return (
                      <button
                        key={fabric.id}
                        type="button"
                        onClick={() => toggleFabricForConsultancy(fabric, 0)}
                        className={`p-2.5 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                          isPicked
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'bg-[#FAFAFA] text-[#111111] border-[#EAEAEA] hover:border-[#171717]'
                        }`}
                      >
                        <div className="w-10 h-10 shrink-0 overflow-hidden border border-black/15">
                          <FabricSwatch
                            hex={primary.hex}
                            accentHex={primary.accentHex}
                            weave={fabric.weave}
                            opacity={fabric.opacity}
                            view="flat"
                            photoUrl={fabric.photoUrl}
                            className="w-full h-full"
                            label={fabric.name}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium truncate">
                            {fabric.name}
                          </p>
                          <p
                            className={`text-[10.5px] truncate ${
                              isPicked ? 'text-white/75' : 'text-[#555555]'
                            }`}
                          >
                            {MATERIAL_LABELS[fabric.material]} ·{' '}
                            {formatINR(fabric.pricePerMetre)}/m
                          </p>
                        </div>
                        {isPicked && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Selected swatches list with shade switcher */}
              {selectedSwatches.length > 0 && (
                <div className="pt-3 border-t border-[#EAEAEA]">
                  <p className="text-xs font-medium text-[#555555] mb-2.5">
                    Selected Swatches to Bring ({selectedSwatches.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedSwatches.map((sw, idx) => {
                      const fabObj = allFabrics.find((f) => f.id === sw.fabricId);
                      return (
                        <div
                          key={`${sw.fabricId}-${sw.variantName}-${idx}`}
                          className="flex items-center justify-between gap-2.5 p-2.5 bg-[#FAFAFA] border border-[#EAEAEA]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="w-10 h-10 shrink-0 overflow-hidden border border-[#EAEAEA]">
                              <FabricSwatch
                                hex={sw.variantHex || '#888888'}
                                accentHex={sw.variantHex || '#555555'}
                                weave={fabObj?.weave || 'linen-slub'}
                                opacity={fabObj?.opacity || 'light-filtering'}
                                view="flat"
                                photoUrl={sw.photoUrl}
                                className="w-full h-full"
                                label={sw.fabricName}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-[#111111] truncate">
                                {sw.fabricName}
                              </p>
                              {fabObj && fabObj.variants.length > 1 ? (
                                <select
                                  aria-label={`Shade for ${sw.fabricName}`}
                                  value={sw.variantName}
                                  onChange={(e) => {
                                    const nextVar = fabObj.variants.find(
                                      (v) => v.name === e.target.value
                                    );
                                    if (nextVar) {
                                      changeSwatchShade(
                                        sw.fabricId,
                                        sw.variantName,
                                        nextVar.name,
                                        nextVar.hex
                                      );
                                    }
                                  }}
                                  className="mt-0.5 text-[11px] bg-white border border-[#EAEAEA] px-1.5 py-0.5 text-[#111111] max-w-full"
                                >
                                  {fabObj.variants.map((v) => (
                                    <option key={v.id} value={v.name}>
                                      {v.name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <p className="text-[11px] text-[#555555] truncate">
                                  {sw.variantName}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSwatches((prev) =>
                                prev.filter(
                                  (item) =>
                                    !(
                                      item.fabricId === sw.fabricId &&
                                      item.variantName === sw.variantName
                                    )
                                )
                              )
                            }
                            aria-label={`Remove ${sw.fabricName}`}
                            className="p-1.5 text-[#888888] hover:text-[#111111] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ═══════════ SERVICE 2: MEASUREMENT SERVICE TYPE & FOLLOW-UPS ═══════════ */}
          {needsMeasurement && (
            <section className="bg-white border border-[#EAEAEA] p-5 sm:p-7 space-y-5">
              <div className="pb-4 border-b border-[#EAEAEA]">
                <p className="text-[11px] font-mono tracking-[0.1em] uppercase text-[#888888]">
                  Book a Free Home Measurement Visit · Step 1
                </p>
                <h2 className="font-serif text-2xl font-normal text-[#111111] mt-0.5">
                  What Do You Need Measured?
                </h2>
                <p className="text-xs text-[#555555] mt-1">
                  Measurements are taken fresh on site by our specialist during
                  your scheduled visit.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MEASUREMENT_SERVICES.map((ms) => {
                  const active = measurementServiceType === ms.id;
                  return (
                    <button
                      key={ms.id}
                      type="button"
                      onClick={() => setMeasurementServiceType(ms.id)}
                      className={`p-3.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'bg-[#FAFAFA] text-[#111111] border-[#EAEAEA] hover:border-[#171717]'
                      }`}
                    >
                      <p className="text-xs font-medium">{ms.id}</p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-white/75' : 'text-[#555555]'
                        }`}
                      >
                        {ms.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Relevant adaptive follow-up questions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EAEAEA]">
                {(measurementServiceType === 'Curtain Measurements' ||
                  measurementServiceType === 'Multiple Requirements') && (
                  <>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1">
                        Curtain hardware / track style
                      </span>
                      <select
                        value={curtainMountStyle}
                        onChange={(e) => setCurtainMountStyle(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                      >
                        <option>Concealed track / pelmet</option>
                        <option>Ceiling-mounted ripple track</option>
                        <option>Decorative rod with rings</option>
                        <option>Motorised curtain track</option>
                        <option>Need specialist advice on site</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs text-[#555555] mb-1">
                        Lining preference
                      </span>
                      <select
                        value={curtainLiningNeed}
                        onChange={(e) => setCurtainLiningNeed(e.target.value)}
                        className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                      >
                        <option>Not decided yet</option>
                        <option>Blackout lining</option>
                        <option>Standard satin / dimout lining</option>
                        <option>Unlined natural drape</option>
                      </select>
                    </label>
                  </>
                )}

                {(measurementServiceType === 'Sheer Measurements' ||
                  measurementServiceType === 'Multiple Requirements') && (
                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1">
                      Sheer setup
                    </span>
                    <select
                      value={sheerLayering}
                      onChange={(e) => setSheerLayering(e.target.value)}
                      className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    >
                      <option>Layered with main curtain</option>
                      <option>Standalone sheer curtain</option>
                      <option>Daylight filtering terrace door</option>
                    </select>
                  </label>
                )}

                {(measurementServiceType === 'Sofa Measurements' ||
                  measurementServiceType === 'Chair Measurements' ||
                  measurementServiceType === 'Other Furniture Measurements' ||
                  measurementServiceType === 'Multiple Requirements') && (
                  <label className="block">
                    <span className="block text-xs text-[#555555] mb-1">
                      Furniture pieces to measure
                    </span>
                    <input
                      type="text"
                      value={upholsteryCount}
                      onChange={(e) => setUpholsteryCount(e.target.value)}
                      placeholder="e.g., 1 L-shape sofa + 6 dining chairs"
                      className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                    />
                  </label>
                )}
              </div>
            </section>
          )}

          {/* ═══════════ STEP 2: ROOM SELECTION & PER-ROOM ASSIGNMENT ═══════════ */}
          <section className="bg-white border border-[#EAEAEA] p-5 sm:p-7 space-y-5">
            <div className="pb-4 border-b border-[#EAEAEA]">
              <p className="text-[11px] font-mono tracking-[0.1em] uppercase text-[#888888]">
                Step 2 · Rooms &amp; Details
              </p>
              <h2 className="font-serif text-2xl font-normal text-[#111111] mt-0.5">
                Which Rooms Are We Helping With?
              </h2>
              <p className="text-xs text-[#555555] mt-1">
                Select one or more rooms below or add a custom room name.
              </p>
            </div>

            {/* Room toggle grid */}
            <div>
              <div className="flex flex-wrap gap-2">
                {PRESET_PROJECT_ROOMS.map((preset) => {
                  const active = rooms.some((r) => r.roomName === preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => togglePresetRoom(preset)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'bg-[#FAFAFA] text-[#111111] border-[#EAEAEA] hover:border-[#171717]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{preset}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex gap-2 max-w-sm">
                <input
                  type="text"
                  value={customRoomInput}
                  onChange={(e) => setCustomRoomInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomRoom();
                    }
                  }}
                  placeholder="Add custom room (e.g., Study, Balcony)"
                  className="flex-1 bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                />
                <button
                  type="button"
                  onClick={addCustomRoom}
                  className="inline-flex items-center gap-1 bg-[#171717] text-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Room</span>
                </button>
              </div>
            </div>

            {/* Per-room details + per-room swatch assignment */}
            <div className="space-y-3 pt-2">
              {rooms.map((rm) => (
                <div
                  key={rm.id}
                  className="p-4 bg-[#FAFAFA] border border-[#EAEAEA] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-[#111111]">
                      {rm.roomName}
                    </h3>
                    {rooms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRoom(rm.id)}
                        className="text-xs text-[#888888] hover:text-[#111111] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={rm.details}
                    onChange={(e) =>
                      updateRoomField(rm.id, 'details', e.target.value)
                    }
                    placeholder={
                      needsMeasurement
                        ? 'Describe windows, curtains, sheers, or sofa size to measure (optional)'
                        : 'Wall colours, sunlight exposure, or interior mood in this room (optional)'
                    }
                    className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                  />

                  {needsSwatch && selectedSwatches.length > 0 && (
                    <div>
                      <p className="text-[11px] text-[#555555] mb-1.5">
                        Swatches to bring for {rm.roomName}:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedSwatches.map((sw) => {
                          const assigned = (rm.swatchFabricIds ?? []).includes(
                            sw.fabricId
                          );
                          return (
                            <button
                              key={`${rm.id}-${sw.fabricId}`}
                              type="button"
                              onClick={() =>
                                toggleFabricInRoom(rm.id, sw.fabricId)
                              }
                              className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                                assigned
                                  ? 'bg-[#171717] text-white border-[#171717]'
                                  : 'bg-white text-[#555555] border-[#EAEAEA] hover:border-[#171717]'
                              }`}
                            >
                              {assigned ? '✓ ' : '+ '}
                              {sw.fabricName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {needsMeasurement && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#555555]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-[#111111]">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>
                          {rm.referencePhotoName
                            ? `Reference photo: ${rm.referencePhotoName}`
                            : 'Attach room photo filename (optional)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              updateRoomField(
                                rm.id,
                                'referencePhotoName',
                                file.name
                              );
                            }
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* ═══════════ STEP 3: CONTACT, PIN CHECK, DATE & AVAILABLE SLOTS ═══════════ */}
          <section className="bg-white border border-[#EAEAEA] p-5 sm:p-7 space-y-5">
            <div className="pb-4 border-b border-[#EAEAEA]">
              <p className="text-[11px] font-mono tracking-[0.1em] uppercase text-[#888888]">
                Step 3 · Location &amp; Time Slot
              </p>
              <h2 className="font-serif text-2xl font-normal text-[#111111] mt-0.5">
                Where &amp; When Should Our Specialist Visit?
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Full name *
                </span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Priya Nair"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Phone number (10 digits) *
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98200 12345"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm font-mono text-[#111111]"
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
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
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
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Phone">Phone call</option>
                  <option value="Email">Email</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Full home address *
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat / Wing, Building name, Road, Locality"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
              </label>

              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  PIN / Postal code *
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="400001"
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm font-mono text-[#111111]"
                />
              </label>
            </div>

            {/* Serviceability feedback */}
            {pinCode.length > 0 && (
              <div
                className={`p-3.5 border text-xs flex items-start gap-2.5 ${
                  pinCheck.serviceable
                    ? 'bg-[#FAFAFA] border-[#111111]/30 text-[#111111]'
                    : 'bg-[#F9EDED] border-[#E6C5C5] text-[#8A2C2C]'
                }`}
              >
                <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{pinCheck.message}</p>
              </div>
            )}

            {/* Real Date & Live Time Slot availability */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#EAEAEA]">
              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Preferred date *
                </span>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm font-mono text-[#111111]"
                />
              </label>

              <div className="sm:col-span-2">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Available time slots
                </span>
                {!dateStatus.valid ? (
                  <p className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3.5 py-2.5">
                    {dateStatus.reason}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {slotOptions.map((slot) => {
                      const active = effectiveTimeSlot === slot.slotLabel;
                      return (
                        <button
                          key={slot.slotLabel}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setTimeSlot(slot.slotLabel)}
                          className={`px-3 py-2 text-left border text-xs transition-colors ${
                            !slot.available
                              ? 'bg-[#FAFAFA] text-[#888888] border-[#EAEAEA] opacity-55 cursor-not-allowed'
                              : active
                                ? 'bg-[#171717] text-white border-[#171717] cursor-pointer'
                                : 'bg-white text-[#111111] border-[#EAEAEA] hover:border-[#171717] cursor-pointer'
                          }`}
                        >
                          <span className="block font-medium">
                            {slot.slotLabel}
                          </span>
                          <span
                            className={`text-[10px] font-mono ${
                              active ? 'text-white/75' : 'text-[#888888]'
                            }`}
                          >
                            {slot.statusLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <label className="block">
              <span className="block text-xs text-[#555555] mb-1.5">
                Additional notes for the visit (optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Building gate instructions, timing preferences, or extra fabric styles you would like to compare."
                className="w-full bg-[#FAFAFA] border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="text-sm text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-4 py-3 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || (pinCode.length === 6 && !pinCheck.serviceable)}
              className="w-full sm:w-auto bg-[#171717] hover:bg-[#111111] disabled:opacity-50 text-white px-8 py-3.5 text-sm font-medium cursor-pointer min-h-[48px]"
            >
              {submitting
                ? 'Confirming Appointment...'
                : serviceType === 'swatch'
                  ? 'Confirm Free Home Swatch Visit'
                  : serviceType === 'measurement'
                    ? 'Confirm Free Measurement Visit'
                    : 'Confirm Combined Free Consultation'}
            </button>
          </section>
        </div>

        {/* Sticky Live Summary Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-[#FAFAFA] border border-[#EAEAEA] p-6 space-y-4">
            <p className="text-[11px] font-mono tracking-[0.12em] uppercase text-[#888888]">
              Step 4 · Review
            </p>
            <h2 className="font-serif text-2xl font-normal text-[#111111]">
              Booking Summary
            </h2>

            <dl className="space-y-3 text-xs border-t border-[#EAEAEA] pt-4">
              <div className="flex justify-between gap-2">
                <dt className="text-[#555555]">Service</dt>
                <dd className="font-medium text-[#111111] text-right">
                  {serviceType === 'swatch'
                    ? 'Free At-Home Swatches'
                    : serviceType === 'measurement'
                      ? 'Free Measurement Visit'
                      : 'Combined Swatches + Measurement'}
                </dd>
              </div>

              {needsSwatch && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#555555]">Selected fabrics</dt>
                  <dd className="font-mono text-[#111111]">
                    {selectedSwatches.length} selected
                  </dd>
                </div>
              )}

              {needsMeasurement && (
                <div className="flex justify-between gap-2">
                  <dt className="text-[#555555]">Measurement scope</dt>
                  <dd className="text-[#111111] text-right font-medium">
                    {measurementServiceType}
                  </dd>
                </div>
              )}

              <div className="flex justify-between gap-2">
                <dt className="text-[#555555]">Rooms</dt>
                <dd className="text-[#111111] text-right">
                  {rooms.map((r) => r.roomName).join(', ')}
                </dd>
              </div>

              <div className="flex justify-between gap-2">
                <dt className="text-[#555555]">Date</dt>
                <dd className="font-mono text-[#111111]">
                  {preferredDate || '—'}
                </dd>
              </div>

              <div className="flex justify-between gap-2">
                <dt className="text-[#555555]">Slot</dt>
                <dd className="font-mono text-[#111111] text-right">
                  {effectiveTimeSlot || 'Unavailable'}
                </dd>
              </div>

              <div className="flex justify-between gap-2 pt-3 border-t border-[#EAEAEA]">
                <dt className="text-[#111111] font-medium">Visit charge</dt>
                <dd className="font-mono font-medium text-[#111111]">FREE</dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-[#EAEAEA] text-[11px] text-[#555555] space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-[#111111] font-medium">
                <Calendar className="w-3.5 h-3.5" />
                <span>Need to reschedule later?</span>
              </p>
              <p>
                Signed-in customers can view upcoming visits, reschedule, or view
                post-visit measurements anytime inside Account &rarr; My
                Consultations.
              </p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
