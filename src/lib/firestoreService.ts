import {
  DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  sanitizeWideMultiplier,
} from './calculator';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { generateReference } from './storage';
import type {
  BookedSlotDoc,
  BookingStatus,
  ConsultancyAvailabilityConfig,
  ConsultancyBooking,
  ConsultancyRescheduleRequest,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancyStatus,
  ConsultancySwatchSelection,
  CurtainLiningChoice,
  CustomerRequest,
  CustomerRequestCategory,
  CustomerRequestStatus,
  Fabric,
  FabricOrder,
  FabricOverride,
  FabricPhoto,
  CoverObjectItem,
  HeroConfig,
  LiningConfig,
  MeasurementBooking,
  MeasurementServiceType,
  OrderLineItem,
  OrderRoomGroup,
  OrderStatus,
  PreferredContactMethod,
  RequestInternalEntry,
  RequestPriority,
  StaffAuditLog,
  StaffInvite,
  StaffMember,
  StaffRole,
  SwatchDeliveryMethod,
  SwatchPaymentStatus,
  SwatchRequest,
  SwatchRequestItem,
  SwatchStatus,
  TaxonomyConfig,
} from '../types';
import {
  DEFAULT_LINING_CONFIG,
  buildLiningBreakdown,
  canEditOrderLining,
  normalizeLiningChoice,
  sanitizeLiningConfig,
} from './lining';
import { canTransitionOrderStatus } from './selectionRules';
import { MEDIA_ASSETS } from '../types';

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function makeSlotId(date: string, timeSlot: string): string {
  const cleanDate = date.replace(/[^0-9-]/g, '').slice(0, 12);
  const cleanSlot = timeSlot.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${cleanDate}__${cleanSlot}`.slice(0, 120);
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

function clampStr(val: string | undefined, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  const trimmed = String(val).trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function sanitizeFinderSummary(
  summary?: Record<string, string | string[]>
): Record<string, string | string[]> | undefined {
  if (!summary) return undefined;
  const out: Record<string, string | string[]> = {};
  let count = 0;
  for (const [k, v] of Object.entries(summary)) {
    if (count >= 25) break;
    if (Array.isArray(v)) {
      const cleaned = v.map((s) => String(s).slice(0, 100)).slice(0, 15);
      if (cleaned.length > 0) {
        out[k.slice(0, 50)] = cleaned;
        count += 1;
      }
    } else if (typeof v === 'string' && v.trim()) {
      out[k.slice(0, 50)] = v.trim().slice(0, 180);
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

// ============================================================================
// Consultancy Availability Config & Serviceable PIN Code Engine
// ============================================================================

export const DEFAULT_CONSULTANCY_CONFIG: ConsultancyAvailabilityConfig = {
  serviceAreaLabel: 'Mumbai, Navi Mumbai & Thane (PIN 400001 – 400710)',
  pinRangeStart: '400001',
  pinRangeEnd: '400710',
  extraPinCodes: [],
  blockedPinCodes: [],
  activeWeekdays: [1, 2, 3, 4, 5, 6], // Monday to Saturday
  timeSlots: [
    '10:00 AM – 12:00 PM',
    '12:00 PM – 02:00 PM',
    '03:00 PM – 05:00 PM',
    '05:00 PM – 07:00 PM',
  ],
  defaultSlotCapacity: 2,
  blockedDates: [],
  updatedAt: '',
};

export function checkPinCodeServiceability(
  rawPin: string,
  config: ConsultancyAvailabilityConfig = DEFAULT_CONSULTANCY_CONFIG
): { validFormat: boolean; serviceable: boolean; normalized: string; message: string } {
  const digits = rawPin.replace(/\D/g, '').slice(0, 6);
  if (digits.length !== 6) {
    return {
      validFormat: false,
      serviceable: false,
      normalized: digits,
      message: 'Please enter a 6-digit Indian PIN code.',
    };
  }

  if (config.blockedPinCodes.includes(digits)) {
    return {
      validFormat: true,
      serviceable: false,
      normalized: digits,
      message: `Home visits are currently paused for PIN ${digits}. Our team serves ${config.serviceAreaLabel}. You can message us on WhatsApp for assistance.`,
    };
  }

  if (config.extraPinCodes.includes(digits)) {
    return {
      validFormat: true,
      serviceable: true,
      normalized: digits,
      message: `PIN ${digits} is in our home visit service area.`,
    };
  }

  const num = parseInt(digits, 10);
  const start = parseInt(config.pinRangeStart, 10);
  const end = parseInt(config.pinRangeEnd, 10);
  const inRange = !Number.isNaN(num) && !Number.isNaN(start) && !Number.isNaN(end) && num >= start && num <= end;

  if (inRange) {
    return {
      validFormat: true,
      serviceable: true,
      normalized: digits,
      message: `PIN ${digits} is in our home visit service area.`,
    };
  }

  return {
    validFormat: true,
    serviceable: false,
    normalized: digits,
    message: `Home visits are currently available only in ${config.serviceAreaLabel}. PIN ${digits} is outside this service area.`,
  };
}

export function subscribeConsultancyConfig(
  onData: (config: ConsultancyAvailabilityConfig) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'consultancyConfig', 'default'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_CONSULTANCY_CONFIG);
        return;
      }
      const d = snap.data();
      onData({
        serviceAreaLabel: String(d.serviceAreaLabel || DEFAULT_CONSULTANCY_CONFIG.serviceAreaLabel),
        pinRangeStart: String(d.pinRangeStart || DEFAULT_CONSULTANCY_CONFIG.pinRangeStart),
        pinRangeEnd: String(d.pinRangeEnd || DEFAULT_CONSULTANCY_CONFIG.pinRangeEnd),
        extraPinCodes: Array.isArray(d.extraPinCodes) ? d.extraPinCodes.map(String) : [],
        blockedPinCodes: Array.isArray(d.blockedPinCodes) ? d.blockedPinCodes.map(String) : [],
        activeWeekdays: Array.isArray(d.activeWeekdays) ? d.activeWeekdays.map(Number) : DEFAULT_CONSULTANCY_CONFIG.activeWeekdays,
        timeSlots: Array.isArray(d.timeSlots) && d.timeSlots.length > 0 ? d.timeSlots.map(String) : DEFAULT_CONSULTANCY_CONFIG.timeSlots,
        defaultSlotCapacity: Number(d.defaultSlotCapacity) || 2,
        blockedDates: Array.isArray(d.blockedDates) ? d.blockedDates.map(String) : [],
        updatedAt: toIsoString(d.updatedAt),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'consultancyConfig/default');
    }
  );
}

export async function saveConsultancyConfig(
  config: Omit<ConsultancyAvailabilityConfig, 'updatedAt'>,
  actor: StaffMember
): Promise<void> {
  const payload = {
    serviceAreaLabel: config.serviceAreaLabel.trim().slice(0, 200),
    pinRangeStart: config.pinRangeStart.replace(/\D/g, '').slice(0, 6).padStart(6, '0'),
    pinRangeEnd: config.pinRangeEnd.replace(/\D/g, '').slice(0, 6).padStart(6, '0'),
    extraPinCodes: config.extraPinCodes.map((p) => p.replace(/\D/g, '').slice(0, 6)).filter((p) => p.length === 6).slice(0, 100),
    blockedPinCodes: config.blockedPinCodes.map((p) => p.replace(/\D/g, '').slice(0, 6)).filter((p) => p.length === 6).slice(0, 100),
    activeWeekdays: config.activeWeekdays.filter((w) => w >= 0 && w <= 6).slice(0, 7),
    timeSlots: config.timeSlots.map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 12),
    defaultSlotCapacity: Math.max(1, Math.min(20, Math.round(config.defaultSlotCapacity || 2))),
    blockedDates: config.blockedDates.map((d) => d.trim().slice(0, 20)).filter(Boolean).slice(0, 120),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'consultancyConfig', 'default'), payload);
    await appendAuditLog(
      actor,
      'UPDATE_CONSULTANCY_CONFIG',
      'consultancyConfig',
      'default',
      `Updated service coverage (${payload.pinRangeStart}-${payload.pinRangeEnd}) and slots`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'consultancyConfig/default');
  }
}

export function subscribeBookedSlots(
  onData: (slots: Record<string, BookedSlotDoc>) => void
): Unsubscribe {
  const q = query(collection(db, 'bookedSlots'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, BookedSlotDoc> = {};
      snap.forEach((d) => {
        const data = d.data();
        map[d.id] = {
          id: d.id,
          date: String(data.date || ''),
          timeSlot: String(data.timeSlot || ''),
          bookedCount: Number(data.bookedCount || 0),
          capacity: Number(data.capacity || 2),
          blockedByStaff: Boolean(data.blockedByStaff),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'bookedSlots');
    }
  );
}

export async function toggleBlockedSlot(
  date: string,
  timeSlot: string,
  blocked: boolean,
  defaultCapacity: number,
  actor: StaffMember
): Promise<void> {
  const slotId = makeSlotId(date, timeSlot);
  const slotRef = doc(db, 'bookedSlots', slotId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(slotRef);
      if (snap.exists()) {
        const data = snap.data();
        tx.set(slotRef, {
          date,
          timeSlot,
          bookedCount: Number(data.bookedCount || 0),
          capacity: Number(data.capacity || defaultCapacity),
          blockedByStaff: blocked,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(slotRef, {
          date,
          timeSlot,
          bookedCount: 0,
          capacity: Math.max(1, Math.min(20, defaultCapacity)),
          blockedByStaff: blocked,
          updatedAt: serverTimestamp(),
        });
      }
    });
    await appendAuditLog(
      actor,
      blocked ? 'BLOCK_SLOT' : 'UNBLOCK_SLOT',
      'bookedSlots',
      slotId,
      `${blocked ? 'Blocked' : 'Unblocked'} slot ${date} ${timeSlot}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookedSlots/${slotId}`);
  }
}

// ============================================================================
// Public Storefront Catalogue Extensions (customFabrics, overrides, taxonomy)
// ============================================================================

export function subscribePublicCatalogue(handlers: {
  onCustomFabrics: (fabrics: Fabric[]) => void;
  onOverrides: (overrides: Record<string, FabricOverride>) => void;
  onTaxonomy: (taxonomy: TaxonomyConfig | null) => void;
}): Unsubscribe {
  const unsubCustom = onSnapshot(
    query(collection(db, 'customFabrics'), limit(200)),
    (snap) => {
      const items: Fabric[] = [];
      snap.forEach((d) => {
        const data = d.data() as Fabric;
        items.push({ ...data, id: d.id });
      });
      handlers.onCustomFabrics(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'customFabrics');
    }
  );

  const unsubOverrides = onSnapshot(
    query(collection(db, 'fabricOverrides'), limit(300)),
    (snap) => {
      const map: Record<string, FabricOverride> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as FabricOverride;
      });
      handlers.onOverrides(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'fabricOverrides');
    }
  );

  const unsubTaxonomy = onSnapshot(
    doc(db, 'taxonomy', 'finder'),
    (snap) => {
      if (snap.exists()) {
        handlers.onTaxonomy(snap.data() as TaxonomyConfig);
      } else {
        handlers.onTaxonomy(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'taxonomy/finder');
    }
  );

  return () => {
    unsubCustom();
    unsubOverrides();
    unsubTaxonomy();
  };
}

export async function saveCustomFabricDoc(fabric: Fabric, actor: StaffMember): Promise<void> {
  const docId = fabric.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  try {
    await setDoc(doc(db, 'customFabrics', docId), stripUndefined({ ...fabric, id: docId }));
    await appendAuditLog(actor, 'CREATE_CUSTOM_FABRIC', 'customFabrics', docId, `Added fabric "${fabric.name}" (${fabric.sku})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customFabrics/${docId}`);
  }
}

export async function deleteCustomFabricDoc(fabricId: string, fabricName: string, actor: StaffMember): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customFabrics', fabricId));
    await appendAuditLog(actor, 'DELETE_CUSTOM_FABRIC', 'customFabrics', fabricId, `Deleted custom fabric "${fabricName}"`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customFabrics/${fabricId}`);
  }
}

