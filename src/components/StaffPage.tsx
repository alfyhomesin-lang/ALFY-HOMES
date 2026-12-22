import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  MATERIAL_LABELS,
  OPACITY_LABELS,
  formatINR,
} from '../data/fabrics';
import {
  getFabricApplications,
  getFabricCategory,
  getFabricPattern,
  getFabricTechnique,
  isFabricAvailable,
} from '../data/finderTaxonomy';
import {
  formatIndianMobile,
  isValidIndianMobile,
  normalizeIndianMobile,
} from '../lib/crypto';
import { compressImageFileToDataUrl } from '../lib/imageUpload';
import {
  DEFAULT_HERO_CONFIG,
  type StaffSessionResult,
  type updateBooking,
  type updateSwatchRequest,
} from '../lib/firestoreService';
import {
  MEDIA_ASSETS,
  type BookedSlotDoc,
  type BookingStatus,
  type ColourFamily,
  type ConsultancyAvailabilityConfig,
  type ConsultancyBooking,
  type CustomerRequest,
  type CustomerRequestCategory,
  type CustomerRequestStatus,
  type Fabric,
  type FabricCategoryId,
  type FabricOrder,
  type FabricOverride,
  type FinderUsageId,
  type HeroConfig,
  type MaterialType,
  type MeasurementBooking,
  type OpacityLevel,
  type PatternId,
  type StaffAuditLog,
  type StaffInvite,
  type StaffMember,
  type SwatchPaymentStatus,
  type SwatchRequest,
  type SwatchStatus,
  type TaxonomyConfig,
  type TechniqueId,
  type UseType,
  type WeavePattern,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { FabricSwatch } from './FabricSwatch';
import { StaffCatalogueModal } from './staff/StaffCatalogueModal';
import {
  StaffConsultancyPanel,
  StaffCoveragePanel,
} from './staff/StaffConsultancyPanel';
import { StaffHeroPanel } from './staff/StaffHeroPanel';
import { StaffInboxDrawer } from './staff/StaffInboxDrawer';
import { StaffOrdersPanel, StaffTeamPanel } from './staff/StaffTeamAndOrders';

const STUDIO_REEL = [
  { src: MEDIA_ASSETS.heroPhoto, label: 'Showroom Edit · Layered Linens & Velvet' },
  { src: MEDIA_ASSETS.coverPhoto, label: 'Heritage Drapes · Wide-Width Sheers' },
  { src: MEDIA_ASSETS.spaceLiving, label: 'Living Room Edit · Bouclé & Raw Flax' },
  { src: MEDIA_ASSETS.spaceBedroom, label: 'Bedroom Sanctuary · Indigo Blackout Velvet' },
  { src: MEDIA_ASSETS.spaceDining, label: 'Dining Edit · Herringbone & Tailored Twill' },
  { src: MEDIA_ASSETS.spaceUpholstery, label: 'Upholstery Vault · Velvet & Sample Rolls' },
];

const SWATCH_PIPELINE: SwatchStatus[] = [
  'New',
  'Confirmed',
  'Payment pending',
  'Preparing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

const BOOKING_PIPELINE: BookingStatus[] = [
  'New',
  'Confirmed',
  'Completed',
  'Cancelled',
];

const REQUEST_CATEGORIES: (CustomerRequestCategory | 'All')[] = [
  'All',
  'Fabric enquiry',
  'Swatch request',
  'Product enquiry',
  'Curtain enquiry',
  'Sheer enquiry',
  'Upholstery enquiry',
  'Custom requirement',
  'General enquiry',
  'At-Home Swatch Consultation',
  'Measurement Visit',
  'Combined Consultation',
  'Order placed',
];

const REQUEST_STATUS_FILTERS: (CustomerRequestStatus | 'All')[] = [
  'All',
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

const WEAVE_OPTIONS: { value: WeavePattern; label: string }[] = [
  { value: 'linen-slub', label: 'Linen slub' },
  { value: 'velvet', label: 'Velvet pile' },
  { value: 'sheer-voile', label: 'Sheer voile' },
  { value: 'herringbone', label: 'Herringbone' },
  { value: 'boucle', label: 'Bouclé loop' },
  { value: 'twill', label: 'Twill rib' },
  { value: 'chenille', label: 'Chenille' },
  { value: 'basketweave', label: 'Basketweave' },
  { value: 'jacquard', label: 'Jacquard' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'check', label: 'Check' },
  { value: 'botanical', label: 'Botanical' },
  { value: 'ikat', label: 'Ikat' },
  { value: 'satin', label: 'Matte sateen' },
  { value: 'canvas', label: 'Canvas duck' },
];

const USAGE_LABELS: { id: FinderUsageId; label: string }[] = [
  { id: 'curtains', label: 'Curtains' },
  { id: 'sheers', label: 'Sheers' },
  { id: 'upholstery', label: 'Upholstery' },
  { id: 'light-upholstery', label: 'Light Upholstery' },
];

type StaffTab =
  | 'overview'
  | 'inbox'
  | 'consultancy'
  | 'coverage'
  | 'orders'
  | 'swatches'
  | 'customers'
  | 'bookings'
  | 'inventory'
  | 'taxonomy'
  | 'hero'
  | 'team';

interface StaffPageProps {
  staffSession: StaffSessionResult;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onLogout: () => Promise<void>;
  fabrics: Fabric[];
  customFabricIds: Set<string>;
  taxonomy: TaxonomyConfig;
  heroConfig?: HeroConfig;
  onSaveHeroConfig?: (next: Omit<HeroConfig, 'updatedAt'>) => Promise<void>;
  customerRequests: CustomerRequest[];
  consultancyBookings: ConsultancyBooking[];
  consultancyConfig: ConsultancyAvailabilityConfig;
  bookedSlots: Record<string, BookedSlotDoc>;
  orders: FabricOrder[];
  swatchRequests: SwatchRequest[];
  bookings: MeasurementBooking[];
  staffMembers: StaffMember[];
  staffInvites: StaffInvite[];
  auditLogs: StaffAuditLog[];
  onDeleteRequest: (req: CustomerRequest) => Promise<void>;
  onUpdateSwatch: (
    swatch: SwatchRequest,
    patch: Parameters<typeof updateSwatchRequest>[1]
  ) => Promise<void>;
  onDeleteSwatch: (swatch: SwatchRequest) => Promise<void>;
  onCreateManualSwatch: (payload: {
    customerName: string;
    phone: string;
    address: string;
    fabricId: string;
    variantName: string;
    consideredMetres: number;
    room: string;
    notes: string;
  }) => Promise<unknown>;
  onConvertSwatchToBooking: (
    swatch: SwatchRequest
  ) => Promise<{ reference: string; requestCode: string }>;
  onUpdateBooking: (
    booking: MeasurementBooking,
    patch: Parameters<typeof updateBooking>[1]
  ) => Promise<void>;
  onDeleteBooking: (booking: MeasurementBooking) => Promise<void>;
  onCreateManualBooking: (payload: {
    customerName: string;
    phone: string;
    address: string;
    preferredDate: string;
    timeSlot: string;
    roomName: string;
    roomDetail: string;
    assignedTo: string;
    notes: string;
  }) => Promise<unknown>;
  onUpdateVariantStock: (
    fabricId: string,
    variantId: string,
    nextMetres: number
  ) => Promise<void>;
  onUpdateFabricPrice: (fabricId: string, nextPrice: number) => Promise<void>;
  onUpdateFabricMeta: (
    fabricId: string,
    patch: Partial<FabricOverride>
  ) => Promise<void>;
  onSaveTaxonomy: (next: TaxonomyConfig) => Promise<void>;
  onResetTaxonomy: () => Promise<void>;
  onAddCustomFabric: (fabric: Fabric) => Promise<void>;
  onDeleteCustomFabric: (fabricId: string, fabricName: string) => Promise<void>;
  onInspectFabric: (fabricId: string) => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function csvCell(val: string | number | undefined | null): string {
  const raw = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function darkenHex(hex: string, factor = 0.72): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#4A4640';
  const r = Math.max(
    0,
    Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor))
  );
  const g = Math.max(
    0,
    Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor))
  );
  const b = Math.max(
    0,
    Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor))
  );
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function StaffPage({
  staffSession,
  authLoading,
  authError,
  onGoogleSignIn,
  onLogout,
  fabrics,
  customFabricIds,
  taxonomy,
  heroConfig = DEFAULT_HERO_CONFIG,
  onSaveHeroConfig,
  customerRequests,
  consultancyBookings,
  consultancyConfig,
  bookedSlots,
  orders,
  swatchRequests,
  bookings,
  staffMembers,
  staffInvites,
  auditLogs,
  onDeleteRequest,
  onUpdateSwatch,
  onDeleteSwatch,
  onCreateManualSwatch,
  onConvertSwatchToBooking,
  onUpdateBooking,
  onDeleteBooking,
  onCreateManualBooking,
  onUpdateVariantStock,
  onUpdateFabricPrice,
  onUpdateFabricMeta,
  onSaveTaxonomy,
  onResetTaxonomy,
  onAddCustomFabric,
  onDeleteCustomFabric,
  onInspectFabric,
}: StaffPageProps) {
  const [activeTab, setActiveTab] = useState<StaffTab>('overview');
  const [reelIdx, setReelIdx] = useState(0);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Inbox state
  const [reqSearch, setReqSearch] = useState('');
  const [reqCategory, setReqCategory] = useState<CustomerRequestCategory | 'All'>('All');
  const [reqStatus, setReqStatus] = useState<CustomerRequestStatus | 'All'>('All');
  const [reqDateRange, setReqDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [reqSpecificDate, setReqSpecificDate] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<CustomerRequest | null>(null);

  // Swatch tab controls & buffered text edits
  const [swatchSearch, setSwatchSearch] = useState('');
  const [swatchFilter, setSwatchFilter] = useState<SwatchStatus | 'All'>('All');
  const [showNewSwatchForm, setShowNewSwatchForm] = useState(false);
  const [swatchDrafts, setSwatchDrafts] = useState<
    Record<string, { courierRef?: string; trackingInfo?: string; staffNote?: string }>
  >({});

  // Manual swatch form state
  const [msName, setMsName] = useState('');
  const [msPhone, setMsPhone] = useState('');
  const [msAddress, setMsAddress] = useState('');
  const [msFabricId, setMsFabricId] = useState(fabrics[0]?.id ?? '');
  const [msMetres, setMsMetres] = useState('10');
  const [msRoom, setMsRoom] = useState('Living Room');
  const [msNotes, setMsNotes] = useState('');
  const [msError, setMsError] = useState<string | null>(null);

  // Legacy Booking tab controls
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState<BookingStatus | 'All'>('All');
  const [showNewBookingForm, setShowNewBookingForm] = useState(false);
  const [mbName, setMbName] = useState('');
  const [mbPhone, setMbPhone] = useState('');
  const [mbAddress, setMbAddress] = useState('');
  const [mbDate, setMbDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [mbSlot, setMbSlot] = useState('11:00 AM – 01:00 PM');
  const [mbRoom, setMbRoom] = useState('Living Room');
  const [mbDetail, setMbDetail] = useState('');
  const [mbNotes, setMbNotes] = useState('');
  const [mbError, setMbError] = useState<string | null>(null);

  // Inventory tab controls
  const [invSearch, setInvSearch] = useState('');
  const [invMaterial, setInvMaterial] = useState<MaterialType | 'all'>('all');
  const [invStockMode, setInvStockMode] = useState<
    'all' | 'low' | 'unavailable' | 'custom'
  >('all');
  const [showAddFabric, setShowAddFabric] = useState(false);
  const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
  const [fullEditFabric, setFullEditFabric] = useState<Fabric | null>(null);
  const [custSearch, setCustSearch] = useState('');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  // Add new fabric form
  const [nfName, setNfName] = useState('');
  const [nfBrand, setNfBrand] = useState('ALFY Studio');
  const [nfSku, setNfSku] = useState('');
  const [nfPrice, setNfPrice] = useState('1450');
  const [nfWidth, setNfWidth] = useState('280');
  const [nfGsm, setNfGsm] = useState('280');
  const [nfComp, setNfComp] = useState('100% Linen');
  const [nfMaterial, setNfMaterial] = useState<MaterialType>('linen');
  const [nfOpacity, setNfOpacity] = useState<OpacityLevel>('light-filtering');
  const [nfUse, setNfUse] = useState<UseType>('curtains');
  const [nfWeave, setNfWeave] = useState<WeavePattern>('linen-slub');
  const [nfColourFamily, setNfColourFamily] = useState<ColourFamily>('neutral');
  const [nfShadeName, setNfShadeName] = useState('Warm Sand');
  const [nfHex, setNfHex] = useState('#CBBFA8');
  const [nfStock, setNfStock] = useState('40');
  const [nfEasyCare, setNfEasyCare] = useState(true);
  const [nfCategory, setNfCategory] = useState<FabricCategoryId>('linen');
  const [nfTechnique, setNfTechnique] = useState<TechniqueId>('plain');
  const [nfPattern, setNfPattern] = useState<PatternId>('plain');
  const [nfApps, setNfApps] = useState<FinderUsageId[]>(['curtains']);
  const [nfIntensity, setNfIntensity] = useState<
    'heavy-regular' | 'light-decorative' | 'drapery'
  >('drapery');
  const [nfSheerPrivacy, setNfSheerPrivacy] = useState(false);
  const [nfPhotoUrl, setNfPhotoUrl] = useState('');
  const [nfTags, setNfTags] = useState('');
  const [nfError, setNfError] = useState<string | null>(null);

  // Taxonomy tab quick-add inputs
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeExp, setNewTypeExp] = useState('');
  const [newPatLabel, setNewPatLabel] = useState('');
  const [newPatTechs, setNewPatTechs] = useState<TechniqueId[]>([
    'printed',
    'jacquard',
  ]);

  const currentStaff =
    staffSession.status === 'authorized' ? staffSession.member : null;

  useEffect(() => {
    if (!currentStaff) return;
    const id = window.setInterval(() => {
      setReelIdx((prev) => (prev + 1) % STUDIO_REEL.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [currentStaff]);

  const showFlash = (msg: string) => {
    setBannerNotice(msg);
    window.setTimeout(() => {
      setBannerNotice((cur) => (cur === msg ? null : cur));
    }, 4500);
  };

  // Live Overview KPIs strictly from Firestore live state
  const kpis = useMemo(() => {
    const totalRequests = customerRequests.length;
    const newRequests = customerRequests.filter((r) => r.status === 'New').length;
    const inProgressRequests = customerRequests.filter((r) =>
      [
        'Contacted',
        'In progress',
        'Swatch requested',
        'Swatch dispatched',
        'Quotation sent',
      ].includes(r.status)
    ).length;
    const waitingRequests = customerRequests.filter(
      (r) => r.status === 'Waiting for customer'
    ).length;
    const completedRequests = customerRequests.filter(
      (r) => r.status === 'Completed'
    ).length;
    const cancelledRequests = customerRequests.filter(
      (r) => r.status === 'Cancelled'
    ).length;

    const openConsultancies = consultancyBookings.filter(
      (b) => b.status !== 'Visit Completed' && b.status !== 'Cancelled'
    ).length;
    const openSwatches = swatchRequests.filter(
      (s) => s.status !== 'Delivered' && s.status !== 'Cancelled'
    ).length;
    const activeOrders = orders.filter(
      (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
    ).length;

    const lowStockVariants: {
      fabric: Fabric;
      variantId: string;
      variantName: string;
      metres: number;
    }[] = [];
    for (const f of fabrics) {
      for (const v of f.variants) {
        if (v.stockMetres < 15) {
          lowStockVariants.push({
            fabric: f,
            variantId: v.id,
            variantName: v.name,
            metres: v.stockMetres,
          });
        }
      }
    }
    lowStockVariants.sort((a, b) => a.metres - b.metres);

    const orderRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.subtotal || 0), 0);
    const completionRate =
      totalRequests > 0
        ? Math.round((completedRequests / totalRequests) * 100)
        : 0;
    const categoryCounts = new Map<string, number>();
    for (const r of customerRequests) {
      categoryCounts.set(r.category, (categoryCounts.get(r.category) ?? 0) + 1);
    }
    const categoryBreakdown = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return {
      totalRequests,
      newRequests,
      inProgressRequests,
      waitingRequests,
      completedRequests,
      cancelledRequests,
      openConsultancies,
      openSwatches,
      activeOrders,
      lowStockVariants,
      orderRevenue,
      completionRate,
      categoryBreakdown,
    };
  }, [customerRequests, consultancyBookings, swatchRequests, orders, fabrics]);

  // Deduplicated live customer directory computed from all incoming enquiries, orders, consultancies, and swatches
  const customersDirectory = useMemo(() => {
    interface CustomerSummaryRow {
      key: string;
      name: string;
      phone: string;
      email: string;
      address: string;
      pinCode: string;
      requestCount: number;
      orderCount: number;
      consultancyCount: number;
      swatchCount: number;
      totalSpend: number;
      lastActivity: string;
    }

    const map = new Map<string, CustomerSummaryRow>();
    const upsert = (
      rawPhone: string | undefined,
      rawEmail: string | undefined,
      name: string | undefined,
      address: string | undefined,
      pinCode: string | undefined,
      createdAt: string | undefined
    ): CustomerSummaryRow => {
      const cleanPhone = normalizeIndianMobile(rawPhone || '');
      const cleanEmail = (rawEmail || '').trim().toLowerCase();
      const key = cleanPhone || cleanEmail || (name || 'guest').trim().toLowerCase();
      const existing = map.get(key);
      if (existing) {
        if (!existing.name && name) existing.name = name.trim();
        if (!existing.phone && cleanPhone) existing.phone = cleanPhone;
        if (!existing.email && cleanEmail) existing.email = cleanEmail;
        if (!existing.address && address) existing.address = address.trim();
        if (!existing.pinCode && pinCode) existing.pinCode = pinCode.trim();
        if (createdAt && (!existing.lastActivity || createdAt > existing.lastActivity)) {
          existing.lastActivity = createdAt;
        }
        return existing;
      }
      const created: CustomerSummaryRow = {
        key,
        name: (name || 'Customer').trim(),
        phone: cleanPhone,
        email: cleanEmail,
        address: (address || '').trim(),
        pinCode: (pinCode || '').trim(),
        requestCount: 0,
        orderCount: 0,
        consultancyCount: 0,
        swatchCount: 0,
        totalSpend: 0,
        lastActivity: createdAt || '',
      };
      map.set(key, created);
      return created;
    };

    for (const r of customerRequests) {
      const row = upsert(r.phone, r.email, r.customerName, r.deliveryAddress, undefined, r.createdAt);
      row.requestCount += 1;
    }
    for (const o of orders) {
      const row = upsert(o.phone, o.email, o.customerName, o.deliveryAddress, o.pinCode, o.createdAt);
      row.orderCount += 1;
      if (o.status !== 'Cancelled') {
        row.totalSpend += o.subtotal || 0;
      }
    }
    for (const c of consultancyBookings) {
      const row = upsert(c.phone, c.email, c.customerName, c.address, c.pinCode, c.createdAt);
      row.consultancyCount += 1;
    }
    for (const s of swatchRequests) {
      const row = upsert(s.phone, s.email, s.customerName, s.address, undefined, s.createdAt);
      row.swatchCount += 1;
    }

    const q = custSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.pinCode.includes(q) ||
          c.address.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
  }, [customerRequests, orders, consultancyBookings, swatchRequests, custSearch]);

  const handleExportCatalogueCsv = () => {
    downloadCsv(
      `alfy-catalogue-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'sku',
        'name',
        'pricePerMetre',
        'sellingUnit',
        'widthCm',
        'gsm',
        'material',
        'fabricCategory',
        'technique',
        'pattern',
        'opacity',
        'use',
        'weave',
        'collectionName',
        'swatchAvailable',
        'available',
        'photoUrl',
      ],
      fabrics.map((f) => [
        f.sku,
        f.name,
        f.pricePerMetre,
        f.sellingUnit ?? 'metre',
        f.widthCm,
        f.gsm,
        f.material,
        getFabricCategory(f),
        getFabricTechnique(f),
        getFabricPattern(f),
        f.opacity,
        f.use,
        f.weave,
        f.collectionName ?? '',
        f.swatchAvailable !== false ? 'true' : 'false',
        isFabricAvailable(f) ? 'true' : 'false',
        f.photoUrl ?? '',
      ])
    );
    showFlash('Exported live fabric catalogue CSV.');
  };

  const handleImportCatalogueCsv = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const rawLines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length < 2) {
      showFlash('CSV must contain a header row and at least one fabric row.');
      return;
    }

    const parseLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headers = parseLine(rawLines[0]).map((h) => h.toLowerCase());
    let updatedCount = 0;
    let createdCount = 0;

    for (let idx = 1; idx < rawLines.length; idx++) {
      const cols = parseLine(rawLines[idx]);
      const rec: Record<string, string> = {};
      headers.forEach((h, i) => {
        rec[h] = cols[i] ?? '';
      });
      const skuVal = rec['sku']?.trim();
      const nameVal = rec['name']?.trim();
      if (!skuVal && !nameVal) continue;

      const existing = fabrics.find(
        (f) =>
          (skuVal && f.sku.toLowerCase() === skuVal.toLowerCase()) ||
          (nameVal && f.name.toLowerCase() === nameVal.toLowerCase())
      );

      const priceNum = parseInt(rec['pricepermetre'] || rec['price'] || '', 10);
      const widthNum = parseInt(rec['widthcm'] || rec['width'] || '', 10);
      const gsmNum = parseInt(rec['gsm'] || '', 10);

      if (existing) {
        const patch: Partial<FabricOverride> = {};
        if (nameVal) patch.name = nameVal;
        if (!Number.isNaN(priceNum) && priceNum >= 50) patch.pricePerMetre = priceNum;
        if (!Number.isNaN(widthNum) && widthNum >= 50) patch.widthCm = widthNum;
        if (!Number.isNaN(gsmNum) && gsmNum >= 20) patch.gsm = gsmNum;
        if (rec['fabriccategory'] || rec['category']) {
          patch.fabricCategory = rec['fabriccategory'] || rec['category'];
        }
        if (rec['technique']) patch.technique = rec['technique'];
        if (rec['pattern']) patch.pattern = rec['pattern'];
        if (rec['collectionname']) patch.collectionName = rec['collectionname'];
        if (rec['photourl']) patch.photoUrl = rec['photourl'];
        if (rec['available']) patch.available = rec['available'].toLowerCase() !== 'false';
        if (rec['swatchavailable']) {
          patch.swatchAvailable = rec['swatchavailable'].toLowerCase() !== 'false';
        }
        await onUpdateFabricMeta(existing.id, patch);
        updatedCount++;
      } else if (nameVal) {
        const mat = (rec['material'] as MaterialType) || 'linen';
        const op = (rec['opacity'] as OpacityLevel) || 'light-filtering';
        const useVal = (rec['use'] as UseType) || 'curtains';
        const weaveVal = (rec['weave'] as WeavePattern) || 'linen-slub';
        const slug =
          nameVal.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') +
          '-' +
          Date.now().toString(36).slice(-4);
        await onAddCustomFabric({
          id: slug,
          sku: skuVal || `AF-CSV-${idx}`,
          name: nameVal,
          tagline: `ALFY Studio · ${nameVal}`,
          pricePerMetre: !Number.isNaN(priceNum) && priceNum >= 50 ? priceNum : 1200,
          widthCm: !Number.isNaN(widthNum) && widthNum >= 50 ? widthNum : 140,
          gsm: !Number.isNaN(gsmNum) && gsmNum >= 20 ? gsmNum : 260,
          composition: MATERIAL_LABELS[mat] ?? 'Blended Textile',
          material: mat in MATERIAL_LABELS ? mat : 'linen',
          opacity: ['sheer', 'light-filtering', 'dimout', 'blackout'].includes(op)
            ? op
            : 'light-filtering',
          use: ['curtains', 'upholstery', 'both'].includes(useVal) ? useVal : 'curtains',
          colourFamily: 'neutral',
          weave: weaveVal,
          drapeStyle: op === 'sheer' ? 'airy' : 'fluid',
          easyCare: true,
          stockStatus: 'in-stock',
          rooms: ['living', 'bedroom'],
          careNote: 'Gentle clean recommended.',
          description: `Imported via catalogue CSV.`,
          variants: [
            {
              id: 'primary',
              name: 'Studio Neutral',
              hex: '#CBBFA8',
              accentHex: '#928978',
              colourFamily: 'neutral',
              stockMetres: 40,
            },
          ],
          fabricCategory: rec['fabriccategory'] || rec['category'] || 'linen',
          technique: rec['technique'] || 'plain',
          pattern: rec['pattern'] || 'plain',
          applications: [useVal === 'upholstery' ? 'upholstery' : 'curtains'],
          collectionName: rec['collectionname'] || undefined,
          available: rec['available'] ? rec['available'].toLowerCase() !== 'false' : true,
          swatchAvailable: rec['swatchavailable']
            ? rec['swatchavailable'].toLowerCase() !== 'false'
            : true,
          photoUrl: rec['photourl'] || undefined,
        });
        createdCount++;
      }
    }
    showFlash(`CSV import complete: ${updatedCount} updated, ${createdCount} added.`);
  };

  const visibleRequests = useMemo(() => {
    const q = reqSearch.trim().toLowerCase();
    const now = Date.now();
    const todayStr = new Date().toISOString().slice(0, 10);

    return customerRequests.filter((r) => {
      if (reqCategory !== 'All' && r.category !== reqCategory) return false;
      if (reqStatus !== 'All' && r.status !== reqStatus) return false;

      if (reqSpecificDate) {
        const reqDay = r.createdAt ? r.createdAt.slice(0, 10) : '';
        if (reqDay !== reqSpecificDate) return false;
      } else if (reqDateRange !== 'all') {
        const createdMs = Date.parse(r.createdAt || '');
        if (Number.isNaN(createdMs)) return false;
        if (reqDateRange === 'today') {
          if (r.createdAt.slice(0, 10) !== todayStr) return false;
        } else if (reqDateRange === '7d') {
          if (now - createdMs > 7 * 24 * 60 * 60 * 1000) return false;
        } else if (reqDateRange === '30d') {
          if (now - createdMs > 30 * 24 * 60 * 60 * 1000) return false;
        }
      }

      if (!q) return true;
      return [
        r.requestCode,
        r.customerName,
        r.phone,
        r.email ?? '',
        r.fabricName ?? '',
        r.fabricSku ?? '',
        r.category,
        r.intendedApplication ?? '',
        r.message ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [customerRequests, reqCategory, reqStatus, reqDateRange, reqSpecificDate, reqSearch]);

  const visibleSwatches = useMemo(() => {
    const q = swatchSearch.trim().toLowerCase();
    return swatchRequests.filter((s) => {
      if (swatchFilter !== 'All' && s.status !== swatchFilter) return false;
      if (!q) return true;
      return [
        s.reference,
        s.customerName,
        s.phone,
        s.address,
        ...s.items.map((i) => `${i.fabricName} ${i.variantName}`),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [swatchRequests, swatchFilter, swatchSearch]);

  const visibleBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingFilter !== 'All' && b.status !== bookingFilter) return false;
      if (!q) return true;
      return [b.reference, b.customerName, b.phone, b.address]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, bookingFilter, bookingSearch]);

  const visibleInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return fabrics.filter((f) => {
      if (invMaterial !== 'all' && f.material !== invMaterial) return false;
      if (invStockMode === 'low' && !f.variants.some((v) => v.stockMetres < 15)) {
        return false;
      }
      if (invStockMode === 'unavailable' && isFabricAvailable(f)) {
        return false;
      }
      if (invStockMode === 'custom' && !customFabricIds.has(f.id)) return false;
      if (!q) return true;
      return [
        f.name,
        f.sku,
        f.tagline,
        getFabricCategory(f),
        getFabricTechnique(f),
        getFabricPattern(f),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [fabrics, invSearch, invMaterial, invStockMode, customFabricIds]);

  const handleManualSwatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsError(null);
    if (msName.trim().length < 2) {
      setMsError('Enter the customer name.');
      return;
    }
    if (!isValidIndianMobile(msPhone)) {
      setMsError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (msAddress.trim().length < 8) {
      setMsError('Enter the postal address.');
      return;
    }
    const fab = fabrics.find((f) => f.id === msFabricId) ?? fabrics[0];
    await onCreateManualSwatch({
      customerName: msName.trim(),
      phone: normalizeIndianMobile(msPhone),
      address: msAddress.trim(),
      fabricId: fab.id,
      variantName: fab.variants[0].name,
      consideredMetres: Math.max(0, parseInt(msMetres, 10) || 0),
      room: msRoom.trim() || 'Living Room',
      notes: msNotes.trim(),
    });
    setMsName('');
    setMsPhone('');
    setMsAddress('');
    setMsNotes('');
    setShowNewSwatchForm(false);
    showFlash('Manual swatch request logged.');
  };

  const handleManualBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMbError(null);
    if (mbName.trim().length < 2) {
      setMbError('Enter the customer name.');
      return;
    }
    if (!isValidIndianMobile(mbPhone)) {
      setMbError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (mbAddress.trim().length < 8) {
      setMbError('Enter the full address.');
      return;
    }
    await onCreateManualBooking({
      customerName: mbName.trim(),
      phone: normalizeIndianMobile(mbPhone),
      address: mbAddress.trim(),
      preferredDate: mbDate,
      timeSlot: mbSlot,
      roomName: mbRoom.trim() || 'Living Room',
      roomDetail: mbDetail.trim(),
      assignedTo: '',
      notes: mbNotes.trim(),
    });
    setMbName('');
    setMbPhone('');
    setMbAddress('');
    setMbDetail('');
    setMbNotes('');
    setShowNewBookingForm(false);
    showFlash('Legacy booking logged.');
  };

  const handleAddFabricSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNfError(null);
    if (nfName.trim().length < 2) {
      setNfError('Enter a fabric name.');
      return;
    }
    const price = Math.max(100, parseInt(nfPrice, 10) || 0);
    const width = Math.max(100, parseInt(nfWidth, 10) || 140);
    const gsm = Math.max(40, parseInt(nfGsm, 10) || 250);
    const stock = Math.max(0, parseInt(nfStock, 10) || 0);
    const slug =
      nfName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      Date.now().toString(36).slice(-4);
    const sku =
      nfSku.trim().toUpperCase() ||
      `AF-${nfMaterial.slice(0, 2).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

    const newFabric: Fabric = {
      id: slug,
      sku,
      name: nfName.trim(),
      tagline: `${nfBrand.trim() || 'ALFY Curated'} · ${OPACITY_LABELS[nfOpacity]} ${MATERIAL_LABELS[nfMaterial].toLowerCase()}`,
      pricePerMetre: price,
      widthCm: width,
      gsm,
      composition: nfComp.trim() || MATERIAL_LABELS[nfMaterial],
      material: nfMaterial,
      opacity: nfOpacity,
      use: nfUse,
      colourFamily: nfColourFamily,
      weave: nfWeave,
      drapeStyle:
        nfOpacity === 'sheer'
          ? 'airy'
          : nfUse === 'upholstery'
            ? 'structured'
            : 'fluid',
      easyCare: nfEasyCare,
      martindale: nfUse === 'curtains' ? undefined : 55000,
      stockStatus:
        stock === 0 ? 'made-to-order' : stock < 15 ? 'low-stock' : 'in-stock',
      rooms: ['living', 'bedroom'],
      careNote: nfEasyCare
        ? 'Gentle cold wash or wipe clean with mild soap.'
        : 'Dry clean recommended.',
      description: `Added from ALFY HOMES staff console. ${width} cm width, ${gsm} gsm.`,
      variants: [
        {
          id: 'primary',
          name: nfShadeName.trim() || 'Signature Shade',
          hex: nfHex,
          accentHex: darkenHex(nfHex, 0.72),
          colourFamily: nfColourFamily,
          stockMetres: stock,
        },
      ],
      fabricCategory: nfCategory,
      technique: nfTechnique,
      pattern: nfPattern,
      applications: nfApps.length > 0 ? nfApps : ['curtains'],
      usageIntensity: nfIntensity,
      sheerPrivacyVerified: nfSheerPrivacy,
      available: stock > 0,
      photoUrl: nfPhotoUrl.trim() || undefined,
      finderTags: nfTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    await onAddCustomFabric(newFabric);
    setNfName('');
    setNfSku('');
    setNfPhotoUrl('');
    setNfTags('');
    setShowAddFabric(false);
    showFlash(`“${newFabric.name}” published to live catalogue.`);
  };

  // ─────────────────────── STAFF RBAC GATEWAY ───────────────────────
  if (!currentStaff) {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 pt-14 sm:pt-24 pb-12">
        <div className="bg-white border border-[#EAEAEA] p-7 sm:p-9 shadow-[0_14px_40px_rgba(0,0,0,0.06)] text-center space-y-5">
          <div className="flex justify-center">
            <BrandLogo tone="dark" variant="full" decorative className="h-24 w-auto" />
          </div>

          <div>
            <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#888888]">
              Authorised Personnel Only
            </p>
            <h1 className="font-serif text-3xl font-normal text-[#111111] mt-1">
              Staff Operations Portal
            </h1>
          </div>

          {authLoading ? (
            <p className="text-xs text-[#555555] py-4">
              Verifying staff authorisation...
            </p>
          ) : staffSession.status === 'unauthorized' ? (
            <div className="p-4 bg-[#F9EDED] border border-[#E6C5C5] text-xs text-[#8A2C2C] space-y-2 text-left">
              <p className="font-medium">Access Not Authorised</p>
              <p>
                Signed in as <span className="font-mono">{staffSession.email}</span>,
                which is not listed as an invited staff account. Contact an
                administrator to invite this Google email.
              </p>
            </div>
          ) : staffSession.status === 'deactivated' ? (
            <div className="p-4 bg-[#F9EDED] border border-[#E6C5C5] text-xs text-[#8A2C2C] space-y-2 text-left">
              <p className="font-medium">Staff Account Deactivated</p>
              <p>
                Access for <span className="font-mono">{staffSession.member.email}</span>{' '}
                has been disabled by an administrator.
              </p>
            </div>
          ) : staffSession.status === 'unverified_email' ? (
            <div className="p-4 bg-[#F9EDED] border border-[#E6C5C5] text-xs text-[#8A2C2C]">
              Please verify your Google account email address to enter.
            </div>
          ) : (
            <p className="text-xs text-[#555555] leading-relaxed">
              Sign in with your authorised Google work account to manage
              customer requests, consultancy visits, swatches, orders, and live
              catalogue stock.
            </p>
          )}

          {authError && (
            <p className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2">
              {authError}
            </p>
          )}

          <div className="space-y-2.5">
            {staffSession.status === 'unauthenticated' ? (
              <button
                type="button"
                onClick={() => {
                  void onGoogleSignIn();
                }}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#000000] hover:bg-[#111111] text-white py-3.5 text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Sign in with Staff Google Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void onLogout();
                }}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#EAEAEA] hover:border-[#000000] py-3 text-xs font-medium text-[#111111] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out &amp; switch Google account</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const canEditCatalogue =
    currentStaff.role === 'ADMIN' || currentStaff.canUpdateCatalogue;

  const NAV_ITEMS: {
    id: StaffTab;
    label: string;
    count?: number;
    highlight?: number;
    Icon: typeof Inbox;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      highlight: kpis.newRequests,
      Icon: Layers,
    },
    {
      id: 'inbox',
      label: 'Requests Inbox',
      count: customerRequests.length,
      highlight: kpis.newRequests,
      Icon: Inbox,
    },
    {
      id: 'consultancy',
      label: 'Consultancy Visits',
      count: consultancyBookings.length,
      highlight: consultancyBookings.filter((b) => b.status === 'New').length,
      Icon: Calendar,
    },
    {
      id: 'coverage',
      label: 'PIN & Slot Rules',
      Icon: MapPin,
    },
    {
      id: 'orders',
      label: 'Room Orders',
      count: orders.length,
      highlight: orders.filter((o) => o.status === 'Placed').length,
      Icon: ShoppingBag,
    },
    {
      id: 'swatches',
      label: 'Swatches Queue',
      count: swatchRequests.length,
      highlight: swatchRequests.filter((s) => s.status === 'New').length,
      Icon: Package,
    },
    {
      id: 'customers',
      label: 'Customers',
      count: customersDirectory.length,
      Icon: Users,
    },
    {
      id: 'bookings',
      label: 'Legacy Bookings',
      count: bookings.length,
      Icon: Calendar,
    },
    {
      id: 'inventory',
      label: 'Inventory',
      count: fabrics.length,
      highlight: kpis.lowStockVariants.length,
      Icon: Layers,
    },
    {
      id: 'taxonomy',
      label: 'Finder Rules',
      count: taxonomy.fabricTypes.filter((t) => t.enabled).length,
      Icon: SlidersHorizontal,
    },
    {
      id: 'hero',
      label: 'Hero & Editorial',
      Icon: Layers,
    },
    ...(currentStaff.role === 'ADMIN'
      ? [
          {
            id: 'team' as StaffTab,
            label: 'Team & Audit',
            count: staffMembers.length,
            Icon: Users,
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-12">
      {/* Compact studio header banner */}
      <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#111111] border border-[#EAEAEA] mb-6">
        {STUDIO_REEL.map((item, idx) => (
          <img
            key={item.label}
            src={item.src}
            alt={item.label}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
              idx === reelIdx
                ? 'opacity-100 animate-cover-zoom'
                : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20"
        />
        <div className="relative z-10 h-full p-4 sm:p-6 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-mono tracking-[0.12em] uppercase text-white/85">
              {currentStaff.displayName} · {currentStaff.role} ·{' '}
              {currentStaff.email}
            </p>
            <button
              type="button"
              onClick={() => {
                void onLogout();
              }}
              className="inline-flex items-center gap-1.5 border border-white/40 hover:border-white bg-black/40 px-3 py-1.5 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3 h-3" />
              <span>Sign out</span>
            </button>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl sm:text-4xl font-normal text-white leading-tight">
                ALFY HOMES Operations Console
              </h1>
              <p className="text-xs text-white/85 mt-0.5">
                {STUDIO_REEL[reelIdx].label}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous"
                onClick={() =>
                  setReelIdx(
                    (prev) => (prev - 1 + STUDIO_REEL.length) % STUDIO_REEL.length
                  )
                }
                className="w-6 h-6 inline-flex items-center justify-center border border-white/30 bg-black/30 text-white cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={() =>
                  setReelIdx((prev) => (prev + 1) % STUDIO_REEL.length)
                }
                className="w-6 h-6 inline-flex items-center justify-center border border-white/30 bg-black/30 text-white cursor-pointer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Transient Flash Notice */}
      {bannerNotice && (
        <div className="mb-5 bg-[#FAFAFA] border border-[#000000]/30 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#111111]">
          <span className="inline-flex items-center gap-2">
            <Check className="w-3.5 h-3.5" />
            {bannerNotice}
          </span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-[#555555] hover:text-[#111111] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <nav
            aria-label="Staff dashboard sections"
            className="flex lg:flex-col overflow-x-auto border-b lg:border-b-0 lg:border border-[#EAEAEA] lg:bg-white"
          >
            {NAV_ITEMS.map(({ id, label, count, highlight, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-between gap-2.5 px-4 py-3 text-xs whitespace-nowrap shrink-0 lg:border-b lg:last:border-b-0 border-[#EAEAEA] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#000000] text-white font-medium'
                      : 'text-[#555555] hover:text-[#111111] hover:bg-[#FAFAFA]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                    <span>{label}</span>
                  </span>
                  {count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums opacity-85">
                      {count}
                      {highlight && highlight > 0 ? ` (${highlight})` : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* ─────────────────────── OVERVIEW TAB ─────────────────────── */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h2 className="font-serif text-2xl font-normal text-[#111111] mb-3">
                  Live Customer Request Summary
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-l border-[#EAEAEA] bg-white">
                  {[
                    { label: 'Total customer requests', val: kpis.totalRequests },
                    { label: 'New requests', val: kpis.newRequests },
                    { label: 'Requests in progress', val: kpis.inProgressRequests },
                    { label: 'Pending customer responses', val: kpis.waitingRequests },
                    { label: 'Completed requests', val: kpis.completedRequests },
                    { label: 'Cancelled requests', val: kpis.cancelledRequests },
                  ].map((card) => (
                    <div
                      key={card.label}
                      className="border-r border-b border-[#EAEAEA] p-4"
                    >
                      <p className="text-[11px] text-[#888888]">{card.label}</p>
                      <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#111111]">
                        {card.val}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="font-serif text-xl font-normal text-[#111111] mb-3">
                  Live Operational Pipelines
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-l border-[#EAEAEA] bg-white">
                  <button
                    type="button"
                    onClick={() => setActiveTab('consultancy')}
                    className="border-r border-b border-[#EAEAEA] p-4 text-left hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <p className="text-[11px] text-[#888888]">
                      Active Consultancy Visits
                    </p>
                    <p className="mt-1 font-mono text-2xl text-[#111111]">
                      {kpis.openConsultancies}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="border-r border-b border-[#EAEAEA] p-4 text-left hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <p className="text-[11px] text-[#888888]">
                      Open Room Orders
                    </p>
                    <p className="mt-1 font-mono text-2xl text-[#111111]">
                      {kpis.activeOrders}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('swatches')}
                    className="border-r border-b border-[#EAEAEA] p-4 text-left hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <p className="text-[11px] text-[#888888]">
                      Open Swatch Packs
                    </p>
                    <p className="mt-1 font-mono text-2xl text-[#111111]">
                      {kpis.openSwatches}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('inventory')}
                    className="border-r border-b border-[#EAEAEA] p-4 text-left hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <p className="text-[11px] text-[#888888]">
                      Low-Stock Shades (&lt;15m)
                    </p>
                    <p className="mt-1 font-mono text-2xl text-[#111111]">
                      {kpis.lowStockVariants.length}
                    </p>
                  </button>
                </div>
              </div>

              {/* Latest New Requests Quick Queue */}
              <section>
                <div className="flex items-baseline justify-between pb-3 border-b border-[#EAEAEA]">
                  <h3 className="font-serif text-xl text-[#111111]">
                    Latest New Enquiries &amp; Bookings
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('inbox')}
                    className="text-xs underline underline-offset-4 text-[#111111] cursor-pointer"
                  >
                    Open full inbox &rarr;
                  </button>
                </div>

                {customerRequests.filter((r) => r.status === 'New').length ===
                0 ? (
                  <p className="p-6 bg-white border border-t-0 border-[#EAEAEA] text-xs text-[#555555]">
                    All incoming customer enquiries have been triaged.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EAEAEA] border border-t-0 border-[#EAEAEA] bg-white">
                    {customerRequests
                      .filter((r) => r.status === 'New')
                      .slice(0, 8)
                      .map((req) => (
                        <div
                          key={req.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-mono text-[#888888]">
                              {req.requestCode} · {req.category} ·{' '}
                              {formatShortDate(req.createdAt)}
                            </p>
                            <p className="text-sm font-medium text-[#111111]">
                              {req.customerName}{' '}
                              <span className="font-mono text-xs font-normal text-[#555555]">
                                · {formatIndianMobile(req.phone)}
                              </span>
                            </p>
                            {req.fabricName && (
                              <p className="text-xs text-[#555555] truncate">
                                {req.fabricName}
                                {req.requiredQuantity
                                  ? ` · ${req.requiredQuantity}`
                                  : ''}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="bg-[#000000] text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer shrink-0"
                          >
                            Review &amp; Reply
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </section>

              {/* Admin Reports & Live Export Controls */}
              {currentStaff.role === 'ADMIN' && (
                <section className="bg-white border border-[#EAEAEA] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAEAEA]">
                    <div>
                      <h3 className="font-serif text-xl text-[#111111]">
                        Studio Reports &amp; Live Exports
                      </h3>
                      <p className="text-xs text-[#555555]">
                        Real-time pipeline metrics calculated directly from active enquiries, consultancies, swatch packs, and orders.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            `alfy-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                            [
                              'Request Code',
                              'Date Received',
                              'Customer',
                              'Phone',
                              'Email',
                              'Category',
                              'Fabric',
                              'SKU',
                              'Priority',
                              'Status',
                              'Assigned Staff',
                              'Quoted INR',
                            ],
                            customerRequests.map((r) => [
                              r.requestCode,
                              r.createdAt,
                              r.customerName,
                              r.phone,
                              r.email ?? '',
                              r.category,
                              r.fabricName ?? '',
                              r.fabricSku ?? '',
                              r.priority,
                              r.status,
                              r.assignedStaffName || 'Unassigned',
                              r.quotedAmount ?? '',
                            ])
                          )
                        }
                        className="inline-flex items-center gap-1.5 border border-[#EAEAEA] hover:border-[#000000] bg-[#FAFAFA] px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Requests CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            `alfy-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                            [
                              'Order Code',
                              'Date',
                              'Customer',
                              'Phone',
                              'PIN',
                              'Status',
                              'Subtotal INR',
                            ],
                            orders.map((o) => [
                              o.orderCode,
                              o.createdAt,
                              o.customerName,
                              o.phone,
                              o.pinCode,
                              o.status,
                              o.subtotal,
                            ])
                          )
                        }
                        className="inline-flex items-center gap-1.5 border border-[#EAEAEA] hover:border-[#000000] bg-[#FAFAFA] px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Orders CSV</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA]">
                      <p className="text-[11px] text-[#888888]">
                        Non-Cancelled Order Value
                      </p>
                      <p className="mt-1 font-mono text-xl font-medium text-[#111111]">
                        {formatINR(kpis.orderRevenue)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#555555]">
                        Across {orders.length} total room orders
                      </p>
                    </div>
                    <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA]">
                      <p className="text-[11px] text-[#888888]">
                        Request Completion Rate
                      </p>
                      <p className="mt-1 font-mono text-xl font-medium text-[#111111]">
                        {kpis.completionRate}%
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#555555]">
                        {kpis.completedRequests} completed of {kpis.totalRequests} requests
                      </p>
                    </div>
                    <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA]">
                      <p className="text-[11px] text-[#888888]">
                        Consultancy &amp; Swatch Volume
                      </p>
                      <p className="mt-1 font-mono text-xl font-medium text-[#111111]">
                        {consultancyBookings.length} / {swatchRequests.length}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#555555]">
                        Consultancies / Swatch dispatches
                      </p>
                    </div>
                  </div>

                  {kpis.categoryBreakdown.length > 0 && (
                    <div className="pt-2">
                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#888888] mb-2">
                        Requests by Category
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {kpis.categoryBreakdown.map((item) => (
                          <span
                            key={item.category}
                            className="px-2.5 py-1 bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#111111]"
                          >
                            {item.category}:{' '}
                            <span className="font-mono font-medium">{item.count}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* ─────────────────────── INBOX TAB ─────────────────────── */}
          {activeTab === 'inbox' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[#111111]">
                  Customer Requests Inbox ({visibleRequests.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#888888] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={reqSearch}
                      onChange={(e) => setReqSearch(e.target.value)}
                      placeholder="Search request, client, phone, SKU..."
                      className="bg-white border border-[#EAEAEA] pl-8 pr-3 py-1.5 text-xs text-[#111111]"
                    />
                  </div>
                  <select
                    value={reqCategory}
                    onChange={(e) =>
                      setReqCategory(
                        e.target.value as CustomerRequestCategory | 'All'
                      )
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    {REQUEST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c === 'All' ? 'All Categories' : c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={reqStatus}
                    onChange={(e) =>
                      setReqStatus(
                        e.target.value as CustomerRequestStatus | 'All'
                      )
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    {REQUEST_STATUS_FILTERS.map((s) => (
                      <option key={s} value={s}>
                        {s === 'All' ? 'All Statuses' : s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={reqDateRange}
                    onChange={(e) => {
                      setReqDateRange(
                        e.target.value as 'all' | 'today' | '7d' | '30d'
                      );
                      setReqSpecificDate('');
                    }}
                    aria-label="Filter by date range"
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    <option value="all">All Dates</option>
                    <option value="today">Today</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                  </select>
                  <input
                    type="date"
                    value={reqSpecificDate}
                    onChange={(e) => setReqSpecificDate(e.target.value)}
                    aria-label="Filter by specific date"
                    className="bg-white border border-[#EAEAEA] px-2 py-1.5 text-xs font-mono text-[#111111]"
                  />
                  {(reqSearch ||
                    reqCategory !== 'All' ||
                    reqStatus !== 'All' ||
                    reqDateRange !== 'all' ||
                    reqSpecificDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setReqSearch('');
                        setReqCategory('All');
                        setReqStatus('All');
                        setReqDateRange('all');
                        setReqSpecificDate('');
                      }}
                      className="px-2.5 py-1.5 border border-[#EAEAEA] hover:border-[#000000] text-xs text-[#555555] hover:text-[#111111] cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#EAEAEA] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] text-[#555555]">
                      <th className="p-3 font-medium">Request ID</th>
                      <th className="p-3 font-medium">Customer &amp; Contact</th>
                      <th className="p-3 font-medium">Category</th>
                      <th className="p-3 font-medium">Fabric / Product</th>
                      <th className="p-3 font-medium">Date Received</th>
                      <th className="p-3 font-medium">Priority</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Assigned</th>
                      <th className="p-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {visibleRequests.length === 0 ? (
                      <tr>
                        <td
                          colSpan={9}
                          className="p-8 text-center text-xs text-[#555555]"
                        >
                          No customer requests match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      visibleRequests.map((req) => (
                        <tr
                          key={req.id}
                          className="hover:bg-[#FAFAFA] transition-colors"
                        >
                          <td className="p-3 font-mono text-[#111111] whitespace-nowrap">
                            {req.requestCode}
                          </td>
                          <td className="p-3">
                            <span className="font-medium text-[#111111] block">
                              {req.customerName}
                            </span>
                            <span className="font-mono text-[11px] text-[#555555] block">
                              +91 {req.phone}
                            </span>
                            {req.email && (
                              <span className="text-[11px] text-[#888888] block truncate max-w-[180px]">
                                {req.email}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-[#111111] whitespace-nowrap">
                            {req.category}
                          </td>
                          <td className="p-3 text-[#555555] max-w-[200px]">
                            <span className="block truncate text-[#111111]">
                              {req.fabricName || req.intendedApplication || '—'}
                            </span>
                            {req.fabricSku && (
                              <span className="font-mono text-[10.5px] text-[#888888] block">
                                {req.fabricSku}
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-mono text-[11px] text-[#555555] whitespace-nowrap">
                            {formatShortDate(req.createdAt)}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 text-[11px] font-mono border ${
                                req.priority === 'Urgent' || req.priority === 'High'
                                  ? 'bg-[#000000] text-white border-[#000000]'
                                  : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA]'
                              }`}
                            >
                              {req.priority}
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 text-[11px] font-mono border border-[#EAEAEA] bg-[#FAFAFA] text-[#111111]">
                              {req.status}
                            </span>
                          </td>
                          <td className="p-3 text-[#555555] whitespace-nowrap">
                            {req.assignedStaffName || 'Unassigned'}
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              className="bg-[#000000] text-white px-3 py-1 text-[11px] font-medium cursor-pointer"
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─────────────────────── CONSULTANCY VISITS ─────────────────────── */}
          {activeTab === 'consultancy' && (
            <StaffConsultancyPanel
              bookings={consultancyBookings}
              currentStaff={currentStaff}
              staffMembers={staffMembers}
              onFlash={showFlash}
            />
          )}

          {/* ─────────────────────── COVERAGE & SLOTS ─────────────────────── */}
          {activeTab === 'coverage' && (
            <StaffCoveragePanel
              config={consultancyConfig}
              bookedSlots={bookedSlots}
              currentStaff={currentStaff}
              onFlash={showFlash}
            />
          )}

          {/* ─────────────────────── ROOM ORDERS ─────────────────────── */}
          {activeTab === 'orders' && (
            <StaffOrdersPanel
              orders={orders}
              currentStaff={currentStaff}
              staffMembers={staffMembers}
              onFlash={showFlash}
            />
          )}

          {/* ─────────────────────── SWATCHES TAB ─────────────────────── */}
          {activeTab === 'swatches' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[#111111]">
                  Swatch Dispatch Queue ({visibleSwatches.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={swatchSearch}
                    onChange={(e) => setSwatchSearch(e.target.value)}
                    placeholder="Search swatch orders..."
                    className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                  />
                  <select
                    value={swatchFilter}
                    onChange={(e) =>
                      setSwatchFilter(e.target.value as SwatchStatus | 'All')
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    <option value="All">All Statuses</option>
                    {SWATCH_PIPELINE.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `alfy-swatches-${new Date().toISOString().slice(0, 10)}.csv`,
                        [
                          'Reference',
                          'Date',
                          'Customer',
                          'Phone',
                          'Email',
                          'Swatch Count',
                          'Address',
                          'Status',
                          'Payment',
                          'Assigned Staff',
                          'Courier Ref',
                          'Tracking Info',
                        ],
                        visibleSwatches.map((s) => [
                          s.reference,
                          s.createdAt,
                          s.customerName,
                          s.phone,
                          s.email ?? '',
                          s.swatchCount ?? s.items.length,
                          s.address,
                          s.status,
                          s.paymentStatus,
                          s.assignedStaffName || 'Unassigned',
                          s.courierRef ?? '',
                          s.trackingInfo ?? '',
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1 border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewSwatchForm((v) => !v)}
                    className="inline-flex items-center gap-1 bg-[#000000] text-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Log Swatch</span>
                  </button>
                </div>
              </div>

              {showNewSwatchForm && (
                <form
                  onSubmit={handleManualSwatchSubmit}
                  className="bg-[#FAFAFA] border border-[#EAEAEA] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                >
                  <input
                    type="text"
                    value={msName}
                    onChange={(e) => setMsName(e.target.value)}
                    placeholder="Customer Name *"
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <input
                    type="tel"
                    value={msPhone}
                    onChange={(e) => setMsPhone(e.target.value)}
                    placeholder="10-digit Mobile *"
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <select
                    value={msFabricId}
                    onChange={(e) => setMsFabricId(e.target.value)}
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  >
                    {fabrics.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={msAddress}
                    onChange={(e) => setMsAddress(e.target.value)}
                    placeholder="Delivery Address *"
                    className="sm:col-span-2 bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={msRoom}
                      onChange={(e) => setMsRoom(e.target.value)}
                      placeholder="Room"
                      className="w-1/2 bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    />
                    <input
                      type="number"
                      value={msMetres}
                      onChange={(e) => setMsMetres(e.target.value)}
                      placeholder="Metres"
                      className="w-1/2 bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    />
                  </div>
                  {msError && (
                    <p className="sm:col-span-3 text-[#8A2C2C]">{msError}</p>
                  )}
                  <div className="sm:col-span-3 flex gap-2">
                    <button
                      type="submit"
                      className="bg-[#000000] text-white px-4 py-2 font-medium cursor-pointer"
                    >
                      Save Manual Swatch
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {visibleSwatches.map((sw) => {
                  const draft = swatchDrafts[sw.id] ?? {};
                  return (
                    <article
                      key={sw.id}
                      className="bg-white border border-[#EAEAEA] p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-2.5 border-b border-[#EAEAEA]">
                        <div>
                          <p className="font-mono text-[11px] text-[#888888]">
                            {sw.reference} · {formatShortDate(sw.createdAt)} ·{' '}
                            {sw.swatchCount ?? sw.items.length}{' '}
                            {(sw.swatchCount ?? sw.items.length) === 1
                              ? 'swatch'
                              : 'swatches'}
                          </p>
                          <h3 className="text-base font-serif text-[#111111]">
                            {sw.customerName} · +91 {sw.phone}
                            {sw.email ? (
                              <span className="font-sans text-xs font-normal text-[#555555]">
                                {' '}
                                · {sw.email}
                              </span>
                            ) : null}
                          </h3>
                          <p className="text-[#555555]">{sw.address}</p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <select
                            value={sw.status}
                            onChange={async (e) => {
                              await onUpdateSwatch(sw, {
                                status: e.target.value as SwatchStatus,
                              });
                              showFlash(`${sw.reference} updated.`);
                            }}
                            className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                          >
                            {SWATCH_PIPELINE.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <select
                            value={sw.paymentStatus}
                            onChange={async (e) => {
                              await onUpdateSwatch(sw, {
                                paymentStatus: e.target
                                  .value as SwatchPaymentStatus,
                              });
                              showFlash(`${sw.reference} payment updated.`);
                            }}
                            className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                          >
                            <option value="Complimentary">Complimentary</option>
                            <option value="Pending">Pending</option>
                            <option value="Paid">Paid</option>
                          </select>

                          {currentStaff.role === 'ADMIN' && (
                            <select
                              value={sw.assignedStaffUid ?? ''}
                              onChange={async (e) => {
                                const m = staffMembers.find(
                                  (x) => x.uid === e.target.value
                                );
                                await onUpdateSwatch(sw, {
                                  assignedStaffUid: e.target.value,
                                  assignedStaffName: m?.displayName ?? '',
                                });
                                showFlash(`Updated assignee for ${sw.reference}.`);
                              }}
                              aria-label="Assign swatch pack to staff member"
                              className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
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
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {sw.items.map((it, idx) => {
                          const catFab = fabrics.find((f) => f.id === it.fabricId);
                          return (
                            <span
                              key={`${it.fabricId}-${idx}`}
                              className="px-2.5 py-1 bg-[#FAFAFA] border border-[#EAEAEA] text-[#111111]"
                            >
                              {it.fabricName} ({it.variantName}) · {it.room}
                              {catFab ? (
                                <span className="font-mono text-[10.5px] text-[#888888]">
                                  {' '}
                                  · {catFab.sku}
                                </span>
                              ) : null}
                            </span>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={draft.courierRef ?? sw.courierRef ?? ''}
                          onChange={(e) =>
                            setSwatchDrafts((p) => ({
                              ...p,
                              [sw.id]: { ...p[sw.id], courierRef: e.target.value },
                            }))
                          }
                          placeholder="Courier AWB / ref"
                          className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                        />
                        <input
                          type="text"
                          value={draft.trackingInfo ?? sw.trackingInfo ?? ''}
                          onChange={(e) =>
                            setSwatchDrafts((p) => ({
                              ...p,
                              [sw.id]: { ...p[sw.id], trackingInfo: e.target.value },
                            }))
                          }
                          placeholder="Courier name / tracking update"
                          className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                        />
                        <input
                          type="text"
                          value={draft.staffNote ?? sw.staffNote ?? ''}
                          onChange={(e) =>
                            setSwatchDrafts((p) => ({
                              ...p,
                              [sw.id]: { ...p[sw.id], staffNote: e.target.value },
                            }))
                          }
                          placeholder="Internal swatch dispatch note"
                          className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateSwatch(sw, {
                                courierRef:
                                  draft.courierRef ?? sw.courierRef ?? '',
                                trackingInfo:
                                  draft.trackingInfo ?? sw.trackingInfo ?? '',
                                staffNote: draft.staffNote ?? sw.staffNote ?? '',
                              });
                              showFlash(`Saved tracking for ${sw.reference}.`);
                            }}
                            className="bg-[#000000] text-white px-3 py-1.5 font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await onConvertSwatchToBooking(sw);
                              showFlash(
                                `Created measurement ${res.reference} (${res.requestCode}).`
                              );
                            }}
                            className="inline-flex items-center gap-1 border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111] cursor-pointer"
                          >
                            <span>To Visit</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                          {currentStaff.role === 'ADMIN' && (
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteSwatch(sw);
                              }}
                              aria-label="Delete swatch"
                              className="p-1.5 text-[#8A2C2C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ─────────────────────── LEGACY BOOKINGS ─────────────────────── */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl text-[#111111]">
                  Legacy Measurement Bookings ({visibleBookings.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search reference or client..."
                    className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                  />
                  <select
                    value={bookingFilter}
                    onChange={(e) =>
                      setBookingFilter(e.target.value as BookingStatus | 'All')
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    <option value="All">All Statuses</option>
                    {BOOKING_PIPELINE.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowNewBookingForm((v) => !v)}
                    className="bg-[#000000] text-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    + Log Legacy Visit
                  </button>
                </div>
              </div>

              {showNewBookingForm && (
                <form
                  onSubmit={handleManualBookingSubmit}
                  className="bg-[#FAFAFA] border border-[#EAEAEA] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                >
                  <input
                    type="text"
                    value={mbName}
                    onChange={(e) => setMbName(e.target.value)}
                    placeholder="Customer Name *"
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <input
                    type="tel"
                    value={mbPhone}
                    onChange={(e) => setMbPhone(e.target.value)}
                    placeholder="10-digit Mobile *"
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <input
                    type="date"
                    value={mbDate}
                    onChange={(e) => setMbDate(e.target.value)}
                    className="bg-white border border-[#EAEAEA] px-3 py-2 font-mono text-[#111111]"
                  />
                  <input
                    type="text"
                    value={mbAddress}
                    onChange={(e) => setMbAddress(e.target.value)}
                    placeholder="Full Address *"
                    className="sm:col-span-2 bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  <input
                    type="text"
                    value={mbRoom}
                    onChange={(e) => setMbRoom(e.target.value)}
                    placeholder="Room Name"
                    className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                  />
                  {mbError && (
                    <p className="sm:col-span-3 text-[#8A2C2C]">{mbError}</p>
                  )}
                  <button
                    type="submit"
                    className="bg-[#000000] text-white px-4 py-2 font-medium cursor-pointer"
                  >
                    Save Booking
                  </button>
                </form>
              )}

              <div className="space-y-3">
                {visibleBookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="bg-white border border-[#EAEAEA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-mono text-[11px] text-[#888888]">
                        {bk.reference} · {bk.preferredDate} ({bk.timeSlot})
                      </p>
                      <p className="text-sm font-medium text-[#111111]">
                        {bk.customerName} · +91 {bk.phone}
                      </p>
                      <p className="text-[#555555]">
                        {bk.rooms.map((r) => r.name).join(', ')} — {bk.address}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={bk.status}
                        onChange={async (e) => {
                          await onUpdateBooking(bk, {
                            status: e.target.value as BookingStatus,
                          });
                          showFlash(`${bk.reference} updated.`);
                        }}
                        className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1.5 text-[#111111]"
                      >
                        {BOOKING_PIPELINE.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      {currentStaff.role === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteBooking(bk);
                          }}
                          className="p-1.5 text-[#8A2C2C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─────────────────────── INVENTORY TAB ─────────────────────── */}
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              {!canEditCatalogue && (
                <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#555555]">
                  View-only inventory mode. Contact an Admin to grant catalogue
                  edit permission.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search fabric name or SKU..."
                    className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                  />
                  <select
                    value={invMaterial}
                    onChange={(e) =>
                      setInvMaterial(e.target.value as MaterialType | 'all')
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    <option value="all">All Materials</option>
                    {(Object.keys(MATERIAL_LABELS) as MaterialType[]).map(
                      (m) => (
                        <option key={m} value={m}>
                          {MATERIAL_LABELS[m]}
                        </option>
                      )
                    )}
                  </select>
                  <select
                    value={invStockMode}
                    onChange={(e) =>
                      setInvStockMode(
                        e.target.value as
                          | 'all'
                          | 'low'
                          | 'unavailable'
                          | 'custom'
                      )
                    }
                    className="bg-white border border-[#EAEAEA] px-2.5 py-1.5 text-xs text-[#111111]"
                  >
                    <option value="all">All ({fabrics.length})</option>
                    <option value="low">Low Stock (&lt;15m)</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="custom">Staff Added</option>
                  </select>
                </div>

                {canEditCatalogue && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportCatalogueCsv}
                      className="inline-flex items-center gap-1 border border-[#EAEAEA] bg-white hover:border-[#000000] px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                    <label className="inline-flex items-center gap-1 border border-[#EAEAEA] bg-white hover:border-[#000000] px-3 py-1.5 text-xs text-[#111111] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import CSV</span>
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        className="sr-only"
                        onChange={(e) => {
                          void handleImportCatalogueCsv(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowAddFabric((v) => !v)}
                      className="inline-flex items-center gap-1 bg-[#000000] text-white px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add New Fabric</span>
                    </button>
                  </div>
                )}
              </div>

              {showAddFabric && canEditCatalogue && (
                <form
                  onSubmit={handleAddFabricSubmit}
                  className="bg-[#FAFAFA] border border-[#EAEAEA] p-5 space-y-3 text-xs"
                >
                  <h3 className="font-serif text-xl text-[#111111]">
                    Add Fabric to Live Storefront
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="text"
                      value={nfName}
                      onChange={(e) => setNfName(e.target.value)}
                      placeholder="Fabric name *"
                      className="sm:col-span-2 bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                    />
                    <input
                      type="number"
                      value={nfPrice}
                      onChange={(e) => setNfPrice(e.target.value)}
                      placeholder="Price INR/m"
                      className="bg-white border border-[#EAEAEA] px-3 py-2 font-mono text-[#111111]"
                    />
                    <input
                      type="number"
                      value={nfStock}
                      onChange={(e) => setNfStock(e.target.value)}
                      placeholder="Roll stock (m)"
                      className="bg-white border border-[#EAEAEA] px-3 py-2 font-mono text-[#111111]"
                    />
                    <select
                      value={nfMaterial}
                      onChange={(e) => {
                        const mat = e.target.value as MaterialType;
                        setNfMaterial(mat);
                        if (mat !== 'sheer') setNfCategory(mat);
                      }}
                      className="bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    >
                      {(Object.keys(MATERIAL_LABELS) as MaterialType[]).map(
                        (m) => (
                          <option key={m} value={m}>
                            {MATERIAL_LABELS[m]}
                          </option>
                        )
                      )}
                    </select>
                    <select
                      value={nfOpacity}
                      onChange={(e) =>
                        setNfOpacity(e.target.value as OpacityLevel)
                      }
                      className="bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    >
                      <option value="sheer">Sheer</option>
                      <option value="light-filtering">Light-filtering</option>
                      <option value="dimout">Dimout</option>
                      <option value="blackout">Blackout</option>
                    </select>
                    <select
                      value={nfUse}
                      onChange={(e) => setNfUse(e.target.value as UseType)}
                      className="bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    >
                      <option value="curtains">Curtains</option>
                      <option value="upholstery">Upholstery</option>
                      <option value="both">Both</option>
                    </select>
                    <select
                      value={nfWeave}
                      onChange={(e) =>
                        setNfWeave(e.target.value as WeavePattern)
                      }
                      className="bg-white border border-[#EAEAEA] px-2.5 py-2 text-[#111111]"
                    >
                      {WEAVE_OPTIONS.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={nfShadeName}
                      onChange={(e) => setNfShadeName(e.target.value)}
                      placeholder="Primary shade name"
                      className="bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                    />
                    <input
                      type="color"
                      value={nfHex}
                      onChange={(e) => setNfHex(e.target.value)}
                      className="h-9 w-full border border-[#EAEAEA] bg-white p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={nfPhotoUrl}
                      onChange={(e) => setNfPhotoUrl(e.target.value)}
                      placeholder="Photo URL (optional)"
                      className="sm:col-span-2 bg-white border border-[#EAEAEA] px-3 py-2 text-[#111111]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {USAGE_LABELS.map((u) => (
                      <label
                        key={u.id}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={nfApps.includes(u.id)}
                          onChange={(e) =>
                            setNfApps((p) =>
                              e.target.checked
                                ? [...p, u.id]
                                : p.filter((x) => x !== u.id)
                            )
                          }
                        />
                        <span>{u.label}</span>
                      </label>
                    ))}
                  </div>
                  {nfError && <p className="text-[#8A2C2C]">{nfError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="bg-[#000000] text-white px-4 py-2 font-medium cursor-pointer"
                    >
                      Publish Fabric
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddFabric(false)}
                      className="px-3 py-2 text-[#555555] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {visibleInventory.map((f) => {
                  const isCustom = customFabricIds.has(f.id);
                  const isAvail = isFabricAvailable(f);
                  const draftPrice =
                    priceDrafts[f.id] ?? String(f.pricePerMetre);
                  const isEditingMeta = editingMetaId === f.id;

                  return (
                    <div
                      key={f.id}
                      className="bg-white border border-[#EAEAEA] p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#EAEAEA]">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 shrink-0 border border-[#EAEAEA] overflow-hidden">
                            <FabricSwatch
                              hex={f.variants[0].hex}
                              accentHex={f.variants[0].accentHex}
                              weave={f.weave}
                              opacity={f.opacity}
                              view="flat"
                              photoUrl={f.photoUrl}
                              className="w-full h-full"
                              label={f.name}
                            />
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => onInspectFabric(f.id)}
                              className="font-serif text-lg text-[#111111] hover:underline cursor-pointer"
                            >
                              {f.name}
                            </button>
                            <p className="font-mono text-[11px] text-[#888888]">
                              {f.sku} · {MATERIAL_LABELS[f.material]} ·{' '}
                              {getFabricCategory(f)} / {getFabricTechnique(f)} /{' '}
                              {getFabricPattern(f)}
                            </p>
                          </div>
                        </div>

                        {canEditCatalogue && (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="number"
                              min="100"
                              value={draftPrice}
                              onChange={(e) =>
                                setPriceDrafts((p) => ({
                                  ...p,
                                  [f.id]: e.target.value,
                                }))
                              }
                              className="w-20 bg-[#FAFAFA] border border-[#EAEAEA] px-2 py-1 font-mono text-[#111111]"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const val = Math.max(
                                  100,
                                  parseInt(draftPrice, 10) || f.pricePerMetre
                                );
                                await onUpdateFabricPrice(f.id, val);
                                showFlash(`Updated price for ${f.name}.`);
                              }}
                              className="border border-[#EAEAEA] hover:border-[#000000] px-2.5 py-1 cursor-pointer"
                            >
                              Save ₹
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateFabricMeta(f.id, {
                                  available: !isAvail,
                                });
                                showFlash(
                                  `${f.name} marked ${!isAvail ? 'available' : 'unavailable'}.`
                                );
                              }}
                              className={`px-2.5 py-1 border cursor-pointer ${
                                isAvail
                                  ? 'bg-white border-[#000000] text-[#111111]'
                                  : 'bg-[#8A2C2C] border-[#8A2C2C] text-white'
                              }`}
                            >
                              {isAvail ? 'Available' : 'Unavailable'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMetaId(isEditingMeta ? null : f.id)
                              }
                              className="px-2.5 py-1 border border-[#EAEAEA] cursor-pointer"
                            >
                              Rules / Photo
                            </button>
                            <button
                              type="button"
                              onClick={() => setFullEditFabric(f)}
                              className="px-2.5 py-1 border border-[#000000] bg-[#FAFAFA] hover:bg-[#000000] hover:text-white transition-colors cursor-pointer"
                            >
                              Full Edit
                            </button>
                            {isCustom && (
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteCustomFabric(f.id, f.name);
                                }}
                                className="p-1 text-[#8A2C2C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditingMeta && canEditCatalogue && (
                        <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <select
                            value={getFabricCategory(f)}
                            onChange={(e) => {
                              void onUpdateFabricMeta(f.id, {
                                fabricCategory: e.target.value,
                              });
                            }}
                            className="bg-white border border-[#EAEAEA] px-2 py-1.5 text-[#111111]"
                          >
                            {taxonomy.fabricTypes.map((ft) => (
                              <option key={ft.id} value={ft.id}>
                                {ft.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={getFabricTechnique(f)}
                            onChange={(e) => {
                              void onUpdateFabricMeta(f.id, {
                                technique: e.target.value,
                              });
                            }}
                            className="bg-white border border-[#EAEAEA] px-2 py-1.5 text-[#111111]"
                          >
                            {taxonomy.techniques.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#EAEAEA] bg-white cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                try {
                                  const compressed = await compressImageFileToDataUrl(file);
                                  await onUpdateFabricMeta(f.id, {
                                    photoUrl: compressed,
                                  });
                                  showFlash(`Updated compressed photo for ${f.name}.`);
                                } catch (err) {
                                  showFlash(
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to upload photo.'
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {f.variants.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-2 bg-[#FAFAFA] px-3 py-1.5"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="w-3.5 h-3.5 border border-black/20"
                                style={{ backgroundColor: v.hex }}
                              />
                              <span>{v.name}</span>
                            </span>
                            <div className="inline-flex items-center gap-1.5 font-mono">
                              {canEditCatalogue && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onUpdateVariantStock(
                                      f.id,
                                      v.id,
                                      Math.max(0, v.stockMetres - 5)
                                    );
                                  }}
                                  className="px-1.5 border border-[#EAEAEA] bg-white cursor-pointer"
                                >
                                  -5
                                </button>
                              )}
                              <span>{v.stockMetres} m</span>
                              {canEditCatalogue && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onUpdateVariantStock(
                                      f.id,
                                      v.id,
                                      v.stockMetres + 5
                                    );
                                  }}
                                  className="px-1.5 border border-[#EAEAEA] bg-white cursor-pointer"
                                >
                                  +5
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ─────────────────────── FINDER TAXONOMY TAB ─────────────────────── */}
          {activeTab === 'taxonomy' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAEAEA]">
                <div>
                  <h2 className="font-serif text-2xl text-[#111111]">
                    Fabric Finder Taxonomy &amp; Rules
                  </h2>
                  <p className="text-xs text-[#555555]">
                    Configure visible fabric categories, finish rules &amp;
                    patterns shown in the Fabric Finder.
                  </p>
                </div>
                {canEditCatalogue && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetTaxonomy();
                      showFlash('Finder taxonomy reset to curated defaults.');
                    }}
                    className="border border-[#EAEAEA] bg-white px-3.5 py-1.5 text-xs text-[#111111] cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {taxonomy.fabricTypes.map((ft) => (
                  <div
                    key={ft.id}
                    className="bg-white border border-[#EAEAEA] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-base text-[#111111]">
                        {ft.label}
                      </span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEditCatalogue}
                          checked={ft.enabled}
                          onChange={(e) => {
                            const nextTypes = taxonomy.fabricTypes.map((item) =>
                              item.id === ft.id
                                ? { ...item, enabled: e.target.checked }
                                : item
                            );
                            void onSaveTaxonomy({
                              ...taxonomy,
                              fabricTypes: nextTypes,
                            });
                          }}
                        />
                        <span>{ft.enabled ? 'Visible' : 'Hidden'}</span>
                      </label>
                    </div>
                    <p className="text-[#555555]">{ft.explanation}</p>
                  </div>
                ))}
              </div>

              {canEditCatalogue && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newTypeLabel.trim()) return;
                      const id = newTypeLabel
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-');
                      await onSaveTaxonomy({
                        ...taxonomy,
                        fabricTypes: [
                          ...taxonomy.fabricTypes,
                          {
                            id,
                            label: newTypeLabel.trim(),
                            explanation:
                              newTypeExp.trim() ||
                              `A curated ${newTypeLabel.trim()} textile.`,
                            photoUrl: MEDIA_ASSETS.spaceLiving,
                            enabled: true,
                          },
                        ],
                      });
                      setNewTypeLabel('');
                      setNewTypeExp('');
                      showFlash('Added Finder fabric type.');
                    }}
                    className="bg-[#FAFAFA] border border-[#EAEAEA] p-4 space-y-2"
                  >
                    <p className="font-medium text-[#111111]">
                      Add Fabric Category
                    </p>
                    <input
                      type="text"
                      value={newTypeLabel}
                      onChange={(e) => setNewTypeLabel(e.target.value)}
                      placeholder="Category name"
                      className="w-full bg-white border border-[#EAEAEA] px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={newTypeExp}
                      onChange={(e) => setNewTypeExp(e.target.value)}
                      placeholder="What is this? explanation"
                      className="w-full bg-white border border-[#EAEAEA] px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="bg-[#000000] text-white px-3.5 py-1.5 font-medium cursor-pointer"
                    >
                      + Add Category
                    </button>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newPatLabel.trim()) return;
                      const id = newPatLabel
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-');
                      await onSaveTaxonomy({
                        ...taxonomy,
                        patterns: [
                          ...taxonomy.patterns,
                          {
                            id,
                            label: newPatLabel.trim(),
                            techniques: newPatTechs,
                          },
                        ],
                      });
                      setNewPatLabel('');
                      showFlash('Added Finder pattern.');
                    }}
                    className="bg-[#FAFAFA] border border-[#EAEAEA] p-4 space-y-2"
                  >
                    <p className="font-medium text-[#111111]">Add Pattern</p>
                    <input
                      type="text"
                      value={newPatLabel}
                      onChange={(e) => setNewPatLabel(e.target.value)}
                      placeholder="Pattern name"
                      className="w-full bg-white border border-[#EAEAEA] px-2.5 py-1.5"
                    />
                    <div className="flex flex-wrap gap-2">
                      {taxonomy.techniques
                        .filter((t) => t.asksPattern)
                        .map((t) => (
                          <label
                            key={t.id}
                            className="inline-flex items-center gap-1 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={newPatTechs.includes(t.id)}
                              onChange={(e) =>
                                setNewPatTechs((p) =>
                                  e.target.checked
                                    ? [...p, t.id]
                                    : p.filter((x) => x !== t.id)
                                )
                              }
                            />
                            <span>{t.label}</span>
                          </label>
                        ))}
                    </div>
                    <button
                      type="submit"
                      className="bg-[#000000] text-white px-3.5 py-1.5 font-medium cursor-pointer"
                    >
                      + Add Pattern
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ─────────────────────── CUSTOMERS DIRECTORY TAB ─────────────────────── */}
          {activeTab === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-3.5 h-3.5 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={custSearch}
                    onChange={(e) => setCustSearch(e.target.value)}
                    placeholder="Search customer by name, phone, email, PIN..."
                    className="w-full bg-white border border-[#EAEAEA] pl-9 pr-3 py-2 text-xs text-[#111111]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `alfy-customers-${new Date().toISOString().slice(0, 10)}.csv`,
                      [
                        'Name',
                        'Phone',
                        'Email',
                        'PIN Code',
                        'Address',
                        'Requests',
                        'Orders',
                        'Consultancies',
                        'Swatches',
                        'Total Spend (INR)',
                        'Last Activity',
                      ],
                      customersDirectory.map((c) => [
                        c.name,
                        c.phone,
                        c.email,
                        c.pinCode,
                        c.address,
                        c.requestCount,
                        c.orderCount,
                        c.consultancyCount,
                        c.swatchCount,
                        c.totalSpend,
                        c.lastActivity,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 border border-[#EAEAEA] bg-white hover:border-[#000000] px-3.5 py-2 text-xs text-[#111111] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Customers CSV ({customersDirectory.length})</span>
                </button>
              </div>

              <div className="bg-white border border-[#EAEAEA] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] text-[10.5px] font-mono uppercase text-[#888888]">
                      <th className="p-3 font-medium">Customer</th>
                      <th className="p-3 font-medium">Location / PIN</th>
                      <th className="p-3 font-medium">Activity</th>
                      <th className="p-3 font-medium">Order Value</th>
                      <th className="p-3 font-medium">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {customersDirectory.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-[#888888]"
                        >
                          No matching customers found in live records.
                        </td>
                      </tr>
                    ) : (
                      customersDirectory.map((c) => (
                        <tr key={c.key} className="hover:bg-[#FAFAFA]">
                          <td className="p-3">
                            <p className="font-medium text-[#111111]">{c.name}</p>
                            <p className="font-mono text-[11px] text-[#555555]">
                              {c.phone ? formatIndianMobile(c.phone) : 'No phone'}
                              {c.email ? ` · ${c.email}` : ''}
                            </p>
                          </td>
                          <td className="p-3 text-[#555555] max-w-[240px]">
                            <p className="truncate">{c.address || '—'}</p>
                            {c.pinCode && (
                              <p className="font-mono text-[11px] text-[#888888]">
                                PIN {c.pinCode}
                              </p>
                            )}
                          </td>
                          <td className="p-3 font-mono text-[11px] text-[#111111] whitespace-nowrap">
                            {c.requestCount} req · {c.consultancyCount} visit ·{' '}
                            {c.orderCount} order · {c.swatchCount} swatch
                          </td>
                          <td className="p-3 font-mono text-[#111111] whitespace-nowrap">
                            {c.totalSpend > 0 ? formatINR(c.totalSpend) : '—'}
                          </td>
                          <td className="p-3 font-mono text-[11px] text-[#555555] whitespace-nowrap">
                            {c.lastActivity ? formatShortDate(c.lastActivity) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─────────────────────── HERO & EDITORIAL CONFIG ─────────────────────── */}
          {activeTab === 'hero' && (
            <StaffHeroPanel
              heroConfig={heroConfig}
              fabrics={fabrics}
              canEdit={canEditCatalogue}
              onSave={async (next) => {
                if (onSaveHeroConfig) {
                  await onSaveHeroConfig(next);
                }
              }}
              onFlash={showFlash}
            />
          )}

          {/* ─────────────────────── TEAM & AUDIT LOGS (ADMIN ONLY) ─────────────────────── */}
          {activeTab === 'team' && (
            <StaffTeamPanel
              currentStaff={currentStaff}
              staffMembers={staffMembers}
              staffInvites={staffInvites}
              auditLogs={auditLogs}
              onFlash={showFlash}
            />
          )}
        </div>
      </div>

      {/* Request Detail Drawer */}
      <StaffInboxDrawer
        request={selectedRequest}
        fabrics={fabrics}
        currentStaff={currentStaff}
        staffMembers={staffMembers}
        onClose={() => setSelectedRequest(null)}
        onDeleteRequest={onDeleteRequest}
        onFlash={showFlash}
      />

      {/* Full Catalogue Fabric Editor Modal */}
      {fullEditFabric && (
        <StaffCatalogueModal
          fabric={fullEditFabric}
          taxonomy={taxonomy}
          onClose={() => setFullEditFabric(null)}
          onSave={async (fabricId, patch) => {
            await onUpdateFabricMeta(fabricId, patch);
            showFlash(`Saved full catalogue update for ${patch.name ?? fullEditFabric.name}.`);
          }}
        />
      )}
    </div>
  );
}