export async function saveFabricOverrideDoc(
  fabricId: string,
  override: FabricOverride,
  actor: StaffMember
): Promise<void> {
  try {
    await setDoc(doc(db, 'fabricOverrides', fabricId), stripUndefined({ ...override }));
    await appendAuditLog(actor, 'UPDATE_CATALOGUE_FABRIC', 'fabricOverrides', fabricId, `Updated pricing/stock/rules for fabric ${fabricId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `fabricOverrides/${fabricId}`);
  }
}

export function subscribeFabricPhotos(
  fabricId: string,
  onPhotos: (photos: FabricPhoto[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const safeId = fabricId.trim();
  if (!safeId) {
    onPhotos([]);
    return () => {};
  }
  const q = query(
    collection(db, 'fabricOverrides', safeId, 'photos'),
    orderBy('sortOrder', 'asc'),
    limit(12)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FabricPhoto[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (typeof data.url === 'string' && data.url.trim()) {
          list.push({
            id: d.id,
            url: data.url,
            sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : list.length,
            isMain: Boolean(data.isMain),
            variantId: typeof data.variantId === 'string' && data.variantId ? data.variantId : undefined,
            isIllustrative: Boolean(data.isIllustrative),
            caption: typeof data.caption === 'string' && data.caption ? data.caption : undefined,
            createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
          });
        }
      });
      onPhotos(list);
    },
    (error) => {
      if (onError) onError(error);
      else console.warn('Could not load fabric photos:', error);
    }
  );
}

export async function saveFabricPhotoList(
  fabricId: string,
  photos: FabricPhoto[],
  removedPhotoIds: string[],
  actor: StaffMember
): Promise<string | undefined> {
  const safeFabricId = fabricId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  const trimmed = photos.slice(0, 8);
  // Ensure exactly one main photo when list is non-empty
  let mainIdx = trimmed.findIndex((p) => p.isMain);
  if (trimmed.length > 0 && mainIdx === -1) mainIdx = 0;

  try {
    const batch = writeBatch(db);
    for (const delId of removedPhotoIds) {
      if (delId && !delId.startsWith('legacy-')) {
        batch.delete(doc(db, 'fabricOverrides', safeFabricId, 'photos', delId));
      }
    }

    for (let i = 0; i < trimmed.length; i++) {
      const p = trimmed[i];
      const photoId = p.id && !p.id.startsWith('legacy-') && !p.id.startsWith('temp-')
        ? p.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120)
        : makeDocId('ph');
      const ref = doc(db, 'fabricOverrides', safeFabricId, 'photos', photoId);
      const isExisting = Boolean(p.createdAt);
      const payload = {
        url: p.url.slice(0, 349_000),
        sortOrder: i,
        isMain: i === mainIdx,
        variantId: p.variantId ? p.variantId.slice(0, 128) : '',
        isIllustrative: Boolean(p.isIllustrative),
        caption: p.caption ? p.caption.trim().slice(0, 160) : '',
        updatedAt: serverTimestamp(),
      };
      if (isExisting) {
        batch.update(ref, payload);
      } else {
        batch.set(ref, { ...payload, createdAt: serverTimestamp() });
      }
    }

    await batch.commit();
    await appendAuditLog(
      actor,
      'UPDATE_FABRIC_PHOTOS',
      'fabricOverrides',
      safeFabricId,
      `Saved ${trimmed.length} photo(s) (removed ${removedPhotoIds.length})`
    );
    return mainIdx >= 0 ? trimmed[mainIdx]?.url : undefined;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `fabricOverrides/${safeFabricId}/photos`);
    return undefined;
  }
}

export async function saveTaxonomyDoc(taxonomy: TaxonomyConfig, actor: StaffMember): Promise<void> {
  try {
    await setDoc(doc(db, 'taxonomy', 'finder'), taxonomy);
    await appendAuditLog(actor, 'UPDATE_TAXONOMY', 'taxonomy', 'finder', 'Updated Fabric Finder taxonomy rules');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'taxonomy/finder');
  }
}

export const DEFAULT_COVER_OBJECTS: CoverObjectItem[] = [
  {
    id: 'curtain',
    label: 'Curtain',
    craft: 'Hand-Pleated Drapery · Architectural Folds',
    title: 'Tailored Curtains & Sheers',
    subtitle: 'Full-length drapery shaped to fit your window',
    imageUrl: '/brand/curtain.png',
    fallbackSrc: MEDIA_ASSETS.cutoutCurtainPair,
  },
  {
    id: 'sofa',
    label: 'Sofa',
    craft: 'Hand-Tufted Upholstery · Double-Welted Seams',
    title: 'Signature Sofa Upholstery',
    subtitle: 'Custom-upholstered finishes tailored for daily living',
    imageUrl: '/brand/sofa.png',
    fallbackSrc: MEDIA_ASSETS.cutoutLuxurySofa,
  },
  {
    id: 'chair',
    label: 'Chair',
    craft: 'Sculpted Tailoring · Contrast Piping',
    title: 'Accent & Lounge Seating',
    subtitle: 'Contoured frames upholstered by hand in fine weaves',
    imageUrl: '/brand/chair.png',
    fallbackSrc: MEDIA_ASSETS.cutoutAccentChair,
  },
  {
    id: 'cushions',
    label: 'Cushions',
    craft: 'Mitred Corners · Loom-Woven Bolts',
    title: 'Cushions & Fabric Bolts',
    subtitle: 'Finished edges & layered textiles cut to the metre',
    imageUrl: '/brand/cushions.png',
    fallbackSrc: MEDIA_ASSETS.cutoutCushionsRolls,
  },
];

export const DEFAULT_HERO_CONFIG: HeroConfig = {
  eyebrow: 'ALFY HOMES',
  headline: 'THE ART OF LIVING WITH FABRIC.',
  subheadline:
    'Thoughtfully curated furnishing fabrics for spaces that feel like yours.',
  primaryCtaLabel: 'BROWSE FABRICS',
  secondaryCtaLabel: 'FIND FABRIC',
  featuredLabel: 'FEATURED TEXTILE',
  featuredFabricId: 'colaba-raw-linen',
  featuredCaption: 'Wide-width long-staple Belgian flax woven for architectural drapery.',
  heroImageUrl: MEDIA_ASSETS.cutoutLuxurySofa,
  heroSlideImages: [
    MEDIA_ASSETS.cutoutLuxurySofa,
    MEDIA_ASSETS.cutoutSofaEmeraldVelvet,
    MEDIA_ASSETS.cutoutSofaIvoryLinen,
    MEDIA_ASSETS.cutoutSofaCognacSuede,
    MEDIA_ASSETS.cutoutSofaIndigoChenille,
  ],
  editorialImages: {
    curtains: MEDIA_ASSETS.coverPhoto,
    sheers: MEDIA_ASSETS.sheerArchitecturalDrape,
    upholstery: MEDIA_ASSETS.editorialGalleryVelvet,
    'light-upholstery': MEDIA_ASSETS.spaceDining,
  },
  coverObjects: DEFAULT_COVER_OBJECTS,
  wideCurtainMultiplier: DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  liningConfig: DEFAULT_LINING_CONFIG,
};

function sanitizeHeroSlideImages(raw: unknown, fallbackFirst: string): string[] {
  const defaults = DEFAULT_HERO_CONFIG.heroSlideImages ?? [];
  const arr = Array.isArray(raw) ? raw : [];
  return defaults.map((def, idx) => {
    const candidate = typeof arr[idx] === 'string' ? arr[idx].trim() : '';
    if (candidate) return candidate;
    if (idx === 0 && fallbackFirst) return fallbackFirst;
    return def;
  });
}

function sanitizeEditorialImages(raw: unknown): NonNullable<HeroConfig['editorialImages']> {
  const defaults = DEFAULT_HERO_CONFIG.editorialImages ?? {};
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const read = (key: keyof NonNullable<HeroConfig['editorialImages']>) => {
    const val = typeof obj[key] === 'string' ? (obj[key] as string).trim() : '';
    return val || defaults[key] || '';
  };
  return {
    curtains: read('curtains'),
    sheers: read('sheers'),
    upholstery: read('upholstery'),
    'light-upholstery': read('light-upholstery'),
  };
}

function sanitizeCoverObjects(raw: unknown): CoverObjectItem[] {
  // Preserve explicit array (including empty array after deleting all items)
  if (!Array.isArray(raw)) {
    return DEFAULT_COVER_OBJECTS;
  }
  return raw
    .slice(0, 12)
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, idx) => {
      const id = String(entry.id || `cover-${idx + 1}`).trim().slice(0, 64) || `cover-${idx + 1}`;
      const label = String(entry.label || entry.title || `Cover ${idx + 1}`).trim().slice(0, 60);
      const craft = String(entry.craft || '').trim().slice(0, 100);
      const title = String(entry.title || label).trim().slice(0, 80);
      const subtitle = String(entry.subtitle || '').trim().slice(0, 160);
      const imageUrl = String(entry.imageUrl || '').trim();
      const fallbackSrc =
        typeof entry.fallbackSrc === 'string' && entry.fallbackSrc.trim()
          ? entry.fallbackSrc.trim()
          : undefined;
      const storagePath =
        typeof entry.storagePath === 'string' && entry.storagePath.trim().startsWith('storefront/')
          ? entry.storagePath.trim().slice(0, 220)
          : undefined;
      return {
        id,
        label,
        craft,
        title,
        subtitle,
        imageUrl,
        ...(fallbackSrc ? { fallbackSrc } : {}),
        ...(storagePath ? { storagePath } : {}),
      };
    })
    .filter((item) => Boolean(item.imageUrl));
}

export function subscribeHeroConfig(
  onData: (config: HeroConfig) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'taxonomy', 'hero_config'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_HERO_CONFIG);
        return;
      }
      const d = snap.data();
      const firstHeroUrl = String(d.heroImageUrl || DEFAULT_HERO_CONFIG.heroImageUrl);
      onData({
        eyebrow: String(d.eyebrow || DEFAULT_HERO_CONFIG.eyebrow),
        headline: String(d.headline || DEFAULT_HERO_CONFIG.headline),
        subheadline: String(d.subheadline || DEFAULT_HERO_CONFIG.subheadline),
        primaryCtaLabel: String(d.primaryCtaLabel || DEFAULT_HERO_CONFIG.primaryCtaLabel),
        secondaryCtaLabel: String(d.secondaryCtaLabel || DEFAULT_HERO_CONFIG.secondaryCtaLabel),
        featuredLabel: String(d.featuredLabel || DEFAULT_HERO_CONFIG.featuredLabel),
        featuredFabricId: String(d.featuredFabricId || DEFAULT_HERO_CONFIG.featuredFabricId),
        featuredCaption: String(d.featuredCaption || DEFAULT_HERO_CONFIG.featuredCaption),
        heroImageUrl: firstHeroUrl,
        heroSlideImages: sanitizeHeroSlideImages(d.heroSlideImages, firstHeroUrl),
        editorialImages: sanitizeEditorialImages(d.editorialImages),
        coverObjects: sanitizeCoverObjects(d.coverObjects),
        wideCurtainMultiplier: sanitizeWideMultiplier(d.wideCurtainMultiplier),
        liningConfig: sanitizeLiningConfig(d.liningConfig),
        updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'taxonomy/hero_config');
    }
  );
}

export async function saveHeroConfig(
  config: Omit<HeroConfig, 'updatedAt'>,
  actor: StaffMember
): Promise<void> {
  const sanitizedSlides = sanitizeHeroSlideImages(
    config.heroSlideImages,
    config.heroImageUrl.trim() || DEFAULT_HERO_CONFIG.heroImageUrl
  );
  const sanitizedEditorial = sanitizeEditorialImages(config.editorialImages);
  const sanitizedCover = sanitizeCoverObjects(config.coverObjects);
  const sanitizedLining = sanitizeLiningConfig(config.liningConfig);
  const payload = {
    eyebrow: config.eyebrow.trim().slice(0, 120) || DEFAULT_HERO_CONFIG.eyebrow,
    headline: config.headline.trim().slice(0, 140) || DEFAULT_HERO_CONFIG.headline,
    subheadline: config.subheadline.trim().slice(0, 320) || DEFAULT_HERO_CONFIG.subheadline,
    primaryCtaLabel: config.primaryCtaLabel.trim().slice(0, 60) || DEFAULT_HERO_CONFIG.primaryCtaLabel,
    secondaryCtaLabel: config.secondaryCtaLabel.trim().slice(0, 60) || DEFAULT_HERO_CONFIG.secondaryCtaLabel,
    featuredLabel: config.featuredLabel.trim().slice(0, 80) || DEFAULT_HERO_CONFIG.featuredLabel,
    featuredFabricId: config.featuredFabricId.trim().slice(0, 120) || DEFAULT_HERO_CONFIG.featuredFabricId,
    featuredCaption: config.featuredCaption.trim().slice(0, 220) || DEFAULT_HERO_CONFIG.featuredCaption,
    heroImageUrl: sanitizedSlides[0] || DEFAULT_HERO_CONFIG.heroImageUrl,
    heroSlideImages: sanitizedSlides,
    editorialImages: sanitizedEditorial,
    coverObjects: sanitizedCover,
    wideCurtainMultiplier: sanitizeWideMultiplier(config.wideCurtainMultiplier),
    liningConfig: sanitizedLining,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'taxonomy', 'hero_config'), payload);
    await appendAuditLog(
      actor,
      'UPDATE_HERO_CONFIG',
      'taxonomy',
      'hero_config',
      `Updated storefront hero & cover (${sanitizedCover.length} cover image${sanitizedCover.length === 1 ? '' : 's'})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'taxonomy/hero_config');
  }
}

export async function submitNewsletterSubscription(
  rawEmail: string
): Promise<{ requestCode: string }> {
  const cleanEmail = rawEmail.trim().toLowerCase().slice(0, 160);
  const res = await submitCustomerRequest({
    category: 'General enquiry',
    customerName: 'Newsletter Subscriber',
    phone: 'Newsletter',
    email: cleanEmail,
    preferredContactMethod: 'Email',
    intendedApplication: 'Editorial Journal & Releases',
    message: `Newsletter subscription from storefront footer (${cleanEmail}).`,
  });
  return { requestCode: res.requestCode };
}

// ============================================================================
// Customer Storefront Submissions (Public Create-Only)
// ============================================================================

export interface SubmitCustomerRequestInput {
  category: CustomerRequestCategory;
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress?: string;
  preferredContactMethod: PreferredContactMethod;
  fabricId?: string;
  fabricName?: string;
  fabricSku?: string;
  variantName?: string;
  fabricPhotoUrl?: string;
  preferredColour?: string;
  budget?: string;
  requiredQuantity?: string;
  intendedApplication?: string;
  message?: string;
  finderSummary?: Record<string, string | string[]>;
  linkedSwatchId?: string;
  linkedBookingId?: string;
  linkedOrderId?: string;
  clientSubmitId?: string;
}

export async function submitCustomerRequest(
  input: SubmitCustomerRequestInput
): Promise<{ id: string; requestCode: string }> {
  const id = makeDocId('req');
  const requestCode = generateReference('REQ');

  const payload = stripUndefined({
    requestCode,
    category: input.category,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: clampStr(input.deliveryAddress, 500),
    preferredContactMethod: input.preferredContactMethod,
    fabricId: clampStr(input.fabricId, 120),
    fabricName: clampStr(input.fabricName, 160),
    fabricSku: clampStr(input.fabricSku, 60),
    variantName: clampStr(input.variantName, 120),
    fabricPhotoUrl: clampStr(input.fabricPhotoUrl, 500),
    preferredColour: clampStr(input.preferredColour, 120),
    budget: clampStr(input.budget, 100),
    requiredQuantity: clampStr(input.requiredQuantity, 100),
    intendedApplication: clampStr(input.intendedApplication, 160),
    message: clampStr(input.message, 2500),
    finderSummary: sanitizeFinderSummary(input.finderSummary),
    linkedSwatchId: clampStr(input.linkedSwatchId, 100),
    linkedBookingId: clampStr(input.linkedBookingId, 100),
    linkedOrderId: clampStr(input.linkedOrderId, 100),
    clientSubmitId: clampStr(input.clientSubmitId, 100),
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'customerRequests', id), payload);
    return { id, requestCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customerRequests/${id}`);
  }
}

export interface SubmitSwatchOrderInput {
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  items: SwatchRequestItem[];
  totalConsideredMetres: number;
  notes?: string;
  paymentStatus?: 'Complimentary' | 'Pending';
  preferredContactMethod?: PreferredContactMethod;
  fabricPhotoUrl?: string;
  finderSummary?: Record<string, string | string[]>;
}

export async function submitSwatchOrder(input: SubmitSwatchOrderInput): Promise<{
  swatchId: string;
  reference: string;
  requestId: string;
  requestCode: string;
}> {
  const swatchId = makeDocId('sw');
  const reference = generateReference('SW');
  const requestId = makeDocId('req');
  const requestCode = generateReference('REQ');

  const safeItems = input.items.slice(0, 30).map((item) => ({
    fabricId: item.fabricId.slice(0, 120),
    fabricName: item.fabricName.slice(0, 160),
    variantName: item.variantName.slice(0, 120),
    consideredMetres: Number(item.consideredMetres) || 0,
    room: (item.room || 'General').slice(0, 120),
  }));

  const swatchPayload = stripUndefined({
    reference,
    linkedRequestId: requestId,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    address: input.address.trim().slice(0, 500),
    items: safeItems,
    totalConsideredMetres: Number(input.totalConsideredMetres) || 0,
    swatchCount: safeItems.length,
    notes: clampStr(input.notes, 1500),
    paymentStatus: input.paymentStatus ?? 'Complimentary',
    status: 'New',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const primaryItem = safeItems[0];
  const itemSummary = safeItems
    .map((it) => `${it.fabricName} (${it.variantName})${it.consideredMetres > 0 ? ` — ${it.consideredMetres}m` : ''}`)
    .join(', ');

  const reqPayload = stripUndefined({
    requestCode,
    category: 'Swatch request' as CustomerRequestCategory,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: input.address.trim().slice(0, 500),
    preferredContactMethod: input.preferredContactMethod ?? 'WhatsApp',
    fabricId: primaryItem ? primaryItem.fabricId : undefined,
    fabricName: safeItems.length > 1 ? `${primaryItem.fabricName} + ${safeItems.length - 1} more` : primaryItem?.fabricName,
    variantName: primaryItem?.variantName,
    fabricPhotoUrl: clampStr(input.fabricPhotoUrl, 500),
    preferredColour: primaryItem?.variantName,
    requiredQuantity: `${safeItems.length} swatch${safeItems.length > 1 ? 'es' : ''}${
      input.totalConsideredMetres > 0 ? ` (${input.totalConsideredMetres}m planned)` : ''
    }`,
    intendedApplication: safeItems.map((i) => i.room).filter(Boolean).slice(0, 4).join(', '),
    message: clampStr(
      `Swatch order ${reference}: ${itemSummary}${input.notes ? `\nNotes: ${input.notes}` : ''}`,
      2500
    ),
    finderSummary: sanitizeFinderSummary(input.finderSummary),
    linkedSwatchId: swatchId,
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'swatchRequests', swatchId), swatchPayload);
    await setDoc(doc(db, 'customerRequests', requestId), reqPayload);
    return { swatchId, reference, requestId, requestCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `swatchRequests/${swatchId}`);
  }
}

export interface SubmitConsultancyInput {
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
  slotCapacity?: number;
}

export async function submitConsultancyBooking(
  input: SubmitConsultancyInput
): Promise<{
  bookingId: string;
  bookingCode: string;
  requestId: string;
  requestCode: string;
}> {
  const bookingId = makeDocId('con');
  const bookingCode = generateReference('CON');
  const requestId = makeDocId('req');
  const requestCode = generateReference('REQ');

  const slotId = makeSlotId(input.preferredDate, input.timeSlot);
  const slotRef = doc(db, 'bookedSlots', slotId);
  const bookingRef = doc(db, 'consultancyBookings', bookingId);
  const requestRef = doc(db, 'customerRequests', requestId);
  const customerUid = auth.currentUser?.uid ?? '';
  const defaultCap = Math.max(1, Math.min(20, input.slotCapacity ?? 2));

  const safeRooms = input.rooms.slice(0, 20).map((r) =>
    stripUndefined({
      id: r.id.slice(0, 40),
      roomName: r.roomName.trim().slice(0, 120) || 'Living Room',
      serviceNeeded: r.serviceNeeded.trim().slice(0, 120) || 'Consultancy',
      details: r.details.trim().slice(0, 400),
      swatchFabricIds: r.swatchFabricIds?.slice(0, 25),
      referenceNote: clampStr(r.referenceNote, 300),
      referencePhotoName: clampStr(r.referencePhotoName, 140),
    })
  );

  const safePhoto = (url?: string): string | undefined => {
    if (!url) return undefined;
    const t = url.trim();
    if (!t || t.startsWith('data:') || t.length > 490) return undefined;
    return t;
  };

  const safeFabrics = input.selectedFabrics.slice(0, 10).map((f) =>
    stripUndefined({
      fabricId: f.fabricId.slice(0, 120),
      fabricName: f.fabricName.slice(0, 160),
      fabricSku: clampStr(f.fabricSku, 60),
      variantName: f.variantName.slice(0, 120),
      room: (f.room || 'Home visit').slice(0, 120),
      photoUrl: safePhoto(f.photoUrl),
      variantHex: clampStr(f.variantHex, 20),
    })
  );

  const category: CustomerRequestCategory =
    input.serviceType === 'swatch'
      ? 'At-Home Swatch Consultation'
      : input.serviceType === 'measurement'
        ? 'Measurement Visit'
        : 'Combined Consultation';

  const bookingPayload = stripUndefined({
    bookingCode,
    linkedRequestId: requestId,
    customerUid,
    serviceType: input.serviceType,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    address: input.address.trim().slice(0, 500),
    pinCode: input.pinCode.replace(/\D/g, '').slice(0, 6),
    preferredDate: input.preferredDate.slice(0, 30),
    timeSlot: input.timeSlot.slice(0, 60),
    slotId,
    rooms: safeRooms,
    selectedFabrics: safeFabrics,
    measurementServiceType: clampStr(input.measurementServiceType, 100),
    measurementFollowUp: input.measurementFollowUp
      ? Object.fromEntries(
          Object.entries(input.measurementFollowUp)
            .slice(0, 15)
            .map(([k, v]) => [k.slice(0, 50), String(v).slice(0, 200)])
        )
      : undefined,
    notes: clampStr(input.notes, 2000),
    assignedStaffUid: '',
    assignedStaffName: '',
    status: 'New',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const roomText = safeRooms
    .map((r) => `${r.roomName}: ${r.details || r.serviceNeeded}`)
    .join(' | ');
  const firstFabric = safeFabrics[0];

  const reqPayload = stripUndefined({
    requestCode,
    category,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: `${input.address.trim()} — PIN ${input.pinCode}`.slice(0, 500),
    preferredContactMethod: input.preferredContactMethod,
    fabricId: firstFabric ? String(firstFabric.fabricId) : undefined,
    fabricName:
      safeFabrics.length > 1
        ? `${firstFabric?.fabricName} + ${safeFabrics.length - 1} more`
        : (firstFabric?.fabricName as string | undefined),
    variantName: firstFabric?.variantName as string | undefined,
    fabricPhotoUrl: firstFabric?.photoUrl as string | undefined,
    requiredQuantity:
      safeFabrics.length > 0
        ? `${safeFabrics.length} swatch${safeFabrics.length > 1 ? 'es' : ''} for home visit`
        : input.measurementServiceType,
    intendedApplication: `${category} (${input.preferredDate}, ${input.timeSlot})`,
    message: clampStr(
      `Consultancy ${bookingCode} (${category}) on ${input.preferredDate} (${input.timeSlot}), PIN ${input.pinCode}. Rooms: ${roomText}.${
        input.notes ? ` Notes: ${input.notes}` : ''
      }`,
      2500
    ),
    linkedBookingId: bookingId,
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await runTransaction(db, async (tx) => {
      const slotSnap = await tx.get(slotRef);
      if (slotSnap.exists()) {
        const sData = slotSnap.data();
        if (sData.blockedByStaff) {
          throw new Error('This appointment slot has just been marked unavailable. Please select another slot.');
        }
        const currentCount = Number(sData.bookedCount || 0);
        const cap = Number(sData.capacity || defaultCap);
        if (currentCount >= cap) {
          throw new Error('This time slot just filled up. Please choose another available slot.');
        }
        tx.update(slotRef, {
          bookedCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(slotRef, {
          date: input.preferredDate.slice(0, 20),
          timeSlot: input.timeSlot.slice(0, 60),
          bookedCount: 1,
          capacity: defaultCap,
          blockedByStaff: false,
          updatedAt: serverTimestamp(),
        });
      }
      tx.set(bookingRef, bookingPayload);
      tx.set(requestRef, reqPayload);
    });
    return { bookingId, bookingCode, requestId, requestCode };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('filled up') || error.message.includes('unavailable'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `consultancyBookings/${bookingId}`);
  }
}

export interface SubmitFabricOrderInput {
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  pinCode: string;
  preferredContactMethod: PreferredContactMethod;
  items: OrderLineItem[];
  notes?: string;
}

export async function submitFabricOrder(input: SubmitFabricOrderInput): Promise<{
  orderId: string;
  orderCode: string;
  requestId: string;
  requestCode: string;
  roomsSummary: OrderRoomGroup[];
  subtotal: number;
}> {
  const orderId = makeDocId('ord');
  const orderCode = generateReference('ORD');
  const requestId = makeDocId('req');
  const requestCode = generateReference('REQ');
  const customerUid = auth.currentUser?.uid ?? '';

  const safeItems: OrderLineItem[] = input.items.slice(0, 60).map((it) => {
    const liningChoice =
      it.mode === 'curtains' ? normalizeLiningChoice(it.liningChoice) : undefined;
    const liningMetres =
      liningChoice && liningChoice !== 'none' && typeof it.liningMetres === 'number' && it.liningMetres > 0
        ? Math.round(it.liningMetres * 100) / 100
        : liningChoice && liningChoice !== 'none'
          ? null
          : undefined;
    return stripUndefined({
      fabricId: it.fabricId.slice(0, 120),
      fabricName: it.fabricName.slice(0, 160),
      fabricSku: clampStr(it.fabricSku, 60),
      variantId: it.variantId.slice(0, 120),
      variantName: it.variantName.slice(0, 120),
      mode: it.mode,
      category: it.category,
      metres: it.mode === 'swatch' ? 0 : Math.max(1, Number(it.metres) || 1),
      pricePerMetre: Math.max(0, Number(it.pricePerMetre) || 0),
      room: (it.room || 'Select Later').slice(0, 120),
      note: clampStr(it.note, 300),
      liningChoice,
      liningMetres,
      liningPricePerMetre:
        liningChoice && liningChoice !== 'none' && typeof it.liningPricePerMetre === 'number'
          ? Math.max(0, Math.round(it.liningPricePerMetre))
          : undefined,
      liningWidthCm:
        liningChoice && liningChoice !== 'none' && typeof it.liningWidthCm === 'number'
          ? Math.max(50, Math.round(it.liningWidthCm))
          : undefined,
      liningStitchingCharge:
        liningChoice && liningChoice !== 'none' && typeof it.liningStitchingCharge === 'number'
          ? Math.max(0, Math.round(it.liningStitchingCharge))
          : undefined,
    }) as unknown as OrderLineItem;
  });

  const groupMap = new Map<string, OrderRoomGroup>();
  let subtotal = 0;

  for (const item of safeItems) {
    const lineCost = item.mode === 'swatch' ? 0 : item.metres * item.pricePerMetre;
    subtotal += lineCost;
    const existingGroup = groupMap.get(item.room) ?? {
      roomName: item.room,
      roomSubtotal: 0,
      items: [],
    };
    existingGroup.roomSubtotal += lineCost;
    existingGroup.items.push(
      stripUndefined({
        fabricId: item.fabricId,
        fabricName: item.fabricName,
        fabricSku: item.fabricSku,
        variantName: item.variantName,
        mode: item.mode,
        category: item.category,
        metres: item.metres,
        pricePerMetre: item.pricePerMetre,
        note: item.note,
        liningChoice: item.liningChoice,
        liningMetres: item.liningMetres,
        liningPricePerMetre: item.liningPricePerMetre,
        liningWidthCm: item.liningWidthCm,
        liningStitchingCharge: item.liningStitchingCharge,
      }) as OrderRoomGroup['items'][number]
    );
    groupMap.set(item.room, existingGroup);
  }

  const roomsSummary = Array.from(groupMap.values()).slice(0, 25);

  const orderPayload = stripUndefined({
    orderCode,
    linkedRequestId: requestId,
    customerUid,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: input.deliveryAddress.trim().slice(0, 500),
    pinCode: input.pinCode.replace(/\D/g, '').slice(0, 6),
    preferredContactMethod: input.preferredContactMethod,
    roomsSummary: roomsSummary.map((g) => ({
      roomName: g.roomName,
      roomSubtotal: g.roomSubtotal,
      items: g.items.map((gi) => stripUndefined({ ...gi })),
    })),
    items: safeItems.map((it) => stripUndefined({ ...it })),
    subtotal,
    notes: clampStr(input.notes, 1500),
    status: 'Placed' as OrderStatus,
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const roomSummaryText = roomsSummary
    .map(
      (g) =>
        `${g.roomName}: ${g.items
          .map((i) => {
            const lbd = buildLiningBreakdown(i);
            const liningTag = lbd.hasLining
              ? `, Lining: ${lbd.choiceLabel} (Qty: ${lbd.quantityText}, Cost: ${lbd.costText}, stitched)`
              : i.liningChoice === 'none'
                ? ', Lining: No lining'
                : '';
            return `${i.fabricName} (${i.variantName}, ${i.mode === 'swatch' ? 'Swatch' : `${i.metres}m`}${liningTag})`;
          })
          .join(', ')}`
    )
    .join(' | ');

  const primary = safeItems[0];
  const reqPayload = stripUndefined({
    requestCode,
    category: 'Order placed' as CustomerRequestCategory,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: `${input.deliveryAddress.trim()} — PIN ${input.pinCode}`.slice(0, 500),
    preferredContactMethod: input.preferredContactMethod,
    fabricId: primary?.fabricId,
    fabricName: safeItems.length > 1 ? `${primary?.fabricName} + ${safeItems.length - 1} more` : primary?.fabricName,
    variantName: primary?.variantName,
    requiredQuantity: `${safeItems.length} item${safeItems.length > 1 ? 's' : ''} · ₹${subtotal.toLocaleString('en-IN')}`,
    intendedApplication: `Room-wise Order (${roomsSummary.map((r) => r.roomName).join(', ')})`,
    message: clampStr(`Order ${orderCode} across ${roomsSummary.length} room(s): ${roomSummaryText}.${input.notes ? ` Notes: ${input.notes}` : ''}`, 2500),
    linkedOrderId: orderId,
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'orders', orderId), orderPayload);
    await setDoc(doc(db, 'customerRequests', requestId), reqPayload);
    return { orderId, orderCode, requestId, requestCode, roomsSummary, subtotal };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export interface SubmitUnifiedSelectionInput {
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  pinCode: string;
  preferredContactMethod: PreferredContactMethod;
  orderItems: OrderLineItem[];
  swatchItems: SwatchRequestItem[];
  swatchDeliveryMethod?: SwatchDeliveryMethod;
  notes?: string;
  bookConsultancy: boolean;
  preferredDate?: string;
  timeSlot?: string;
  rooms?: ConsultancyRoomSpec[];
  visitFabrics?: ConsultancySwatchSelection[];
  measurementServiceType?: MeasurementServiceType;
  slotCapacity?: number;
}

export async function submitUnifiedSelectionRequest(
  input: SubmitUnifiedSelectionInput
): Promise<{
  requestId: string;
  requestCode: string;
  orderId?: string;
  orderCode?: string;
  swatchId?: string;
  swatchReference?: string;
  bookingId?: string;
  bookingCode?: string;
  roomsSummary: OrderRoomGroup[];
  orderSubtotal: number;
  measurementNeeded: boolean;
}> {
  const requestId = makeDocId('req');
  const requestCode = generateReference('REQ');
  const customerUid = auth.currentUser?.uid ?? '';

  const hasOrders = input.orderItems.length > 0;
  const hasSwatches = input.swatchItems.length > 0;
  const hasVisit = Boolean(input.bookConsultancy && input.preferredDate && input.timeSlot);

  const orderId = hasOrders ? makeDocId('ord') : undefined;
  const orderCode = hasOrders ? generateReference('ORD') : undefined;
  const swatchId = hasSwatches ? makeDocId('sw') : undefined;
  const swatchReference = hasSwatches ? generateReference('SW') : undefined;
  const bookingId = hasVisit ? makeDocId('con') : undefined;
  const bookingCode = hasVisit ? generateReference('CON') : undefined;

  const safeOrderItems: OrderLineItem[] = input.orderItems.slice(0, 60).map((it) => {
    const isCurtain =
      it.category === 'curtains' ||
      (!it.category && it.mode === 'curtains');
    const liningChoice = isCurtain
      ? normalizeLiningChoice(it.liningChoice)
      : undefined;
    const liningMetres =
      liningChoice && liningChoice !== 'none' && typeof it.liningMetres === 'number' && it.liningMetres > 0
        ? Math.round(it.liningMetres * 100) / 100
        : liningChoice && liningChoice !== 'none'
          ? null
          : undefined;
    return stripUndefined({
      fabricId: it.fabricId.slice(0, 120),
      fabricName: it.fabricName.slice(0, 160),
      fabricSku: clampStr(it.fabricSku, 60),
      variantId: it.variantId.slice(0, 120),
      variantName: it.variantName.slice(0, 120),
      mode: it.mode,
      category: it.category,
      measurementNeeded: Boolean(it.measurementNeeded),
      metres: Math.max(1, Number(it.metres) || 1),
      pricePerMetre: Math.max(0, Number(it.pricePerMetre) || 0),
      room: (it.room || 'Select Later').slice(0, 120),
      note: clampStr(it.note, 300),
      liningChoice,
      liningMetres,
      liningPricePerMetre:
        liningChoice && liningChoice !== 'none' && typeof it.liningPricePerMetre === 'number'
          ? Math.max(0, Math.round(it.liningPricePerMetre))
          : undefined,
      liningWidthCm:
        liningChoice && liningChoice !== 'none' && typeof it.liningWidthCm === 'number'
          ? Math.max(50, Math.round(it.liningWidthCm))
          : undefined,
      liningStitchingCharge:
        liningChoice && liningChoice !== 'none' && typeof it.liningStitchingCharge === 'number'
          ? Math.max(0, Math.round(it.liningStitchingCharge))
          : undefined,
    }) as unknown as OrderLineItem;
  });

  const anyOrderNeedsMeasurement = safeOrderItems.some((it) => Boolean(it.measurementNeeded));

  const groupMap = new Map<string, OrderRoomGroup>();
  let orderSubtotal = 0;
  for (const item of safeOrderItems) {
    const lineCost = item.metres * item.pricePerMetre;
    orderSubtotal += lineCost;
    const grp = groupMap.get(item.room) ?? {
      roomName: item.room,
      roomSubtotal: 0,
      items: [],
    };
    grp.roomSubtotal += lineCost;
    grp.items.push(
      stripUndefined({
        fabricId: item.fabricId,
        fabricName: item.fabricName,
        fabricSku: item.fabricSku,
        variantName: item.variantName,
        mode: item.mode,
        category: item.category,
        measurementNeeded: item.measurementNeeded,
        metres: item.metres,
        pricePerMetre: item.pricePerMetre,
        note: item.note,
        liningChoice: item.liningChoice,
        liningMetres: item.liningMetres,
        liningPricePerMetre: item.liningPricePerMetre,
        liningWidthCm: item.liningWidthCm,
        liningStitchingCharge: item.liningStitchingCharge,
      }) as OrderRoomGroup['items'][number]
    );
    groupMap.set(item.room, grp);
  }
  const roomsSummary = Array.from(groupMap.values()).slice(0, 25);

  const safeSwatchItems = input.swatchItems.slice(0, 5).map((item) => ({
    fabricId: item.fabricId.slice(0, 120),
    fabricName: item.fabricName.slice(0, 160),
    variantName: item.variantName.slice(0, 120),
    consideredMetres: Number(item.consideredMetres) || 0,
    room: (item.room || 'General').slice(0, 120),
  }));

  const resolvedSwatchDelivery: SwatchDeliveryMethod | undefined = hasSwatches
    ? hasVisit
      ? (input.swatchDeliveryMethod ?? 'bring-to-visit')
      : 'deliver'
    : undefined;

  const cleanPin = input.pinCode.replace(/\D/g, '').slice(0, 6);
  const fullAddress = `${input.deliveryAddress.trim()} — PIN ${cleanPin}`.slice(0, 500);

  const safePhoto = (url?: string): string | undefined => {
    if (!url) return undefined;
    const t = url.trim();
    if (!t || t.startsWith('data:') || t.length > 490) return undefined;
    return t;
  };

  const orderPayload = orderId && orderCode
    ? stripUndefined({
        orderCode,
        linkedRequestId: requestId,
        linkedBookingId: bookingId,
        customerUid,
        customerName: input.customerName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 25),
        email: clampStr(input.email, 160),
        deliveryAddress: input.deliveryAddress.trim().slice(0, 500),
        pinCode: cleanPin,
        preferredContactMethod: input.preferredContactMethod,
        roomsSummary: roomsSummary.map((g) => ({
          roomName: g.roomName,
          roomSubtotal: g.roomSubtotal,
          items: g.items.map((gi) => stripUndefined({ ...gi })),
        })),
        items: safeOrderItems.map((it) => stripUndefined({ ...it })),
        subtotal: orderSubtotal,
        measurementNeeded: anyOrderNeedsMeasurement,
        measurementsCompleted: false,
        notes: clampStr(input.notes, 1500),
        status: 'Placed' as OrderStatus,
        assignedStaffUid: '',
        assignedStaffName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    : undefined;

  const swatchPayload = swatchId && swatchReference
    ? stripUndefined({
        reference: swatchReference,
        linkedRequestId: requestId,
        linkedBookingId: bookingId,
        swatchDeliveryMethod: resolvedSwatchDelivery,
        customerName: input.customerName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 25),
        email: clampStr(input.email, 160),
        address: fullAddress,
        items: safeSwatchItems,
        totalConsideredMetres: safeOrderItems.reduce((s, it) => s + it.metres, 0),
        swatchCount: safeSwatchItems.length,
        notes: clampStr(
          `${resolvedSwatchDelivery === 'bring-to-visit' ? 'Bring swatches to consultancy visit.' : 'Deliver swatches separately.'}${input.notes ? ` ${input.notes}` : ''}`,
          1500
        ),
        paymentStatus: 'Pending' as const,
        status: 'New' as const,
        assignedStaffUid: '',
        assignedStaffName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    : undefined;

  const slotId = hasVisit ? makeSlotId(input.preferredDate!, input.timeSlot!) : undefined;
  const defaultCap = Math.max(1, Math.min(20, input.slotCapacity ?? 2));
  const safeRooms = (input.rooms ?? []).slice(0, 20).map((r) =>
    stripUndefined({
      id: r.id.slice(0, 40),
      roomName: r.roomName.trim().slice(0, 120) || 'Living Room',
      serviceNeeded: r.serviceNeeded.trim().slice(0, 120) || 'Consultancy',
      details: r.details.trim().slice(0, 400),
      swatchFabricIds: r.swatchFabricIds?.slice(0, 25),
    })
  );
  const safeVisitFabrics = (input.visitFabrics ?? []).slice(0, 10).map((f) =>
    stripUndefined({
      fabricId: f.fabricId.slice(0, 120),
      fabricName: f.fabricName.slice(0, 160),
      fabricSku: clampStr(f.fabricSku, 60),
      variantName: f.variantName.slice(0, 120),
      room: (f.room || 'Home visit').slice(0, 120),
      photoUrl: safePhoto(f.photoUrl),
      variantHex: clampStr(f.variantHex, 20),
    })
  );

  const visitPayload = bookingId && bookingCode && slotId
    ? stripUndefined({
        bookingCode,
        linkedRequestId: requestId,
        customerUid,
        serviceType: (hasSwatches ? 'combined' : 'measurement') as ConsultancyServiceType,
        customerName: input.customerName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 25),
        email: clampStr(input.email, 160),
        address: input.deliveryAddress.trim().slice(0, 500),
        pinCode: cleanPin,
        preferredDate: input.preferredDate!.slice(0, 30),
        timeSlot: input.timeSlot!.slice(0, 60),
        slotId,
        rooms: safeRooms.length > 0
          ? safeRooms
          : [{
              id: 'visit-general',
              roomName: 'Project review',
              serviceNeeded: 'Consultancy & swatches',
              details: 'Home visit requested with fabric selection',
            }],
        selectedFabrics: safeVisitFabrics,
        measurementServiceType: clampStr(input.measurementServiceType, 100),
        notes: clampStr(
          `${resolvedSwatchDelivery === 'bring-to-visit' ? `Bring ${safeSwatchItems.length} swatch(es) to visit.` : ''}${orderCode ? ` Linked order ${orderCode}.` : ''}${input.notes ? ` ${input.notes}` : ''}`.trim(),
          2000
        ),
        assignedStaffUid: '',
        assignedStaffName: '',
        status: 'New' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    : undefined;

  const category: CustomerRequestCategory = hasOrders
    ? 'Order placed'
    : hasVisit
      ? hasSwatches
        ? 'Combined Consultation'
        : 'Measurement Visit'
      : 'Swatch request';

  const summaryParts: string[] = [];
  if (orderCode) {
    const liningNotes = safeOrderItems
      .filter((it) => it.liningChoice && it.liningChoice !== 'none')
      .map((it) => {
        const bd = buildLiningBreakdown(it);
        return `${it.fabricName}: ${bd.choiceLabel} (Qty: ${bd.quantityText}, Cost: ${bd.costText}, stitched to curtain)`;
      });
    summaryParts.push(
      `Order ${orderCode}: ${safeOrderItems.length} item(s), Est. cloth ₹${orderSubtotal.toLocaleString('en-IN')}${anyOrderNeedsMeasurement ? ' (MEASUREMENT NEEDED)' : ''}${
        liningNotes.length > 0 ? ` | Lining: ${liningNotes.join('; ')}` : ''
      }`
    );
  }
  if (swatchReference) {
    summaryParts.push(
      `Swatches ${swatchReference}: ${safeSwatchItems.length} cutting(s) (${resolvedSwatchDelivery === 'bring-to-visit' ? 'bring to visit' : 'deliver separately'})`
    );
  }
  if (bookingCode) {
    summaryParts.push(`Consultancy ${bookingCode}: ${input.preferredDate} · ${input.timeSlot}`);
  }
  if (input.notes?.trim()) {
    summaryParts.push(`Notes: ${input.notes.trim()}`);
  }

  const primaryName = safeOrderItems[0]?.fabricName ?? safeSwatchItems[0]?.fabricName;
  const primaryId = safeOrderItems[0]?.fabricId ?? safeSwatchItems[0]?.fabricId;
  const totalCount = safeOrderItems.length + safeSwatchItems.length;

  const reqPayload = stripUndefined({
    requestCode,
    category,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: fullAddress,
    preferredContactMethod: input.preferredContactMethod,
    fabricId: primaryId,
    fabricName: clampStr(
      totalCount > 1 && primaryName ? `${primaryName} + ${totalCount - 1} more` : primaryName,
      160
    ),
    requiredQuantity: clampStr(
      [
        hasOrders ? `${safeOrderItems.length} order` : '',
        hasSwatches ? `${safeSwatchItems.length} swatch` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      100
    ),
    intendedApplication: clampStr(
      hasOrders && hasSwatches && hasVisit
        ? 'Order + Swatches + Visit'
        : hasOrders && hasSwatches
          ? 'Order + Swatches'
          : hasOrders && hasVisit
            ? 'Order + Visit'
            : hasSwatches && hasVisit
              ? 'Swatches + Visit'
              : category,
      160
    ),
    message: clampStr(summaryParts.join('\n'), 2500),
    finderSummary: sanitizeFinderSummary({
      ...(hasOrders ? { 'Order items': `${safeOrderItems.length} (${roomsSummary.map((r) => r.roomName).join(', ')})` } : {}),
      ...(hasSwatches ? { 'Swatches': `${safeSwatchItems.length} (${resolvedSwatchDelivery === 'bring-to-visit' ? 'bring to visit' : 'deliver'})` } : {}),
      ...(anyOrderNeedsMeasurement ? { 'Measurement hold': 'Waiting for measurements' } : {}),
      ...(hasVisit ? { 'Visit slot': `${input.preferredDate} · ${input.timeSlot}` } : {}),
    }),
    linkedOrderId: orderId,
    linkedSwatchId: swatchId,
    linkedBookingId: bookingId,
    measurementNeeded: anyOrderNeedsMeasurement,
    swatchDeliveryMethod: resolvedSwatchDelivery,
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    if (hasVisit && slotId && visitPayload) {
      const slotRef = doc(db, 'bookedSlots', slotId);
      await runTransaction(db, async (tx) => {
        const slotSnap = await tx.get(slotRef);
        if (slotSnap.exists()) {
          const sData = slotSnap.data();
          if (sData.blockedByStaff) {
            throw new Error('This appointment slot has just been marked unavailable. Please select another slot.');
          }
          const currentCount = Number(sData.bookedCount || 0);
          const cap = Number(sData.capacity || defaultCap);
          if (currentCount >= cap) {
            throw new Error('This time slot just filled up. Please choose another available slot.');
          }
          tx.update(slotRef, {
            bookedCount: currentCount + 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(slotRef, {
            date: input.preferredDate!.slice(0, 20),
            timeSlot: input.timeSlot!.slice(0, 60),
            bookedCount: 1,
            capacity: defaultCap,
            blockedByStaff: false,
            updatedAt: serverTimestamp(),
          });
        }
        tx.set(doc(db, 'consultancyBookings', bookingId!), visitPayload);
        if (orderId && orderPayload) {
          tx.set(doc(db, 'orders', orderId), orderPayload);
        }
        if (swatchId && swatchPayload) {
          tx.set(doc(db, 'swatchRequests', swatchId), swatchPayload);
        }
        tx.set(doc(db, 'customerRequests', requestId), reqPayload);
      });
    } else {
      const batch = writeBatch(db);
      if (orderId && orderPayload) {
        batch.set(doc(db, 'orders', orderId), orderPayload);
      }
      if (swatchId && swatchPayload) {
        batch.set(doc(db, 'swatchRequests', swatchId), swatchPayload);
      }
      batch.set(doc(db, 'customerRequests', requestId), reqPayload);
      await batch.commit();
    }

    return {
      requestId,
      requestCode,
      orderId,
      orderCode,
      swatchId,
      swatchReference,
      bookingId,
      bookingCode,
      roomsSummary,
      orderSubtotal,
      measurementNeeded: anyOrderNeedsMeasurement,
    };
  } catch (error) {
    if (error instanceof Error && (error.message.includes('filled up') || error.message.includes('unavailable'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `customerRequests/${requestId}`);
  }
}

export interface SubmitBookingInput {
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  preferredDate: string;
  timeSlot: string;
  rooms: { id: string; name: string; detail: string }[];
  chosenFabrics?: SwatchRequestItem[];
  createSwatchOrder?: boolean;
  notes?: string;
  preferredContactMethod?: PreferredContactMethod;
}

export async function submitBookingOrder(input: SubmitBookingInput): Promise<{
  bookingId: string;
  reference: string;
  swatchId?: string;
  swatchReference?: string;
  requestId: string;
  requestCode: string;
}> {
  const bookingId = makeDocId('bk');
  const reference = generateReference('MV');
  const requestId = makeDocId('req');
  const requestCode = generateReference('REQ');

  const safeRooms = input.rooms.slice(0, 20).map((r) => ({
    id: r.id.slice(0, 40),
    name: r.name.slice(0, 120),
    detail: (r.detail || 'Custom window/furniture scope').slice(0, 240),
  }));

  const safeFabrics = input.chosenFabrics?.slice(0, 30).map((item) => ({
    fabricId: item.fabricId.slice(0, 120),
    fabricName: item.fabricName.slice(0, 160),
    variantName: item.variantName.slice(0, 120),
    consideredMetres: Number(item.consideredMetres) || 0,
    room: (item.room || 'General').slice(0, 120),
  }));

  const createSwatch = Boolean(input.createSwatchOrder && safeFabrics && safeFabrics.length > 0);
  const swatchId = createSwatch ? makeDocId('sw') : undefined;
  const swatchReference = createSwatch ? generateReference('SW') : undefined;

  const bookingPayload = stripUndefined({
    reference,
    linkedRequestId: requestId,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    address: input.address.trim().slice(0, 500),
    preferredDate: input.preferredDate.slice(0, 30),
    timeSlot: input.timeSlot.slice(0, 60),
    rooms: safeRooms,
    chosenFabrics: safeFabrics && safeFabrics.length > 0 ? safeFabrics : undefined,
    notes: clampStr(input.notes, 1500),
    status: 'New',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const totalMetres = safeFabrics
    ? safeFabrics.reduce((sum, it) => sum + (Number(it.consideredMetres) || 0), 0)
    : 0;

  const swatchPayload = createSwatch && swatchId && swatchReference && safeFabrics
    ? stripUndefined({
        reference: swatchReference,
        linkedRequestId: requestId,
        customerName: input.customerName.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 25),
        email: clampStr(input.email, 160),
        address: input.address.trim().slice(0, 500),
        items: safeFabrics,
        totalConsideredMetres: totalMetres,
        swatchCount: safeFabrics.length,
        notes: clampStr(`Paired with measurement visit ${reference}.${input.notes ? ` ${input.notes}` : ''}`, 1500),
        paymentStatus: 'Complimentary',
        status: 'New',
        assignedStaffUid: '',
        assignedStaffName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    : null;

  const roomText = safeRooms.map((r) => `${r.name} (${r.detail})`).join('; ');
  const primaryFabric = safeFabrics?.[0];

  const reqPayload = stripUndefined({
    requestCode,
    category: 'Measurement Visit' as CustomerRequestCategory,
    customerName: input.customerName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 25),
    email: clampStr(input.email, 160),
    deliveryAddress: input.address.trim().slice(0, 500),
    preferredContactMethod: input.preferredContactMethod ?? 'Phone',
    fabricId: primaryFabric?.fabricId,
    fabricName:
      safeFabrics && safeFabrics.length > 1
        ? `${primaryFabric?.fabricName} + ${safeFabrics.length - 1} more`
        : primaryFabric?.fabricName,
    variantName: primaryFabric?.variantName,
    requiredQuantity:
      safeFabrics && safeFabrics.length > 0
        ? `${safeFabrics.length} swatch${safeFabrics.length > 1 ? 'es' : ''}${
            totalMetres > 0 ? ` (${totalMetres}m)` : ''
          }`
        : undefined,
    intendedApplication: `${
      createSwatch ? 'Measurement Visit + Swatch Consultancy' : 'Home Measurement Visit'
    } (${input.preferredDate}, ${input.timeSlot})`,
    message: clampStr(
      `Visit ${reference}${swatchReference ? ` & Swatch ${swatchReference}` : ''} scheduled for ${
        input.preferredDate
      } (${input.timeSlot}). Spaces: ${roomText}.${input.notes ? ` Notes: ${input.notes}` : ''}`,
      2500
    ),
    linkedBookingId: bookingId,
    linkedSwatchId: swatchId,
    status: 'New',
    priority: 'Normal',
    assignedStaffUid: '',
    assignedStaffName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'bookings', bookingId), bookingPayload);
    if (swatchPayload && swatchId) {
      await setDoc(doc(db, 'swatchRequests', swatchId), swatchPayload);
    }
    await setDoc(doc(db, 'customerRequests', requestId), reqPayload);
    return { bookingId, reference, swatchId, swatchReference, requestId, requestCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bookings/${bookingId}`);
  }
}

// ============================================================================
// Customer Authenticated Subscriptions & Actions (My Consultations & Orders)
// ============================================================================

function mapConsultancyDoc(id: string, d: Record<string, unknown>): ConsultancyBooking {
  return {
    id,
    bookingCode: String(d.bookingCode || id),
    linkedRequestId: String(d.linkedRequestId || ''),
    customerUid: String(d.customerUid || ''),
    serviceType: (d.serviceType as ConsultancyServiceType) || 'swatch',
    customerName: String(d.customerName || ''),
    phone: String(d.phone || ''),
    email: typeof d.email === 'string' ? d.email : undefined,
    address: String(d.address || ''),
    pinCode: String(d.pinCode || ''),
    preferredDate: String(d.preferredDate || ''),
    timeSlot: String(d.timeSlot || ''),
    slotId: String(d.slotId || ''),
    rooms: Array.isArray(d.rooms) ? (d.rooms as ConsultancyRoomSpec[]) : [],
    selectedFabrics: Array.isArray(d.selectedFabrics)
      ? (d.selectedFabrics as ConsultancySwatchSelection[])
      : [],
    measurementServiceType:
      typeof d.measurementServiceType === 'string'
        ? (d.measurementServiceType as MeasurementServiceType)
        : undefined,
    measurementFollowUp:
      d.measurementFollowUp && typeof d.measurementFollowUp === 'object'
        ? (d.measurementFollowUp as Record<string, string>)
        : undefined,
    notes: typeof d.notes === 'string' ? d.notes : undefined,
    rescheduleRequest:
      d.rescheduleRequest && typeof d.rescheduleRequest === 'object'
        ? (d.rescheduleRequest as ConsultancyRescheduleRequest)
        : undefined,
    cancelReason: typeof d.cancelReason === 'string' ? d.cancelReason : undefined,
    outcomeSummary: typeof d.outcomeSummary === 'string' ? d.outcomeSummary : undefined,
    swatchesTakenSummary: typeof d.swatchesTakenSummary === 'string' ? d.swatchesTakenSummary : undefined,
    assignedStaffUid: String(d.assignedStaffUid || ''),
    assignedStaffName: String(d.assignedStaffName || ''),
    status: (d.status as ConsultancyStatus) || 'New',
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

function mapOrderDoc(id: string, d: Record<string, unknown>): FabricOrder {
  return {
    id,
    orderCode: String(d.orderCode || id),
    linkedRequestId: String(d.linkedRequestId || ''),
    linkedBookingId: typeof d.linkedBookingId === 'string' ? d.linkedBookingId : undefined,
    customerUid: String(d.customerUid || ''),
    customerName: String(d.customerName || ''),
    phone: String(d.phone || ''),
    email: typeof d.email === 'string' ? d.email : undefined,
    deliveryAddress: String(d.deliveryAddress || ''),
    pinCode: String(d.pinCode || ''),
    preferredContactMethod: (d.preferredContactMethod as PreferredContactMethod) || 'WhatsApp',
    roomsSummary: Array.isArray(d.roomsSummary) ? (d.roomsSummary as OrderRoomGroup[]) : [],
    items: Array.isArray(d.items) ? (d.items as OrderLineItem[]) : [],
    subtotal: Number(d.subtotal || 0),
    measurementNeeded: Boolean(d.measurementNeeded),
    measurementsCompleted: Boolean(d.measurementsCompleted),
    notes: typeof d.notes === 'string' ? d.notes : undefined,
    status: (d.status as OrderStatus) || 'Placed',
    assignedStaffUid: String(d.assignedStaffUid || ''),
    assignedStaffName: String(d.assignedStaffName || ''),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

export function subscribeCustomerConsultancies(
  uid: string,
  onData: (items: ConsultancyBooking[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'consultancyBookings'),
    where('customerUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapConsultancyDoc(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'consultancyBookings');
    }
  );
}

export function subscribeCustomerOrders(
  uid: string,
  onData: (items: FabricOrder[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('customerUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function requestCustomerConsultancyReschedule(
  bookingId: string,
  requestedDate: string,
  requestedSlot: string,
  reason: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'consultancyBookings', bookingId), {
      status: 'Reschedule Requested',
      rescheduleRequest: {
        requestedDate: requestedDate.slice(0, 30),
        requestedSlot: requestedSlot.slice(0, 60),
        reason: reason.trim().slice(0, 300),
        requestedAt: new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultancyBookings/${bookingId}`);
  }
}

export async function requestCustomerConsultancyCancel(
  bookingId: string,
  reason: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'consultancyBookings', bookingId), {
      status: 'Cancelled',
      cancelReason: (reason.trim() || 'Cancelled by customer').slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultancyBookings/${bookingId}`);
  }
}

export function subscribeUserSavedData(
  uid: string,
  onData: (data: { savedFabricIds: string[]; savedRooms: string[] } | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'userSavedData', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        savedFabricIds: Array.isArray(d.savedFabricIds) ? d.savedFabricIds.map(String) : [],
        savedRooms: Array.isArray(d.savedRooms) ? d.savedRooms.map(String) : [],
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `userSavedData/${uid}`);
    }
  );
}

export async function saveUserSavedData(
  uid: string,
  savedFabricIds: string[],
  savedRooms: string[]
): Promise<void> {
  try {
    await setDoc(doc(db, 'userSavedData', uid), {
      savedFabricIds: savedFabricIds.slice(0, 100),
      savedRooms: savedRooms.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userSavedData/${uid}`);
  }
}

// ============================================================================
// Staff Authentication & RBAC Profile Resolution
// ============================================================================

export type StaffSessionResult =
  | { status: 'unauthenticated' }
  | { status: 'unverified_email' }
  | { status: 'unauthorized'; email: string }
  | { status: 'deactivated'; member: StaffMember }
  | { status: 'authorized'; member: StaffMember };

export async function resolveStaffSession(user: User | null): Promise<StaffSessionResult> {
  if (!user) {
    return { status: 'unauthenticated' };
  }
  const emailLower = (user.email ?? '').trim().toLowerCase();
  if (!user.emailVerified || !emailLower) {
    return { status: 'unverified_email' };
  }

  const memberRef = doc(db, 'staffMembers', user.uid);
  try {
    const existingSnap = await getDoc(memberRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data();
      const member: StaffMember = {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        role: data.role,
        active: Boolean(data.active),
        canViewAllRequests: Boolean(data.canViewAllRequests),
        canUpdateCatalogue: Boolean(data.canUpdateCatalogue),
        canManageSwatches: Boolean(data.canManageSwatches),
        inviteId: data.inviteId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };

      if (!member.active) {
        return { status: 'deactivated', member };
      }
      return { status: 'authorized', member };
    }

    // Bootstrapped Owner Admin auto-provisioning
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      const nowIso = new Date().toISOString();
      const ownerPayload = {
        uid: user.uid,
        email: emailLower,
        displayName: (user.displayName || 'ALFY HOMES Admin').slice(0, 120),
        role: 'ADMIN' as StaffRole,
        active: true,
        canViewAllRequests: true,
        canUpdateCatalogue: true,
        canManageSwatches: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(memberRef, ownerPayload);
      return {
        status: 'authorized',
        member: {
          ...ownerPayload,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      };
    }

    // Check matching invite for verified email
    const invitesQ = query(
      collection(db, 'staffInvites'),
      where('email', '==', emailLower),
      limit(10)
    );
    const inviteSnap = await getDocs(invitesQ);
    const activeInviteDoc = inviteSnap.docs.find((d) => d.data().active === true);
    if (!activeInviteDoc) {
      return { status: 'unauthorized', email: emailLower };
    }

    const invite = activeInviteDoc.data();
    const nowIso = new Date().toISOString();
    const claimedMember = {
      uid: user.uid,
      email: emailLower,
      displayName: (user.displayName || invite.displayName || emailLower).slice(0, 120),
      role: invite.role as StaffRole,
      active: true,
      canViewAllRequests: Boolean(invite.canViewAllRequests),
      canUpdateCatalogue: Boolean(invite.canUpdateCatalogue),
      canManageSwatches: Boolean(invite.canManageSwatches),
      inviteId: activeInviteDoc.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(memberRef, claimedMember);

    return {
      status: 'authorized',
      member: {
        ...claimedMember,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staffMembers/${user.uid}`);
  }
}

// ============================================================================
// Staff Dashboard Listeners & Operations (Gated on Verified Active Staff)
// ============================================================================

function mapRequestDoc(id: string, data: Record<string, unknown>): CustomerRequest {
  return {
    id,
    requestCode: String(data.requestCode || id),
    category: data.category as CustomerRequestCategory,
    customerName: String(data.customerName || ''),
    phone: String(data.phone || ''),
    email: typeof data.email === 'string' ? data.email : undefined,
    deliveryAddress: typeof data.deliveryAddress === 'string' ? data.deliveryAddress : undefined,
    preferredContactMethod: (data.preferredContactMethod as PreferredContactMethod) || 'Phone',
    fabricId: typeof data.fabricId === 'string' ? data.fabricId : undefined,
    fabricName: typeof data.fabricName === 'string' ? data.fabricName : undefined,
    fabricSku: typeof data.fabricSku === 'string' ? data.fabricSku : undefined,
    variantName: typeof data.variantName === 'string' ? data.variantName : undefined,
    fabricPhotoUrl: typeof data.fabricPhotoUrl === 'string' ? data.fabricPhotoUrl : undefined,
    preferredColour: typeof data.preferredColour === 'string' ? data.preferredColour : undefined,
    budget: typeof data.budget === 'string' ? data.budget : undefined,
    requiredQuantity: typeof data.requiredQuantity === 'string' ? data.requiredQuantity : undefined,
    intendedApplication: typeof data.intendedApplication === 'string' ? data.intendedApplication : undefined,
    message: typeof data.message === 'string' ? data.message : undefined,
    finderSummary:
      data.finderSummary && typeof data.finderSummary === 'object'
        ? (data.finderSummary as Record<string, string | string[]>)
        : undefined,
    linkedSwatchId: typeof data.linkedSwatchId === 'string' ? data.linkedSwatchId : undefined,
    linkedBookingId: typeof data.linkedBookingId === 'string' ? data.linkedBookingId : undefined,
    linkedOrderId: typeof data.linkedOrderId === 'string' ? data.linkedOrderId : undefined,
    measurementNeeded: typeof data.measurementNeeded === 'boolean' ? data.measurementNeeded : undefined,
    swatchDeliveryMethod:
      data.swatchDeliveryMethod === 'bring-to-visit' || data.swatchDeliveryMethod === 'deliver'
        ? data.swatchDeliveryMethod
        : undefined,
    status: (data.status as CustomerRequestStatus) || 'New',
    priority: (data.priority as RequestPriority) || 'Normal',
    assignedStaffUid: typeof data.assignedStaffUid === 'string' ? data.assignedStaffUid : '',
    assignedStaffName: typeof data.assignedStaffName === 'string' ? data.assignedStaffName : '',
    followUpDate: typeof data.followUpDate === 'string' ? data.followUpDate : undefined,
    quotedAmount: typeof data.quotedAmount === 'number' ? data.quotedAmount : undefined,
    quotationNote: typeof data.quotationNote === 'string' ? data.quotationNote : undefined,
    swatchCourierRef: typeof data.swatchCourierRef === 'string' ? data.swatchCourierRef : undefined,
    swatchDispatchStatus: typeof data.swatchDispatchStatus === 'string' ? data.swatchDispatchStatus : undefined,
    clientSubmitId: typeof data.clientSubmitId === 'string' ? data.clientSubmitId : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function subscribeCustomerRequests(
  staff: StaffMember,
  onData: (requests: CustomerRequest[]) => void
): Unsubscribe {
  const canViewAll = staff.role === 'ADMIN' || staff.canViewAllRequests;
  const q = canViewAll
    ? query(collection(db, 'customerRequests'), orderBy('createdAt', 'desc'), limit(150))
    : query(
        collection(db, 'customerRequests'),
        where('assignedStaffUid', '==', staff.uid),
        limit(150)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapRequestDoc(d.id, d.data() as Record<string, unknown>));
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'customerRequests');
    }
  );
}

export function subscribeRequestInternal(
  requestId: string,
  onData: (entries: RequestInternalEntry[]) => void
): Unsubscribe {
  const path = `customerRequests/${requestId}/internal`;
  const q = query(collection(db, 'customerRequests', requestId, 'internal'), orderBy('createdAt', 'asc'), limit(200));

  return onSnapshot(
    q,
    (snap) => {
      const entries: RequestInternalEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          entryType: data.entryType,
          authorUid: data.authorUid,
          authorName: data.authorName,
          summary: data.summary,
          contactChannel: data.contactChannel,
          outcome: data.outcome,
          statusFrom: data.statusFrom,
          statusTo: data.statusTo,
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(entries);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addRequestInternalEntry(
  requestId: string,
  actor: StaffMember,
  entry: {
    entryType: 'note' | 'contact' | 'history' | 'quote';
    summary: string;
    contactChannel?: string;
    outcome?: string;
    statusFrom?: string;
    statusTo?: string;
  }
): Promise<void> {
  const entryId = makeDocId('log');
  const path = `customerRequests/${requestId}/internal/${entryId}`;
  const payload = stripUndefined({
    entryType: entry.entryType,
    authorUid: actor.uid,
    authorName: actor.displayName.slice(0, 120),
    summary: entry.summary.trim().slice(0, 2000),
    contactChannel: clampStr(entry.contactChannel, 40),
    outcome: clampStr(entry.outcome, 120),
    statusFrom: clampStr(entry.statusFrom, 60),
    statusTo: clampStr(entry.statusTo, 60),
    createdAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'customerRequests', requestId, 'internal', entryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerRequest(
  reqDoc: CustomerRequest,
  patch: {
    status?: CustomerRequestStatus;
    priority?: RequestPriority;
    assignedStaffUid?: string;
    assignedStaffName?: string;
    followUpDate?: string;
    quotedAmount?: number | null;
    quotationNote?: string;
    swatchCourierRef?: string;
    swatchDispatchStatus?: string;
  },
  actor: StaffMember,
  historySummary: string
): Promise<void> {
  const ref = doc(db, 'customerRequests', reqDoc.id);
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.status !== undefined) updatePayload.status = patch.status;
  if (patch.priority !== undefined) updatePayload.priority = patch.priority;
  if (actor.role === 'ADMIN') {
    if (patch.assignedStaffUid !== undefined) updatePayload.assignedStaffUid = patch.assignedStaffUid;
    if (patch.assignedStaffName !== undefined) updatePayload.assignedStaffName = patch.assignedStaffName;
  }
  if (patch.followUpDate !== undefined) updatePayload.followUpDate = patch.followUpDate.slice(0, 40);
  if (patch.quotationNote !== undefined) updatePayload.quotationNote = patch.quotationNote.slice(0, 1500);
  if (patch.swatchCourierRef !== undefined) updatePayload.swatchCourierRef = patch.swatchCourierRef.slice(0, 160);
  if (patch.swatchDispatchStatus !== undefined) updatePayload.swatchDispatchStatus = patch.swatchDispatchStatus.slice(0, 80);
  if (patch.quotedAmount !== undefined) {
    updatePayload.quotedAmount = patch.quotedAmount === null ? deleteField() : Math.max(0, patch.quotedAmount);
  }

  try {
    await updateDoc(ref, updatePayload);
    await addRequestInternalEntry(reqDoc.id, actor, {
      entryType: patch.quotedAmount !== undefined || patch.quotationNote !== undefined ? 'quote' : 'history',
      summary: historySummary,
      statusFrom: patch.status !== undefined && patch.status !== reqDoc.status ? reqDoc.status : undefined,
      statusTo: patch.status !== undefined && patch.status !== reqDoc.status ? patch.status : undefined,
    });
    await appendAuditLog(
      actor,
      'UPDATE_CUSTOMER_REQUEST',
      'customerRequests',
      reqDoc.id,
      `${reqDoc.requestCode}: ${historySummary}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customerRequests/${reqDoc.id}`);
  }
}

export async function deleteCustomerRequest(reqDoc: CustomerRequest, actor: StaffMember): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customerRequests', reqDoc.id));
    await appendAuditLog(
      actor,
      'DELETE_CUSTOMER_REQUEST',
      'customerRequests',
      reqDoc.id,
      `Deleted request ${reqDoc.requestCode} (${reqDoc.customerName})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customerRequests/${reqDoc.id}`);
  }
}

// ============================================================================
// Consultancy Bookings & Orders (Staff Subscriptions & Updates)
// ============================================================================

export function subscribeConsultancyBookings(
  onData: (bookings: ConsultancyBooking[]) => void
): Unsubscribe {
  const q = query(collection(db, 'consultancyBookings'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapConsultancyDoc(d.id, d.data() as Record<string, unknown>));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'consultancyBookings');
    }
  );
}

export function subscribeConsultancyInternal(
  bookingId: string,
  onData: (entries: RequestInternalEntry[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'consultancyBookings', bookingId, 'internal'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const entries: RequestInternalEntry[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          entryType: data.entryType,
          authorUid: data.authorUid,
          authorName: data.authorName,
          summary: data.summary,
          contactChannel: data.contactChannel,
          outcome: data.outcome,
          statusFrom: data.statusFrom,
          statusTo: data.statusTo,
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(entries);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `consultancyBookings/${bookingId}/internal`);
    }
  );
}

export async function addConsultancyInternalNote(
  bookingId: string,
  actor: StaffMember,
  summary: string
): Promise<void> {
  const entryId = makeDocId('cint');
  try {
    await setDoc(doc(db, 'consultancyBookings', bookingId, 'internal', entryId), {
      entryType: 'note',
      authorUid: actor.uid,
      authorName: actor.displayName.slice(0, 120),
      summary: summary.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `consultancyBookings/${bookingId}/internal/${entryId}`);
  }
}

export async function updateConsultancyBooking(
  booking: ConsultancyBooking,
  patch: {
    status?: ConsultancyStatus;
    assignedStaffUid?: string;
    assignedStaffName?: string;
    preferredDate?: string;
    timeSlot?: string;
    rooms?: ConsultancyRoomSpec[];
    outcomeSummary?: string;
    swatchesTakenSummary?: string;
  },
  actor: StaffMember,
  logSummary: string
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.assignedStaffUid !== undefined) payload.assignedStaffUid = patch.assignedStaffUid;
  if (patch.assignedStaffName !== undefined) payload.assignedStaffName = patch.assignedStaffName;
  if (patch.preferredDate !== undefined) payload.preferredDate = patch.preferredDate;
  if (patch.timeSlot !== undefined) payload.timeSlot = patch.timeSlot;
  if (patch.preferredDate !== undefined || patch.timeSlot !== undefined) {
    payload.slotId = makeSlotId(
      patch.preferredDate ?? booking.preferredDate,
      patch.timeSlot ?? booking.timeSlot
    );
  }
  if (patch.rooms !== undefined) {
    payload.rooms = patch.rooms.map((r) => stripUndefined({ ...r }));
  }
  if (patch.outcomeSummary !== undefined) payload.outcomeSummary = patch.outcomeSummary.slice(0, 2000);
  if (patch.swatchesTakenSummary !== undefined) payload.swatchesTakenSummary = patch.swatchesTakenSummary.slice(0, 1500);

  try {
    await updateDoc(doc(db, 'consultancyBookings', booking.id), payload);
    await addConsultancyInternalNote(booking.id, actor, logSummary);
    await appendAuditLog(
      actor,
      'UPDATE_CONSULTANCY_BOOKING',
      'consultancyBookings',
      booking.id,
      `${booking.bookingCode}: ${logSummary}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `consultancyBookings/${booking.id}`);
  }
}

export async function deleteConsultancyBooking(
  booking: ConsultancyBooking,
  actor: StaffMember
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'consultancyBookings', booking.id));
    await appendAuditLog(
      actor,
      'DELETE_CONSULTANCY_BOOKING',
      'consultancyBookings',
      booking.id,
      `Deleted consultancy booking ${booking.bookingCode}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `consultancyBookings/${booking.id}`);
  }
}

export function subscribeOrders(onData: (orders: FabricOrder[]) => void): Unsubscribe {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function updateFabricOrder(
  order: FabricOrder,
  patch: {
    status?: OrderStatus;
    measurementsCompleted?: boolean;
    assignedStaffUid?: string;
    assignedStaffName?: string;
  },
  actor: StaffMember
): Promise<void> {
  const nextMeasurementsCompleted =
    patch.measurementsCompleted !== undefined
      ? patch.measurementsCompleted
      : Boolean(order.measurementsCompleted);
  const nextStatus = patch.status ?? order.status;

  if (
    !canTransitionOrderStatus(
      {
        measurementNeeded: order.measurementNeeded,
        measurementsCompleted: nextMeasurementsCompleted,
      },
      nextStatus
    )
  ) {
    throw new Error(
      `Order ${order.orderCode} is marked "Measurement needed". Record measurements first before moving it to ${nextStatus}.`
    );
  }

  const payload = stripUndefined({
    status: patch.status,
    measurementsCompleted: patch.measurementsCompleted,
    assignedStaffUid: patch.assignedStaffUid,
    assignedStaffName: patch.assignedStaffName,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'orders', order.id), payload);
    await appendAuditLog(
      actor,
      'UPDATE_FABRIC_ORDER',
      'orders',
      order.id,
      `${order.orderCode} updated (status=${nextStatus}${patch.measurementsCompleted !== undefined ? `, measurementsCompleted=${patch.measurementsCompleted}` : ''})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function updateFabricOrderLining(
  order: FabricOrder,
  matcher: {
    roomName?: string;
    fabricId: string;
    variantName?: string;
    itemIndex?: number;
  },
  patch: {
    liningChoice: CurtainLiningChoice;
    liningMetres?: number | null;
    liningConfig?: LiningConfig;
  },
  actor?: StaffMember | null
): Promise<void> {
  if (!canEditOrderLining(order.status)) {
    throw new Error(
      `Order ${order.orderCode} is already ${order.status}. Curtain lining can only be changed before the order is Confirmed.`
    );
  }

  const nextChoice = normalizeLiningChoice(patch.liningChoice);
  const optCfg =
    nextChoice === 'none'
      ? null
      : (patch.liningConfig?.[nextChoice] ?? DEFAULT_LINING_CONFIG[nextChoice]);

  const applyPatchToItem = <T extends OrderLineItem | OrderRoomGroup['items'][number]>(
    it: T
  ): T => {
    const nextMetres =
      nextChoice === 'none'
        ? null
        : patch.liningMetres !== undefined
          ? patch.liningMetres && patch.liningMetres > 0
            ? Math.round(patch.liningMetres * 100) / 100
            : null
          : typeof it.liningMetres === 'number' && it.liningMetres > 0
            ? it.liningMetres
            : null;
    return stripUndefined({
      ...it,
      liningChoice: nextChoice,
      liningMetres: nextMetres,
      liningPricePerMetre:
        nextChoice === 'none' ? undefined : optCfg?.pricePerMetre,
      liningWidthCm: nextChoice === 'none' ? undefined : optCfg?.widthCm,
      liningStitchingCharge:
        nextChoice === 'none' ? undefined : optCfg?.stitchingCharge,
    }) as unknown as T;
  };

  let flatMatched = false;
  const nextItems = order.items.map((it, idx) => {
    const matchByIndex =
      matcher.itemIndex !== undefined && idx === matcher.itemIndex;
    const matchByProps =
      matcher.itemIndex === undefined &&
      it.fabricId === matcher.fabricId &&
      (!matcher.roomName || it.room === matcher.roomName) &&
      (!matcher.variantName || it.variantName === matcher.variantName);
    if (!flatMatched && (matchByIndex || matchByProps)) {
      flatMatched = true;
      return applyPatchToItem(it);
    }
    return stripUndefined({ ...it }) as unknown as OrderLineItem;
  });

  let roomMatched = false;
  const nextRoomsSummary = order.roomsSummary.map((grp) => ({
    roomName: grp.roomName,
    roomSubtotal: grp.roomSubtotal,
    items: grp.items.map((it) => {
      if (
        !roomMatched &&
        it.fabricId === matcher.fabricId &&
        (!matcher.roomName || grp.roomName === matcher.roomName) &&
        (!matcher.variantName || it.variantName === matcher.variantName)
      ) {
        roomMatched = true;
        return applyPatchToItem(it);
      }
      return stripUndefined({ ...it }) as OrderRoomGroup['items'][number];
    }),
  }));

  try {
    await updateDoc(doc(db, 'orders', order.id), {
      items: nextItems,
      roomsSummary: nextRoomsSummary,
      updatedAt: serverTimestamp(),
    });
    if (actor) {
      await appendAuditLog(
        actor,
        'UPDATE_ORDER_LINING',
        'orders',
        order.id,
        `${order.orderCode}: Updated lining for ${matcher.fabricId} -> ${nextChoice}${
          patch.liningMetres !== undefined
            ? ` (${patch.liningMetres ?? 'To be confirmed'} m)`
            : ''
        }`
      );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.toLowerCase().includes('permission') ||
      message.toLowerCase().includes('insufficient')
    ) {
      throw new Error(
        'Firestore security rules currently lock placed order line items after submission. See the security rule update instructions to enable live post-submission lining edits.'
      );
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

// ============================================================================
// Swatch Requests Queue
// ============================================================================

export function subscribeSwatchRequests(
  staff: StaffMember,
  onData: (items: SwatchRequest[]) => void
): Unsubscribe {
  const canAll = staff.role === 'ADMIN' || staff.canManageSwatches || staff.canViewAllRequests;
  const q = canAll
    ? query(collection(db, 'swatchRequests'), orderBy('createdAt', 'desc'), limit(150))
    : query(
        collection(db, 'swatchRequests'),
        where('assignedStaffUid', '==', staff.uid),
        limit(150)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: SwatchRequest[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reference: String(data.reference || d.id),
          linkedRequestId: typeof data.linkedRequestId === 'string' ? data.linkedRequestId : undefined,
          linkedBookingId: typeof data.linkedBookingId === 'string' ? data.linkedBookingId : undefined,
          swatchDeliveryMethod:
            data.swatchDeliveryMethod === 'bring-to-visit' || data.swatchDeliveryMethod === 'deliver'
              ? data.swatchDeliveryMethod
              : undefined,
          customerName: String(data.customerName || ''),
          phone: String(data.phone || ''),
          email: typeof data.email === 'string' ? data.email : undefined,
          address: String(data.address || ''),
          items: Array.isArray(data.items) ? (data.items as SwatchRequestItem[]) : [],
          totalConsideredMetres: Number(data.totalConsideredMetres || 0),
          swatchCount: typeof data.swatchCount === 'number' ? data.swatchCount : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          paymentStatus: (data.paymentStatus as SwatchPaymentStatus) || 'Complimentary',
          status: (data.status as SwatchStatus) || 'New',
          courierRef: typeof data.courierRef === 'string' ? data.courierRef : undefined,
          trackingInfo: typeof data.trackingInfo === 'string' ? data.trackingInfo : undefined,
          assignedStaffUid: typeof data.assignedStaffUid === 'string' ? data.assignedStaffUid : '',
          assignedStaffName: typeof data.assignedStaffName === 'string' ? data.assignedStaffName : '',
          staffNote: typeof data.staffNote === 'string' ? data.staffNote : undefined,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'swatchRequests');
    }
  );
}

export async function updateSwatchRequest(
  swatch: SwatchRequest,
  patch: {
    status?: SwatchStatus;
    paymentStatus?: SwatchPaymentStatus;
    courierRef?: string;
    trackingInfo?: string;
    assignedStaffUid?: string;
    assignedStaffName?: string;
    staffNote?: string;
  },
  actor: StaffMember
): Promise<void> {
  const payload = stripUndefined({
    status: patch.status,
    paymentStatus: patch.paymentStatus,
    courierRef: patch.courierRef !== undefined ? patch.courierRef.slice(0, 160) : undefined,
    trackingInfo: patch.trackingInfo !== undefined ? patch.trackingInfo.slice(0, 500) : undefined,
    assignedStaffUid: patch.assignedStaffUid,
    assignedStaffName: patch.assignedStaffName,
    staffNote: patch.staffNote !== undefined ? patch.staffNote.slice(0, 1500) : undefined,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'swatchRequests', swatch.id), payload);
    await appendAuditLog(
      actor,
      'UPDATE_SWATCH_REQUEST',
      'swatchRequests',
      swatch.id,
      `${swatch.reference} updated (${patch.status ?? swatch.status}${patch.courierRef ? `, tracking ${patch.courierRef}` : ''})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `swatchRequests/${swatch.id}`);
  }
}

export async function deleteSwatchRequest(swatch: SwatchRequest, actor: StaffMember): Promise<void> {
  try {
    await deleteDoc(doc(db, 'swatchRequests', swatch.id));
    await appendAuditLog(actor, 'DELETE_SWATCH_REQUEST', 'swatchRequests', swatch.id, `Deleted swatch order ${swatch.reference}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `swatchRequests/${swatch.id}`);
  }
}

// ============================================================================
// Legacy Measurement Bookings
// ============================================================================

export function subscribeBookings(onData: (bookings: MeasurementBooking[]) => void): Unsubscribe {
  const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: MeasurementBooking[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          reference: String(data.reference || d.id),
          linkedRequestId: typeof data.linkedRequestId === 'string' ? data.linkedRequestId : undefined,
          customerName: String(data.customerName || ''),
          phone: String(data.phone || ''),
          email: typeof data.email === 'string' ? data.email : undefined,
          address: String(data.address || ''),
          preferredDate: String(data.preferredDate || ''),
          timeSlot: String(data.timeSlot || ''),
          rooms: Array.isArray(data.rooms) ? data.rooms : [],
          chosenFabrics: Array.isArray(data.chosenFabrics) ? data.chosenFabrics : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          staffNote: typeof data.staffNote === 'string' ? data.staffNote : undefined,
          assignedTo: typeof data.assignedTo === 'string' ? data.assignedTo : undefined,
          quotedAmount: typeof data.quotedAmount === 'number' ? data.quotedAmount : undefined,
          status: (data.status as BookingStatus) || 'New',
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'bookings');
    }
  );
}

export async function updateBooking(
  booking: MeasurementBooking,
  patch: {
    status?: BookingStatus;
    staffNote?: string;
    assignedTo?: string;
    quotedAmount?: number | null;
  },
  actor: StaffMember
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.staffNote !== undefined) payload.staffNote = patch.staffNote.slice(0, 1500);
  if (patch.assignedTo !== undefined) payload.assignedTo = patch.assignedTo.slice(0, 120);
  if (patch.quotedAmount !== undefined) {
    payload.quotedAmount = patch.quotedAmount === null ? deleteField() : Math.max(0, patch.quotedAmount);
  }
  try {
    await updateDoc(doc(db, 'bookings', booking.id), payload);
    await appendAuditLog(actor, 'UPDATE_BOOKING', 'bookings', booking.id, `Booking ${booking.reference} updated`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function deleteBooking(booking: MeasurementBooking, actor: StaffMember): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bookings', booking.id));
    await appendAuditLog(actor, 'DELETE_BOOKING', 'bookings', booking.id, `Deleted booking ${booking.reference}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bookings/${booking.id}`);
  }
}

// ============================================================================
// Staff Directory, Invites & Audit Log (Admin Management)
// ============================================================================

export function subscribeStaffMembers(onData: (members: StaffMember[]) => void): Unsubscribe {
  const q = query(collection(db, 'staffMembers'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: StaffMember[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: data.uid || d.id,
          email: data.email || '',
          displayName: data.displayName || '',
          role: (data.role as StaffRole) || 'STAFF',
          active: Boolean(data.active),
          canViewAllRequests: Boolean(data.canViewAllRequests),
          canUpdateCatalogue: Boolean(data.canUpdateCatalogue),
          canManageSwatches: Boolean(data.canManageSwatches),
          inviteId: data.inviteId,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'staffMembers');
    }
  );
}

export function subscribeStaffInvites(onData: (invites: StaffInvite[]) => void): Unsubscribe {
  const q = query(collection(db, 'staffInvites'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: StaffInvite[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: data.email || '',
          displayName: data.displayName || '',
          role: (data.role as StaffRole) || 'STAFF',
          active: Boolean(data.active),
          canViewAllRequests: Boolean(data.canViewAllRequests),
          canUpdateCatalogue: Boolean(data.canUpdateCatalogue),
          canManageSwatches: Boolean(data.canManageSwatches),
          createdByUid: data.createdByUid || '',
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'staffInvites');
    }
  );
}

export async function createStaffInvite(
  input: {
    email: string;
    displayName: string;
    role: StaffRole;
    canViewAllRequests: boolean;
    canUpdateCatalogue: boolean;
    canManageSwatches: boolean;
  },
  actor: StaffMember
): Promise<void> {
  const inviteId = makeDocId('inv');
  const emailLower = input.email.trim().toLowerCase();
  const payload = {
    email: emailLower,
    displayName: input.displayName.trim().slice(0, 120),
    role: input.role,
    active: true,
    canViewAllRequests: input.canViewAllRequests,
    canUpdateCatalogue: input.canUpdateCatalogue,
    canManageSwatches: input.canManageSwatches,
    createdByUid: actor.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'staffInvites', inviteId), payload);
    await appendAuditLog(actor, 'CREATE_STAFF_INVITE', 'staffInvites', inviteId, `Invited ${emailLower} as ${input.role}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staffInvites/${inviteId}`);
  }
}

export async function updateStaffInvite(
  inviteId: string,
  patch: {
    displayName?: string;
    role?: StaffRole;
    active?: boolean;
    canViewAllRequests?: boolean;
    canUpdateCatalogue?: boolean;
    canManageSwatches?: boolean;
  },
  actor: StaffMember
): Promise<void> {
  const payload = stripUndefined({
    ...patch,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'staffInvites', inviteId), payload);
    await appendAuditLog(actor, 'UPDATE_STAFF_INVITE', 'staffInvites', inviteId, `Updated invite ${inviteId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffInvites/${inviteId}`);
  }
}

export async function deleteStaffInvite(inviteId: string, email: string, actor: StaffMember): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staffInvites', inviteId));
    await appendAuditLog(actor, 'DELETE_STAFF_INVITE', 'staffInvites', inviteId, `Removed invite for ${email}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staffInvites/${inviteId}`);
  }
}

export async function updateStaffMemberPermissions(
  member: StaffMember,
  patch: {
    displayName?: string;
    role?: StaffRole;
    active?: boolean;
    canViewAllRequests?: boolean;
    canUpdateCatalogue?: boolean;
    canManageSwatches?: boolean;
  },
  actor: StaffMember
): Promise<void> {
  const payload = stripUndefined({
    ...patch,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'staffMembers', member.uid), payload);
    await appendAuditLog(
      actor,
      'UPDATE_STAFF_PERMISSIONS',
      'staffMembers',
      member.uid,
      `Updated ${member.email}: role=${patch.role ?? member.role}, active=${patch.active ?? member.active}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffMembers/${member.uid}`);
  }
}

export function subscribeAuditLogs(onData: (logs: StaffAuditLog[]) => void): Unsubscribe {
  const q = query(collection(db, 'staffAuditLogs'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list: StaffAuditLog[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorUid: String(data.actorUid || ''),
          actorName: String(data.actorName || ''),
          actorRole: String(data.actorRole || ''),
          action: String(data.action || ''),
          targetType: String(data.targetType || ''),
          targetId: String(data.targetId || ''),
          details: String(data.details || ''),
          createdAt: toIsoString(data.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'staffAuditLogs');
    }
  );
}

export async function appendAuditLog(
  actor: StaffMember,
  action: string,
  targetType: string,
  targetId: string,
  details: string
): Promise<void> {
  const logId = makeDocId('audit');
  try {
    await setDoc(doc(db, 'staffAuditLogs', logId), {
      actorUid: actor.uid,
      actorName: actor.displayName.slice(0, 120),
      actorRole: actor.role.slice(0, 30),
      action: action.slice(0, 100),
      targetType: targetType.slice(0, 60),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staffAuditLogs/${logId}`);
  }
}
