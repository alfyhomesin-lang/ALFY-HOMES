import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AccountPage } from './components/AccountPage';
import {
  BookingPage,
  type ConsultancyReceipt,
} from './components/BookingPage';
import { CalculatorPage } from './components/CalculatorPage';
import {
  CartPage,
  type SubmitUnifiedSelectionPayload,
  type UnifiedSelectionReceipt,
} from './components/CartPage';
import { CollectionPage } from './components/CollectionPage';
import { CoverPage } from './components/CoverPage';
import { FabricDetailPage } from './components/FabricDetailPage';
import {
  FabricFinderPage,
  type FinderStepKey,
} from './components/FabricFinderPage';
import { Footer } from './components/Footer';
import { GeneralEnquiryModal } from './components/GeneralEnquiryModal';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import {
  AboutPage,
  FaqsPage,
  PoliciesPage,
} from './components/InfoPages';
import { MyRoomsPage } from './components/MyRoomsPage';
import { RoomAssignModal } from './components/RoomAssignModal';
import { StaffPage } from './components/StaffPage';
import { FABRICS } from './data/fabrics';
import { DEFAULT_TAXONOMY_CONFIG } from './data/finderTaxonomy';
import {
  INITIAL_FINDER_STATE,
  type FinderEntryMode,
  type FinderLaunchPayload,
  type UnifiedFinderState,
} from './lib/finderEngine';
import type { BrowseSortKey } from './lib/browseEngine';
import { auth, googleProvider } from './lib/firebase';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  DEFAULT_HERO_CONFIG,
  addRequestInternalEntry,
  deleteBooking,
  deleteCustomerRequest,
  deleteCustomFabricDoc,
  deleteSwatchRequest,
  resolveStaffSession,
  saveCustomFabricDoc,
  saveFabricOverrideDoc,
  saveHeroConfig,
  saveTaxonomyDoc,
  saveUserSavedData,
  submitBookingOrder,
  submitConsultancyBooking,
  submitSwatchOrder,
  submitUnifiedSelectionRequest,
  subscribeAuditLogs,
  subscribeBookedSlots,
  subscribeBookings,
  subscribeConsultancyBookings,
  subscribeConsultancyConfig,
  subscribeCustomerConsultancies,
  subscribeCustomerOrders,
  subscribeCustomerRequests,
  subscribeHeroConfig,
  subscribeOrders,
  subscribePublicCatalogue,
  subscribeStaffInvites,
  subscribeStaffMembers,
  subscribeSwatchRequests,
  subscribeUserSavedData,
  updateBooking,
  updateFabricOrderLining,
  updateSwatchRequest,
  type StaffSessionResult,
} from './lib/firestoreService';
import {
  DEFAULT_LINING_CONFIG,
  buildLiningFieldsForCartOrOrder,
  isLiningEligibleFabric,
  normalizeLiningChoice,
} from './lib/lining';
import {
  loadCart,
  loadContact,
  loadFinderSavedIds,
  loadProjectRooms,
  loadRecentlyViewedIds,
  loadVisitFabricIds,
  hasSeenCover,
  markCoverSeen,
  saveCart,
  saveContact,
  saveFinderSavedIds,
  saveProjectRooms,
  saveRecentlyViewedIds,
  saveVisitFabricIds,
} from './lib/storage';
import {
  MAX_SWATCHES,
  canAddAnotherSwatch,
  countSwatchItems,
  getItemCategory,
  getItemIntent,
} from './lib/selectionRules';
import {
  MAX_VISIT_FABRICS,
  buildVisitRooms,
  deriveMeasurementServiceType,
  fabricToVisitSelection,
  getVisitItemLabel,
  toggleVisitFabricIdList,
} from './lib/visitBooking';
import type {
  BookedSlotDoc,
  BookingRoomEntry,
  CartItem,
  CartItemMode,
  CollectionFilters,
  ConsultancyAvailabilityConfig,
  ConsultancyBooking,
  ContactDetails,
  CurtainLiningChoice,
  CustomerRequest,
  CustomerSession,
  Fabric,
  FabricOrder,
  FabricOverride,
  HeroConfig,
  MeasurementBooking,
  PageRoute,
  PreferredContactMethod,
  SavedItemCategory,
  SavedItemIntent,
  StaffAuditLog,
  StaffInvite,
  StaffMember,
  StockStatus,
  SwatchRequest,
  TaxonomyConfig,
} from './types';

const DEFAULT_FILTERS: CollectionFilters = {
  search: '',
  colourFamily: 'all',
  material: 'all',
  usage: 'all',
  pattern: 'all',
  technique: 'all',
  weave: 'all',
  priceRange: 'all',
  widthTier: 'all',
  performance: 'all',
  collectionTag: 'all',
};

const ROUTE_TITLES: Record<PageRoute, string> = {
  cover: 'ALFY HOMES — Curated Furnishing Fabrics',
  home: 'ALFY HOMES — Curated Furnishing Fabrics',
  collection: 'Browse Furnishing Fabrics | ALFY HOMES',
  fabric: 'Fabric Specification | ALFY HOMES',
  finder: 'Find Fabric | ALFY HOMES',
  collections: 'ALFY HOMES — Curated Furnishing Fabrics',
  'for-your-home': 'ALFY HOMES — Curated Furnishing Fabrics',
  about: 'About ALFY HOMES',
  faqs: 'Frequently Asked Questions | ALFY HOMES',
  policies: 'Policies | ALFY HOMES',
  wishlist: 'My Rooms | ALFY HOMES',
  calculator: 'How Much Fabric? Calculator | ALFY HOMES',
  cart: 'Cart | ALFY HOMES',
  booking: 'Book a Home Visit | ALFY HOMES',
  account: 'Account | ALFY HOMES',
  staff: 'Staff Operations | ALFY HOMES',
};

const HIDDEN_ROUTES = new Set<PageRoute>([
  'collections',
  'for-your-home',
]);

const VALID_ROUTES = new Set<PageRoute>([
  'cover',
  'home',
  'collection',
  'fabric',
  'finder',
  'wishlist',
  'calculator',
  'about',
  'faqs',
  'policies',
  'cart',
  'booking',
  'account',
  'staff',
]);

function parseRouteFromLocation(): { route: PageRoute; fabricId?: string } {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').trim();
    if (!raw) {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        markCoverSeen();
        return { route: 'home' };
      }
      return { route: hasSeenCover() ? 'home' : 'cover' };
    }
    if (raw.startsWith('fabric/')) {
      const fid = decodeURIComponent(raw.slice('fabric/'.length)).trim();
      if (fid) return { route: 'fabric', fabricId: fid };
    }
    const rawSlug = raw.split('/')[0];
    if (rawSlug === 'my-rooms' || rawSlug === 'wishlist') return { route: 'wishlist' };
    const base = rawSlug as PageRoute;
    if (HIDDEN_ROUTES.has(base)) return { route: 'home' };
    if (VALID_ROUTES.has(base)) {
      return { route: base };
    }
  } catch {
    // Fallback cleanly to home
  }
  return { route: 'home' };
}

function writeHistoryHash(nextRoute: PageRoute, fabricId?: string, replace = false) {
  try {
    const targetHash =
      nextRoute === 'home'
        ? '#/'
        : nextRoute === 'cover'
          ? '#/cover'
          : nextRoute === 'wishlist'
            ? '#/my-rooms'
            : nextRoute === 'fabric' && fabricId
              ? `#/fabric/${encodeURIComponent(fabricId)}`
              : `#/${nextRoute}`;
    if (window.location.hash === targetHash) return;
    if (replace) {
      window.history.replaceState({ route: nextRoute, fabricId }, '', targetHash);
    } else {
      window.history.pushState({ route: nextRoute, fabricId }, '', targetHash);
    }
  } catch {
    // Ignore restricted history frames
  }
}

export default function App() {
  const initialLoc = useMemo(() => parseRouteFromLocation(), []);
  const [route, setRoute] = useState<PageRoute>(initialLoc.route);
  const [coverTransitioning, setCoverTransitioning] = useState(false);
  const [previousRoute, setPreviousRoute] = useState<PageRoute>('collection');
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    initialLoc.fabricId ?? FABRICS[0].id
  );
  const [filters, setFilters] = useState<CollectionFilters>(DEFAULT_FILTERS);
  const [collectionSortBy, setCollectionSortBy] = useState<BrowseSortKey>('featured');
  const [collectionSavedOnly, setCollectionSavedOnly] = useState(false);
  const [collectionVisibleCount, setCollectionVisibleCount] = useState(12);
  const [finderState, setFinderState] =
    useState<UnifiedFinderState>(INITIAL_FINDER_STATE);
  const [finderStep, setFinderStep] = useState<FinderStepKey>('entry');
  const [finderLaunch, setFinderLaunch] = useState<FinderLaunchPayload | null>(null);
  const routeScrollRef = useRef<Partial<Record<PageRoute, number>>>({});
  const currentRouteRef = useRef<PageRoute>(initialLoc.route);
  const pendingScrollRestoreRef = useRef<PageRoute | null>(null);
  const [generalEnquiryOpen, setGeneralEnquiryOpen] = useState(false);
  const [enquiryDefaults, setEnquiryDefaults] = useState<{
    defaultMethod?: PreferredContactMethod;
    defaultMessage?: string;
  }>({});
  const [visitNotice, setVisitNotice] = useState<string | null>(null);

  // Storefront shopper browser state
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [projectRooms, setProjectRooms] = useState<string[]>(() =>
    loadProjectRooms()
  );
  const [visitFabricIds, setVisitFabricIds] = useState<string[]>(() => {
    const storedVisitIds = loadVisitFabricIds();
    const initialSwatchIds = loadCart()
      .filter((item) => getItemIntent(item) === 'swatch')
      .map((item) => item.fabricId);
    const merged = Array.from(
      new Set([...storedVisitIds, ...initialSwatchIds])
    ).slice(0, MAX_VISIT_FABRICS);
    if (merged.length !== storedVisitIds.length) {
      saveVisitFabricIds(merged);
    }
    return merged;
  });
  const [preselectedConsultancyFabricId, setPreselectedConsultancyFabricId] =
    useState<string | null>(null);
  const [calculatorFabricId, setCalculatorFabricId] = useState<string | null>(
    null
  );
  const [pendingOrderMetres, setPendingOrderMetres] = useState<{
    fabricId: string;
    metres: number;
    openModal: boolean;
  } | null>(null);
  const [finderSavedIds, setFinderSavedIds] = useState<string[]>(() =>
    loadFinderSavedIds()
  );
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    loadRecentlyViewedIds()
  );
  const [targetRoomForCollection, setTargetRoomForCollection] = useState<
    string | null
  >(null);
  const [roomModal, setRoomModal] = useState<{
    fabric: Fabric;
    variantId?: string;
    defaultMode?: CartItemMode;
    initialLiningChoice?: CurtainLiningChoice;
  } | null>(null);

  const [savedContact, setSavedContact] = useState<ContactDetails | null>(() =>
    loadContact()
  );

  // Public Firestore catalogue, taxonomy & live consultancy slots
  const [customFabrics, setCustomFabrics] = useState<Fabric[]>([]);
  const [fabricOverrides, setFabricOverrides] = useState<
    Record<string, FabricOverride>
  >({});
  const [taxonomy, setTaxonomy] = useState<TaxonomyConfig>(
    DEFAULT_TAXONOMY_CONFIG
  );
  const [consultancyConfig, setConsultancyConfig] =
    useState<ConsultancyAvailabilityConfig>(DEFAULT_CONSULTANCY_CONFIG);
  const [heroConfig, setHeroConfig] = useState<HeroConfig>(DEFAULT_HERO_CONFIG);
  const [bookedSlots, setBookedSlots] = useState<Record<string, BookedSlotDoc>>(
    {}
  );

  // Shared Firebase Auth user (customers & staff)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSessionResult>({
    status: 'unauthenticated',
  });
  const [staffAuthLoading, setStaffAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Signed-in Customer Firestore records
  const [customerConsultancies, setCustomerConsultancies] = useState<
    ConsultancyBooking[]
  >([]);
  const [customerOrders, setCustomerOrders] = useState<FabricOrder[]>([]);

  // Protected Staff Operational Streams
  const [customerRequests, setCustomerRequests] = useState<CustomerRequest[]>(
    []
  );
  const [staffConsultancies, setStaffConsultancies] = useState<
    ConsultancyBooking[]
  >([]);
  const [staffOrders, setStaffOrders] = useState<FabricOrder[]>([]);
  const [swatchRequests, setSwatchRequests] = useState<SwatchRequest[]>([]);
  const [bookings, setBookings] = useState<MeasurementBooking[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<StaffAuditLog[]>([]);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      window.localStorage.removeItem('alfy-theme-v1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Subscribe to public catalogue, finder rules, consultancy coverage & real booked slots
  useEffect(() => {
    const unsubCat = subscribePublicCatalogue({
      onCustomFabrics: setCustomFabrics,
      onOverrides: setFabricOverrides,
      onTaxonomy: (docTax) => {
        setTaxonomy(docTax ?? DEFAULT_TAXONOMY_CONFIG);
      },
    });
    const unsubConfig = subscribeConsultancyConfig(setConsultancyConfig);
    const unsubHero = subscribeHeroConfig(setHeroConfig);
    const unsubSlots = subscribeBookedSlots(setBookedSlots);
    return () => {
      unsubCat();
      unsubConfig();
      unsubHero();
      unsubSlots();
    };
  }, []);

  // Firebase Auth listener (resolves both customer session & staff RBAC)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setStaffAuthLoading(true);
      setAuthError(null);
      try {
        const res = await resolveStaffSession(user);
        setStaffSession(res);
      } catch (err) {
        setStaffSession({ status: 'unauthenticated' });
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to verify authentication session.'
        );
      } finally {
        setStaffAuthLoading(false);
      }
    });
    return unsub;
  }, []);

  // Signed-in Customer Firestore Subscriptions (My Consultations, Order History, Saved Fabrics)
  useEffect(() => {
    if (!firebaseUser) {
      setCustomerConsultancies([]);
      setCustomerOrders([]);
      return;
    }

    const unsubCon = subscribeCustomerConsultancies(
      firebaseUser.uid,
      setCustomerConsultancies
    );
    const unsubOrd = subscribeCustomerOrders(
      firebaseUser.uid,
      setCustomerOrders
    );
    const unsubSaved = subscribeUserSavedData(firebaseUser.uid, (remote) => {
      if (!remote) return;
      if (remote.savedRooms.length > 0) {
        setProjectRooms((prev) => {
          const merged = Array.from(new Set([...prev, ...remote.savedRooms]));
          saveProjectRooms(merged);
          return merged;
        });
      }
    });

    return () => {
      unsubCon();
      unsubOrd();
      unsubSaved();
    };
  }, [firebaseUser]);

  const currentStaff =
    staffSession.status === 'authorized' ? staffSession.member : null;

  // Protected live Staff Firestore subscriptions
  useEffect(() => {
    if (!currentStaff) {
      setCustomerRequests([]);
      setStaffConsultancies([]);
      setStaffOrders([]);
      setSwatchRequests([]);
      setBookings([]);
      setStaffMembers([]);
      setStaffInvites([]);
      setAuditLogs([]);
      return;
    }

    const unsubs: (() => void)[] = [];
    unsubs.push(subscribeCustomerRequests(currentStaff, setCustomerRequests));
    unsubs.push(subscribeConsultancyBookings(setStaffConsultancies));
    unsubs.push(subscribeOrders(setStaffOrders));
    unsubs.push(subscribeSwatchRequests(currentStaff, setSwatchRequests));
    unsubs.push(subscribeBookings(setBookings));
    unsubs.push(subscribeStaffMembers(setStaffMembers));

    if (currentStaff.role === 'ADMIN') {
      unsubs.push(subscribeStaffInvites(setStaffInvites));
      unsubs.push(subscribeAuditLogs(setAuditLogs));
    } else {
      setStaffInvites([]);
      setAuditLogs([]);
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [currentStaff]);

  const customFabricIds = useMemo(
    () => new Set(customFabrics.map((f) => f.id)),
    [customFabrics]
  );

  // Merged live fabric catalogue (built-in catalog items are tagged isSample: true)
  const liveFabrics = useMemo<Fabric[]>(() => {
    const taggedCustom = customFabrics.map((f) => ({ ...f, isSample: false }));
    const taggedBuiltIn = FABRICS.map((f) => ({ ...f, isSample: true }));
    const combined = [...taggedCustom, ...taggedBuiltIn];
    return combined.map((fabric) => {
      const ov = fabricOverrides[fabric.id];
      if (!ov) return fabric;

      const baseVariants =
        ov.variants && ov.variants.length > 0 ? ov.variants : fabric.variants;

      const variants = ov.variantStock
        ? baseVariants.map((v) =>
            ov.variantStock && ov.variantStock[v.id] !== undefined
              ? { ...v, stockMetres: Math.max(0, ov.variantStock[v.id]) }
              : v
          )
        : baseVariants;

      const maxRoll = variants.reduce(
        (max, v) => Math.max(max, v.stockMetres),
        0
      );

      let stockStatus: StockStatus = fabric.stockStatus;
      if (ov.variantStock && Object.keys(ov.variantStock).length > 0) {
        stockStatus =
          maxRoll === 0
            ? 'made-to-order'
            : maxRoll < 15
              ? 'low-stock'
              : 'in-stock';
      }
      if (ov.available === false) {
        stockStatus = 'unavailable';
      } else if (ov.available === true && stockStatus === 'unavailable') {
        stockStatus =
          maxRoll === 0
            ? 'made-to-order'
            : maxRoll < 15
              ? 'low-stock'
              : 'in-stock';
      }

      return {
        ...fabric,
        name: ov.name?.trim() ? ov.name : fabric.name,
        sku: ov.sku?.trim() ? ov.sku : fabric.sku,
        tagline: ov.tagline !== undefined ? ov.tagline : fabric.tagline,
        description:
          ov.description !== undefined ? ov.description : fabric.description,
        composition:
          ov.composition !== undefined ? ov.composition : fabric.composition,
        widthCm: ov.widthCm !== undefined ? ov.widthCm : fabric.widthCm,
        gsm: ov.gsm !== undefined ? ov.gsm : fabric.gsm,
        careNote: ov.careNote !== undefined ? ov.careNote : fabric.careNote,
        material: ov.material ?? fabric.material,
        opacity: ov.opacity ?? fabric.opacity,
        use: ov.use ?? fabric.use,
        weave: ov.weave ?? fabric.weave,
        easyCare: ov.easyCare !== undefined ? ov.easyCare : fabric.easyCare,
        martindale:
          ov.martindale !== undefined ? ov.martindale : fabric.martindale,
        pricePerMetre:
          ov.pricePerMetre !== undefined
            ? Math.max(50, ov.pricePerMetre)
            : fabric.pricePerMetre,
        sellingUnit: ov.sellingUnit ?? fabric.sellingUnit,
        swatchAvailable:
          ov.swatchAvailable !== undefined
            ? ov.swatchAvailable
            : fabric.swatchAvailable,
        collectionName:
          ov.collectionName !== undefined
            ? ov.collectionName
            : fabric.collectionName,
        variants,
        stockStatus,
        available:
          ov.available !== undefined ? ov.available : fabric.available,
        fabricCategory: ov.fabricCategory ?? fabric.fabricCategory,
        technique: ov.technique ?? fabric.technique,
        pattern: ov.pattern ?? fabric.pattern,
        applications: ov.applications ?? fabric.applications,
        usageIntensity: ov.usageIntensity ?? fabric.usageIntensity,
        photoUrl:
          ov.photoUrl !== undefined
            ? ov.photoUrl || undefined
            : fabric.photoUrl,
        lifestylePhotoUrl:
          ov.lifestylePhotoUrl !== undefined
            ? ov.lifestylePhotoUrl || undefined
            : fabric.lifestylePhotoUrl,
        sheerPrivacyVerified:
          ov.sheerPrivacyVerified !== undefined
            ? ov.sheerPrivacyVerified
            : fabric.sheerPrivacyVerified,
        finderTags: ov.finderTags ?? fabric.finderTags,
        patternRepeat:
          ov.patternRepeat !== undefined
            ? ov.patternRepeat || undefined
            : fabric.patternRepeat,
        descriptionDraft:
          ov.descriptionDraft !== undefined
            ? ov.descriptionDraft || undefined
            : fabric.descriptionDraft,
        descriptionApproved:
          ov.descriptionApproved !== undefined
            ? ov.descriptionApproved
            : fabric.descriptionApproved,
        liningAllowed:
          ov.liningAllowed !== undefined ? ov.liningAllowed : fabric.liningAllowed,
      };
    });
  }, [customFabrics, fabricOverrides]);

  const liningConfig = useMemo(
    () => heroConfig.liningConfig ?? DEFAULT_LINING_CONFIG,
    [heroConfig.liningConfig]
  );

  useEffect(() => {
    currentRouteRef.current = route;
  }, [route]);

  useEffect(() => {
    if (pendingScrollRestoreRef.current === route) {
      pendingScrollRestoreRef.current = null;
      const targetY = routeScrollRef.current[route] ?? 0;
      const raf1 = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: 'auto' });
        });
      });
      return () => cancelAnimationFrame(raf1);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [route, selectedFabricId]);

  useEffect(() => {
    if (route === 'fabric') {
      const f = liveFabrics.find((item) => item.id === selectedFabricId);
      if (f) {
        document.title = `${f.name} (${f.sku}) | ALFY HOMES`;
        return;
      }
    }
    document.title = ROUTE_TITLES[route] ?? 'ALFY HOMES';
  }, [route, selectedFabricId, liveFabrics]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteFromLocation();
      if (
        currentRouteRef.current === 'fabric' &&
        (parsed.route === 'collection' || parsed.route === 'finder')
      ) {
        pendingScrollRestoreRef.current = parsed.route;
      }
      if (parsed.fabricId) {
        setSelectedFabricId(parsed.fabricId);
      }
      setRoute(parsed.route);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    const resolved: PageRoute = HIDDEN_ROUTES.has(next) ? 'home' : next;
    markCoverSeen();
    setRoute(resolved);
    writeHistoryHash(resolved);
  }, []);

  const openFabric = useCallback(
    (fabricId: string, origin?: PageRoute) => {
      const from = origin ?? route;
      if (from !== 'fabric') {
        routeScrollRef.current[from] = window.scrollY;
      }
      markCoverSeen();
      setPreviousRoute(from === 'fabric' || HIDDEN_ROUTES.has(from) ? 'collection' : from);
      setSelectedFabricId(fabricId);
      setRecentlyViewedIds((prev) => {
        const next = [fabricId, ...prev.filter((id) => id !== fabricId)].slice(0, 8);
        saveRecentlyViewedIds(next);
        return next;
      });
      setRoute('fabric');
      writeHistoryHash('fabric', fabricId);
    },
    [route]
  );

  const handleBackFromFabric = useCallback(() => {
    const target: PageRoute =
      previousRoute === 'finder' ||
      previousRoute === 'cart' ||
      previousRoute === 'home' ||
      previousRoute === 'booking' ||
      previousRoute === 'calculator' ||
      previousRoute === 'staff'
        ? previousRoute
        : 'collection';
    if (target === 'collection' || target === 'finder') {
      pendingScrollRestoreRef.current = target;
    }
    setRoute(target);
    writeHistoryHash(target);
  }, [previousRoute]);

  const browseWithFilters = useCallback((partial: Partial<CollectionFilters>) => {
    markCoverSeen();
    setFilters({ ...DEFAULT_FILTERS, ...partial });
    setCollectionSortBy('featured');
    setCollectionSavedOnly(false);
    setCollectionVisibleCount(12);
    setRoute('collection');
    writeHistoryHash('collection');
  }, []);

  const openFinder = useCallback((mode: FinderEntryMode, initialSearch?: string) => {
    markCoverSeen();
    const trimmedSearch = initialSearch?.trim() ?? '';
    setFinderState({
      ...INITIAL_FINDER_STATE,
      entryMode: mode,
      searchText: trimmedSearch,
      item:
        mode === 'room-colour' || mode === 'curtains' ? 'curtains' : undefined,
    });
    if (mode === 'search') {
      setFinderStep(trimmedSearch ? 'results' : 'search');
    } else if (mode === 'guided') {
      setFinderStep('item');
    } else if (mode === 'room-colour') {
      setFinderStep('wallColour');
    } else if (mode === 'curtains') {
      setFinderStep('look');
    } else {
      setFinderStep('entry');
    }
    setFinderLaunch({
      mode,
      initialSearch,
      nonce: Date.now(),
    });
    setRoute('finder');
    writeHistoryHash('finder');
  }, []);

  // Room Management & Wishlist Handlers
  const existingCartRooms = useMemo(() => {
    const set = new Set<string>(projectRooms);
    for (const item of cart) {
      if (item.room.trim()) set.add(item.room.trim());
    }
    return Array.from(set);
  }, [projectRooms, cart]);

  const swatchFirstItems = useMemo(
    () => cart.filter((item) => getItemIntent(item) === 'swatch'),
    [cart]
  );

  const handleAddRoom = useCallback(
    (roomName: string) => {
      const clean = roomName.trim();
      if (!clean) return;
      setProjectRooms((prev) => {
        if (prev.includes(clean)) return prev;
        const next = [...prev, clean];
        saveProjectRooms(next);
        if (firebaseUser) {
          void saveUserSavedData(firebaseUser.uid, visitFabricIds, next);
        }
        return next;
      });
    },
    [firebaseUser, visitFabricIds]
  );

  const handleRemoveRoom = useCallback(
    (roomName: string) => {
      const removedSwatchIds = cart
        .filter(
          (item) => item.room === roomName && getItemIntent(item) === 'swatch'
        )
        .map((item) => item.fabricId);
      const remainingSwatchIds = new Set(
        cart
          .filter(
            (item) => item.room !== roomName && getItemIntent(item) === 'swatch'
          )
          .map((item) => item.fabricId)
      );
      const idsToDrop = new Set(
        removedSwatchIds.filter((id) => !remainingSwatchIds.has(id))
      );

      let nextVisitIds = visitFabricIds;
      if (idsToDrop.size > 0) {
        nextVisitIds = visitFabricIds.filter((id) => !idsToDrop.has(id));
        if (nextVisitIds.length !== visitFabricIds.length) {
          setVisitFabricIds(nextVisitIds);
          saveVisitFabricIds(nextVisitIds);
        }
      }

      setCart((prev) => {
        const next = prev.filter((item) => item.room !== roomName);
        saveCart(next);
        return next;
      });
      setProjectRooms((prev) => {
        const next = prev.filter((r) => r !== roomName);
        saveProjectRooms(next);
        if (firebaseUser) {
          void saveUserSavedData(firebaseUser.uid, nextVisitIds, next);
        }
        return next;
      });
    },
    [cart, firebaseUser, visitFabricIds]
  );

  const handleChangeItemRoom = useCallback(
    (itemId: string, nextRoom: string) => {
      const clean = nextRoom.trim() || 'Select Later';
      handleAddRoom(clean);
      setCart((prev) => {
        const next = prev.map((it) =>
          it.id === itemId ? { ...it, room: clean } : it
        );
        saveCart(next);
        return next;
      });
    },
    [handleAddRoom]
  );

  const showVisitNotice = useCallback((msg: string) => {
    setVisitNotice(msg);
  }, []);

  useEffect(() => {
    if (!visitNotice) return;
    const t = window.setTimeout(() => setVisitNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [visitNotice]);

  const persistVisitFabricIds = useCallback(
    (nextIds: string[]) => {
      const clamped = Array.from(new Set(nextIds)).slice(0, MAX_VISIT_FABRICS);
      setVisitFabricIds(clamped);
      saveVisitFabricIds(clamped);
      if (firebaseUser) {
        void saveUserSavedData(firebaseUser.uid, clamped, projectRooms);
      }
    },
    [firebaseUser, projectRooms]
  );

  const ensureFabricInConsultancy = useCallback(
    (fabricId: string, roomLabel?: string) => {
      if (visitFabricIds.includes(fabricId)) {
        if (roomLabel) {
          showVisitNotice(`Saved to ${roomLabel} & Consultancy shortlist.`);
        }
        return;
      }
      if (visitFabricIds.length >= MAX_VISIT_FABRICS) {
        showVisitNotice(
          `Saved as Swatch first. Consultancy shortlist is full (${MAX_VISIT_FABRICS}/${MAX_VISIT_FABRICS}).`
        );
        return;
      }
      const nextIds = [...visitFabricIds, fabricId];
      persistVisitFabricIds(nextIds);
      showVisitNotice(
        roomLabel
          ? `Added to ${roomLabel} & Consultancy shortlist.`
          : 'Added to Consultancy shortlist.'
      );
    },
    [visitFabricIds, persistVisitFabricIds, showVisitNotice]
  );

  const removeFabricFromConsultancyIfUnused = useCallback(
    (fabricId: string, excludedItemId: string) => {
      const stillUsedAsSwatch = cart.some(
        (item) =>
          item.id !== excludedItemId &&
          item.fabricId === fabricId &&
          getItemIntent(item) === 'swatch'
      );
      if (stillUsedAsSwatch || !visitFabricIds.includes(fabricId)) return;
      persistVisitFabricIds(visitFabricIds.filter((id) => id !== fabricId));
    },
    [cart, visitFabricIds, persistVisitFabricIds]
  );

  const handleToggleVisitFabric = useCallback(
    (fabricId: string) => {
      const result = toggleVisitFabricIdList(
        visitFabricIds,
        fabricId,
        MAX_VISIT_FABRICS
      );
      if (result.full) {
        showVisitNotice(
          `You can add up to ${MAX_VISIT_FABRICS} fabrics to a home visit.`
        );
        return;
      }
      persistVisitFabricIds(result.nextIds);
    },
    [visitFabricIds, persistVisitFabricIds, showVisitNotice]
  );

  const handleSyncVisitFabricIds = useCallback(
    (nextIds: string[]) => {
      persistVisitFabricIds(nextIds);
    },
    [persistVisitFabricIds]
  );

  const handleToggleFinderSaved = useCallback((fabricId: string) => {
    setFinderSavedIds((prev) => {
      const has = prev.includes(fabricId);
      const next = has
        ? prev.filter((id) => id !== fabricId)
        : [...prev, fabricId];
      saveFinderSavedIds(next);
      return next;
    });
  }, []);

  // Room cart handlers (different rooms stay separate cart entries!)
  const handleAddToCart = useCallback(
    (payload: {
      room: string;
      fabric: Fabric;
      variantId: string;
      mode: CartItemMode;
      category?: SavedItemCategory;
      intent?: SavedItemIntent;
      measurementNeeded?: boolean;
      metres: number;
      note?: string;
      liningChoice?: CurtainLiningChoice;
      liningMetres?: number | null;
      liningPricePerMetre?: number;
      liningWidthCm?: number;
      liningStitchingCharge?: number;
    }) => {
      const cleanRoom = payload.room.trim() || 'Living Room';
      handleAddRoom(cleanRoom);
      const variant =
        payload.fabric.variants.find((v) => v.id === payload.variantId) ??
        payload.fabric.variants[0];

      const desiredIntent: SavedItemIntent =
        payload.intent ?? (payload.mode === 'swatch' ? 'swatch' : 'order');
      const resolvedCategory: SavedItemCategory =
        payload.category ??
        (payload.mode === 'sheers'
          ? 'sheers'
          : payload.mode === 'upholstery'
            ? 'upholstery'
            : payload.fabric.opacity === 'sheer' || payload.fabric.material === 'sheer'
              ? 'sheers'
              : payload.fabric.use === 'upholstery'
                ? 'upholstery'
                : 'curtains');

      const swatchCheck =
        desiredIntent === 'swatch' ? canAddAnotherSwatch(cart) : { allowed: true };
      const finalIntent: SavedItemIntent =
        desiredIntent === 'swatch' && !swatchCheck.allowed ? 'order' : desiredIntent;
      const finalMode: CartItemMode =
        finalIntent === 'swatch'
          ? 'swatch'
          : resolvedCategory === 'sheers'
            ? 'sheers'
            : resolvedCategory === 'upholstery' || resolvedCategory === 'light-upholstery'
              ? 'upholstery'
              : 'curtains';

      const liningEligible =
        finalIntent === 'order' &&
        isLiningEligibleFabric(payload.fabric, resolvedCategory);
      const resolvedLiningFields = liningEligible
        ? buildLiningFieldsForCartOrOrder(
            normalizeLiningChoice(payload.liningChoice),
            liningConfig,
            payload.liningMetres
          )
        : {
            liningChoice: undefined,
            liningMetres: undefined,
            liningPricePerMetre: undefined,
            liningWidthCm: undefined,
            liningStitchingCharge: undefined,
          };

      if (desiredIntent === 'swatch' && !swatchCheck.allowed) {
        showVisitNotice(
          `Maximum ${MAX_SWATCHES} swatches allowed. Saved as "Order fabric" instead.`
        );
      }

      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) =>
            i.room === cleanRoom &&
            i.fabricId === payload.fabric.id &&
            i.variantId === variant.id &&
            getItemIntent(i) === finalIntent &&
            getItemCategory(i) === resolvedCategory &&
            (!liningEligible ||
              normalizeLiningChoice(i.liningChoice) ===
                normalizeLiningChoice(resolvedLiningFields.liningChoice))
        );

        let next: CartItem[];
        if (existingIdx >= 0) {
          next = prev.map((item, idx) => {
            if (idx !== existingIdx) return item;
            return {
              ...item,
              mode: finalMode,
              category: resolvedCategory,
              intent: finalIntent,
              measurementNeeded:
                finalIntent === 'order'
                  ? (payload.measurementNeeded ?? item.measurementNeeded ?? false)
                  : false,
              metres:
                finalIntent === 'swatch'
                  ? 0
                  : item.metres + Math.max(1, payload.metres || 1),
              note: payload.note ?? item.note,
              ...(liningEligible ? resolvedLiningFields : {}),
            };
          });
        } else {
          const entry: CartItem = {
            id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            room: cleanRoom,
            fabricId: payload.fabric.id,
            fabricName: payload.fabric.name,
            fabricSku: payload.fabric.sku,
            variantId: variant.id,
            variantName: variant.name,
            variantHex: variant.hex,
            variantAccentHex: variant.accentHex,
            weave: payload.fabric.weave,
            opacity: payload.fabric.opacity,
            photoUrl: payload.fabric.photoUrl,
            pricePerMetre: payload.fabric.pricePerMetre,
            mode: finalMode,
            category: resolvedCategory,
            intent: finalIntent,
            measurementNeeded:
              finalIntent === 'order' ? Boolean(payload.measurementNeeded) : false,
            metres: finalIntent === 'swatch' ? 0 : Math.max(1, payload.metres || 4),
            note: payload.note,
            addedAt: new Date().toISOString(),
            ...resolvedLiningFields,
          };
          next = [...prev, entry];
        }
        saveCart(next);
        return next;
      });

      if (finalIntent === 'swatch') {
        ensureFabricInConsultancy(payload.fabric.id, cleanRoom);
      }
    },
    [cart, ensureFabricInConsultancy, handleAddRoom, liningConfig, showVisitNotice]
  );

  const handleQuickAddSwatch = useCallback(
    (fabric: Fabric, roomLabel: string) => {
      handleAddToCart({
        room: roomLabel,
        fabric,
        variantId: fabric.variants[0].id,
        mode: 'swatch',
        intent: 'swatch',
        metres: 0,
      });
    },
    [handleAddToCart]
  );

  const handleUpdateMetres = useCallback((itemId: string, nextMetres: number) => {
    setCart((prev) => {
      const next = prev.map((i) =>
        i.id === itemId ? { ...i, metres: Math.max(1, nextMetres) } : i
      );
      saveCart(next);
      return next;
    });
  }, []);

  const handleUpdateItemIntent = useCallback(
    (itemId: string, nextIntent: SavedItemIntent): { ok: boolean; message?: string } => {
      if (nextIntent === 'swatch') {
        const check = canAddAnotherSwatch(cart, itemId);
        if (!check.allowed) {
          return {
            ok: false,
            message:
              check.message ?? `You can select up to ${MAX_SWATCHES} swatches at a time.`,
          };
        }
      }
      const target = cart.find((i) => i.id === itemId);
      const wasSwatch = target ? getItemIntent(target) === 'swatch' : false;

      setCart((prev) => {
        const next = prev.map((i) => {
          if (i.id !== itemId) return i;
          const cat = getItemCategory(i);
          const nextMode: CartItemMode =
            nextIntent === 'swatch'
              ? 'swatch'
              : cat === 'sheers'
                ? 'sheers'
                : cat === 'upholstery' || cat === 'light-upholstery'
                  ? 'upholstery'
                  : 'curtains';
          const fab = liveFabrics.find((f) => f.id === i.fabricId);
          const eligibleForOrder =
            nextIntent === 'order' && isLiningEligibleFabric(fab, cat);
          const liningPatch = eligibleForOrder
            ? buildLiningFieldsForCartOrOrder(
                normalizeLiningChoice(i.liningChoice),
                liningConfig,
                i.liningMetres
              )
            : {
                liningChoice: undefined,
                liningMetres: undefined,
                liningPricePerMetre: undefined,
                liningWidthCm: undefined,
                liningStitchingCharge: undefined,
              };
          return {
            ...i,
            intent: nextIntent,
            category: cat,
            mode: nextMode,
            metres: nextIntent === 'swatch' ? 0 : Math.max(1, i.metres || 4),
            measurementNeeded: nextIntent === 'swatch' ? false : Boolean(i.measurementNeeded),
            ...liningPatch,
          };
        });
        saveCart(next);
        return next;
      });

      if (target) {
        if (nextIntent === 'swatch' && !wasSwatch) {
          ensureFabricInConsultancy(target.fabricId, target.room);
        } else if (wasSwatch && nextIntent === 'order') {
          removeFabricFromConsultancyIfUnused(target.fabricId, target.id);
        }
      }

      return { ok: true };
    },
    [cart, ensureFabricInConsultancy, liningConfig, liveFabrics, removeFabricFromConsultancyIfUnused]
  );

  const handleUpdateItemLining = useCallback(
    (itemId: string, nextChoice: CurtainLiningChoice) => {
      setCart((prev) => {
        const next = prev.map((i) => {
          if (i.id !== itemId) return i;
          const cat = getItemCategory(i);
          const fab = liveFabrics.find((f) => f.id === i.fabricId);
          if (!isLiningEligibleFabric(fab, cat)) return i;
          const fields = buildLiningFieldsForCartOrOrder(
            nextChoice,
            liningConfig,
            i.liningMetres
          );
          return { ...i, ...fields };
        });
        saveCart(next);
        return next;
      });
    },
    [liningConfig, liveFabrics]
  );

  const handleUpdateCustomerOrderLining = useCallback(
    async (
      order: FabricOrder,
      matcher: { roomName?: string; fabricId: string; variantName?: string },
      patch: { liningChoice: CurtainLiningChoice }
    ) => {
      await updateFabricOrderLining(
        order,
        matcher,
        {
          liningChoice: patch.liningChoice,
          liningConfig,
        },
        null
      );
    },
    [liningConfig]
  );

  const handleUpdateStaffOrderLining = useCallback(
    async (
      order: FabricOrder,
      matcher: { roomName?: string; fabricId: string; variantName?: string },
      patch: { liningChoice: CurtainLiningChoice; liningMetres?: number | null }
    ) => {
      if (!currentStaff) return;
      await updateFabricOrderLining(
        order,
        matcher,
        {
          liningChoice: patch.liningChoice,
          liningMetres: patch.liningMetres,
          liningConfig,
        },
        currentStaff
      );
    },
    [currentStaff, liningConfig]
  );

  const handleToggleMeasurementNeeded = useCallback((itemId: string, needed: boolean) => {
    setCart((prev) => {
      const next = prev.map((i) =>
        i.id === itemId ? { ...i, measurementNeeded: needed } : i
      );
      saveCart(next);
      return next;
    });
  }, []);

  const handleRemoveCartItem = useCallback(
    (itemId: string) => {
      const target = cart.find((i) => i.id === itemId);
      setCart((prev) => {
        const next = prev.filter((i) => i.id !== itemId);
        saveCart(next);
        return next;
      });
      if (target && getItemIntent(target) === 'swatch') {
        removeFabricFromConsultancyIfUnused(target.fabricId, target.id);
      }
    },
    [cart, removeFabricFromConsultancyIfUnused]
  );

  const handleRemoveSwatchFirstByFabricId = useCallback(
    (fabricId: string) => {
      const matched = cart.filter(
        (item) => item.fabricId === fabricId && getItemIntent(item) === 'swatch'
      );
      if (matched.length === 0) return;
      const fabricName = matched[0].fabricName;
      setCart((prev) => {
        const next = prev.filter(
          (item) =>
            !(item.fabricId === fabricId && getItemIntent(item) === 'swatch')
        );
        saveCart(next);
        return next;
      });
      if (visitFabricIds.includes(fabricId)) {
        persistVisitFabricIds(visitFabricIds.filter((id) => id !== fabricId));
      }
      showVisitNotice(
        `Removed ${fabricName} from your room shortlist and consultancy.`
      );
    },
    [cart, visitFabricIds, persistVisitFabricIds, showVisitNotice]
  );

  // Unified Selection Submission -> ONE customerRequests doc linked to order / swatch / consultancy
  const handleSubmitUnifiedSelection = useCallback(
    async (
      payload: SubmitUnifiedSelectionPayload
    ): Promise<UnifiedSelectionReceipt> => {
      const snapshot = [...cart];
      const orderEntries = snapshot.filter((i) => getItemIntent(i) === 'order');
      const swatchEntries = snapshot.filter((i) => getItemIntent(i) === 'swatch');

      const orderItems = orderEntries.map((i) => {
        const cat = getItemCategory(i);
        const fab = liveFabrics.find((f) => f.id === i.fabricId);
        const liningEligible = isLiningEligibleFabric(fab, cat);
        const liningFields = liningEligible
          ? buildLiningFieldsForCartOrOrder(
              normalizeLiningChoice(i.liningChoice),
              liningConfig,
              i.liningMetres
            )
          : {};
        return {
          fabricId: i.fabricId,
          fabricName: i.fabricName,
          fabricSku: i.fabricSku,
          variantId: i.variantId,
          variantName: i.variantName,
          mode: i.mode,
          category: cat,
          measurementNeeded: Boolean(i.measurementNeeded),
          metres: Math.max(1, i.metres || 1),
          pricePerMetre: i.pricePerMetre,
          room: i.room,
          note: i.note,
          ...liningFields,
        };
      });

      const swatchItems = swatchEntries.slice(0, MAX_SWATCHES).map((i) => ({
        fabricId: i.fabricId,
        fabricName: i.fabricName,
        variantName: i.variantName,
        consideredMetres: 0,
        room: i.room,
      }));

      const visitFabrics = payload.bookConsultancy
        ? swatchEntries
            .map((s) => {
              const fab = liveFabrics.find((f) => f.id === s.fabricId);
              return fab ? fabricToVisitSelection(fab, s.variantId, s.room) : null;
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x))
            .slice(0, MAX_VISIT_FABRICS)
        : [];

      const rooms =
        payload.bookConsultancy && payload.measureItems
          ? buildVisitRooms(payload.measureItems, visitFabrics)
          : undefined;
      const measurementServiceType =
        payload.bookConsultancy && payload.measureItems
          ? deriveMeasurementServiceType(payload.measureItems)
          : undefined;

      const res = await submitUnifiedSelectionRequest({
        customerName: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        preferredContactMethod: payload.preferredContactMethod,
        deliveryAddress: payload.deliveryAddress,
        pinCode: payload.pinCode,
        notes: payload.notes,
        orderItems,
        swatchItems,
        swatchDeliveryMethod: payload.swatchDeliveryMethod,
        bookConsultancy: payload.bookConsultancy,
        preferredDate: payload.preferredDate,
        timeSlot: payload.timeSlot,
        rooms,
        visitFabrics,
        measurementServiceType,
        slotCapacity: consultancyConfig.defaultSlotCapacity || 2,
      });

      const contact: ContactDetails = {
        name: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        pinCode: payload.pinCode,
        address: payload.deliveryAddress,
      };
      setSavedContact(contact);
      saveContact(contact);

      setCart([]);
      saveCart([]);

      return {
        requestCode: res.requestCode,
        orderCode: res.orderCode,
        swatchReference: res.swatchReference,
        bookingCode: res.bookingCode,
        customerName: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        deliveryAddress: payload.deliveryAddress,
        pinCode: payload.pinCode,
        notes: payload.notes || undefined,
        roomsSummary: res.roomsSummary,
        orderSubtotal: res.orderSubtotal,
        swatchCount: swatchItems.length,
        swatchDeliveryMethod:
          swatchItems.length > 0
            ? payload.bookConsultancy
              ? payload.swatchDeliveryMethod
              : 'deliver'
            : undefined,
        visitDate: payload.bookConsultancy ? payload.preferredDate : undefined,
        visitSlot: payload.bookConsultancy ? payload.timeSlot : undefined,
        measureItems: payload.measureItems?.map(getVisitItemLabel),
        measurementNeeded: res.measurementNeeded,
        savedItemsSnapshot: snapshot,
      };
    },
    [cart, consultancyConfig.defaultSlotCapacity, liningConfig, liveFabrics]
  );

  // Home Visit booking submission -> Firestore consultancyBookings + customerRequests + bookedSlots
  const handleSubmitConsultancy = useCallback(
    async (
      payload: Parameters<typeof submitConsultancyBooking>[0]
    ): Promise<ConsultancyReceipt> => {
      const res = await submitConsultancyBooking({
        ...payload,
        slotCapacity: consultancyConfig.defaultSlotCapacity || 2,
      });

      const contact: ContactDetails = {
        name: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        address: payload.address,
        pinCode: payload.pinCode,
      };
      setSavedContact(contact);
      saveContact(contact);

      return {
        bookingCode: res.bookingCode,
        requestCode: res.requestCode,
        serviceType: payload.serviceType,
        customerName: payload.customerName,
        phone: payload.phone,
        address: payload.address,
        pinCode: payload.pinCode,
        preferredDate: payload.preferredDate,
        timeSlot: payload.timeSlot,
        rooms: payload.rooms,
        selectedFabrics: payload.selectedFabrics,
        measurementServiceType: payload.measurementServiceType,
      };
    },
    [consultancyConfig.defaultSlotCapacity]
  );

  // Google Sign-In Handlers

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or could not be completed.'
      );
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  // Staff Operational Writers
  const handleUpdateSwatch = useCallback(
    async (
      swatch: SwatchRequest,
      patch: Parameters<typeof updateSwatchRequest>[1]
    ) => {
      if (!currentStaff) return;
      await updateSwatchRequest(swatch, patch, currentStaff);
    },
    [currentStaff]
  );

  const handleDeleteSwatch = useCallback(
    async (swatch: SwatchRequest) => {
      if (!currentStaff) return;
      await deleteSwatchRequest(swatch, currentStaff);
    },
    [currentStaff]
  );

  const handleCreateManualSwatch = useCallback(
    async (payload: {
      customerName: string;
      phone: string;
      address: string;
      fabricId: string;
      variantName: string;
      consideredMetres: number;
      room: string;
      notes: string;
    }) => {
      const fab =
        liveFabrics.find((f) => f.id === payload.fabricId) ?? liveFabrics[0];
      return submitSwatchOrder({
        customerName: payload.customerName,
        phone: payload.phone,
        address: payload.address,
        items: [
          {
            fabricId: fab.id,
            fabricName: fab.name,
            variantName: payload.variantName || fab.variants[0].name,
            consideredMetres: Math.max(0, payload.consideredMetres),
            room: payload.room || 'Living Room',
          },
        ],
        totalConsideredMetres: Math.max(0, payload.consideredMetres),
        notes: payload.notes,
        fabricPhotoUrl: fab.photoUrl,
      });
    },
    [liveFabrics]
  );

  const handleConvertSwatchToBooking = useCallback(
    async (
      swatch: SwatchRequest
    ): Promise<{ reference: string; requestCode: string }> => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const preferredDate = tomorrow.toISOString().slice(0, 10);

      const rooms: BookingRoomEntry[] = [
        {
          id: `rm-${Date.now()}-0`,
          name: swatch.items[0]?.room || 'Living Room',
          detail: swatch.items
            .map((i) => `${i.fabricName} (${i.variantName})`)
            .join(', '),
        },
      ];

      const res = await submitBookingOrder({
        customerName: swatch.customerName,
        phone: swatch.phone,
        email: swatch.email,
        address: swatch.address,
        preferredDate,
        timeSlot: consultancyConfig.timeSlots[0] || '10:00 AM – 12:00 PM',
        rooms,
        chosenFabrics: swatch.items.map((it) => ({ ...it })),
        notes: swatch.notes
          ? `Converted from ${swatch.reference}. ${swatch.notes}`
          : `Converted from swatch request ${swatch.reference}.`,
      });

      if (currentStaff && swatch.linkedRequestId) {
        await addRequestInternalEntry(swatch.linkedRequestId, currentStaff, {
          entryType: 'history',
          summary: `Converted swatch ${swatch.reference} to measurement booking ${res.reference} (${res.requestCode}).`,
        });
      }

      return { reference: res.reference, requestCode: res.requestCode };
    },
    [currentStaff, consultancyConfig.timeSlots]
  );

  const handleUpdateBooking = useCallback(
    async (
      booking: MeasurementBooking,
      patch: Parameters<typeof updateBooking>[1]
    ) => {
      if (!currentStaff) return;
      await updateBooking(booking, patch, currentStaff);
    },
    [currentStaff]
  );

  const handleDeleteBooking = useCallback(
    async (booking: MeasurementBooking) => {
      if (!currentStaff) return;
      await deleteBooking(booking, currentStaff);
    },
    [currentStaff]
  );

  const handleCreateManualBooking = useCallback(
    async (payload: {
      customerName: string;
      phone: string;
      address: string;
      preferredDate: string;
      timeSlot: string;
      roomName: string;
      roomDetail: string;
      assignedTo: string;
      notes: string;
    }) => {
      const res = await submitBookingOrder({
        customerName: payload.customerName,
        phone: payload.phone,
        address: payload.address,
        preferredDate: payload.preferredDate,
        timeSlot: payload.timeSlot,
        rooms: [
          {
            id: `rm-${Date.now()}`,
            name: payload.roomName || 'Living Room',
            detail: payload.roomDetail || 'Curtain / upholstery measurement',
          },
        ],
        notes: payload.notes,
      });

      if (currentStaff && payload.assignedTo) {
        const stub: MeasurementBooking = {
          id: res.bookingId,
          reference: res.reference,
          customerName: payload.customerName,
          phone: payload.phone,
          address: payload.address,
          preferredDate: payload.preferredDate,
          timeSlot: payload.timeSlot,
          rooms: [],
          status: 'New',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await updateBooking(stub, { assignedTo: payload.assignedTo }, currentStaff);
      }
      return res;
    },
    [currentStaff]
  );

  const handleUpdateVariantStock = useCallback(
    async (fabricId: string, variantId: string, nextMetres: number) => {
      if (!currentStaff) return;
      const clamped = Math.max(0, Math.round(nextMetres));
      const current = fabricOverrides[fabricId] ?? {};
      const next: FabricOverride = {
        ...current,
        variantStock: {
          ...(current.variantStock ?? {}),
          [variantId]: clamped,
        },
      };
      await saveFabricOverrideDoc(fabricId, next, currentStaff);
    },
    [currentStaff, fabricOverrides]
  );

  const handleUpdateFabricPrice = useCallback(
    async (fabricId: string, nextPrice: number) => {
      if (!currentStaff) return;
      const clamped = Math.max(100, Math.round(nextPrice));
      const current = fabricOverrides[fabricId] ?? {};
      const next: FabricOverride = {
        ...current,
        pricePerMetre: clamped,
      };
      await saveFabricOverrideDoc(fabricId, next, currentStaff);
    },
    [currentStaff, fabricOverrides]
  );

  const handleUpdateFabricMeta = useCallback(
    async (fabricId: string, patch: Partial<FabricOverride>) => {
      if (!currentStaff) return;
      const current = fabricOverrides[fabricId] ?? {};
      const next: FabricOverride = {
        ...current,
        ...patch,
      };
      await saveFabricOverrideDoc(fabricId, next, currentStaff);
    },
    [currentStaff, fabricOverrides]
  );

  const handleSaveTaxonomy = useCallback(
    async (next: TaxonomyConfig) => {
      if (!currentStaff) return;
      await saveTaxonomyDoc(next, currentStaff);
    },
    [currentStaff]
  );

  const handleResetTaxonomy = useCallback(async () => {
    if (!currentStaff) return;
    await saveTaxonomyDoc(DEFAULT_TAXONOMY_CONFIG, currentStaff);
  }, [currentStaff]);

  const handleSaveHeroConfig = useCallback(
    async (nextHero: Omit<HeroConfig, 'updatedAt'>) => {
      if (!currentStaff) return;
      await saveHeroConfig(nextHero, currentStaff);
    },
    [currentStaff]
  );

  const handleAddCustomFabric = useCallback(
    async (fabric: Fabric) => {
      if (!currentStaff) return;
      await saveCustomFabricDoc(fabric, currentStaff);
    },
    [currentStaff]
  );

  const handleDeleteCustomFabric = useCallback(
    async (fabricId: string, fabricName: string) => {
      if (!currentStaff) return;
      await deleteCustomFabricDoc(fabricId, fabricName, currentStaff);
    },
    [currentStaff]
  );

  const handleDeleteRequest = useCallback(
    async (req: CustomerRequest) => {
      if (!currentStaff) return;
      await deleteCustomerRequest(req, currentStaff);
    },
    [currentStaff]
  );

  // Unified customer session from Google Sign-In
  const effectiveCustomerSession = useMemo<CustomerSession | null>(() => {
    if (firebaseUser) {
      return {
        accountId: firebaseUser.uid,
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? undefined,
        name:
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Guest',
        mobile: savedContact?.phone ?? '',
        signedInAt: new Date().toISOString(),
      };
    }
    return null;
  }, [firebaseUser, savedContact?.phone]);

  const recentlyViewedFabrics = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => liveFabrics.find((f) => f.id === id))
        .filter((f): f is Fabric => Boolean(f)),
    [liveFabrics, recentlyViewedIds]
  );

  const activeFabric =
    liveFabrics.find((f) => f.id === selectedFabricId) ?? liveFabrics[0];
  const backLabel =
    previousRoute === 'finder'
      ? 'Back to Find Fabric'
      : previousRoute === 'cart'
        ? 'Back to Cart'
        : previousRoute === 'wishlist'
          ? 'Back to My Rooms'
          : previousRoute === 'home'
            ? 'Back to Home'
            : previousRoute === 'booking'
              ? 'Back to Home Visit'
              : previousRoute === 'calculator'
                ? 'Back to Calculator'
                : previousRoute === 'staff'
                  ? 'Back to Staff Operations'
                  : 'Back to Browse';

  const myRoomsCount = useMemo(() => {
    const names = new Set<string>();
    for (const r of projectRooms) if (r.trim()) names.add(r.trim());
    for (const item of cart) if (item.room.trim()) names.add(item.room.trim());
    return names.size;
  }, [projectRooms, cart]);

  const handleStartCoverTransition = useCallback(() => {
    markCoverSeen();
    setCoverTransitioning(true);
  }, []);

  const handleExitCoverImmediate = useCallback(() => {
    markCoverSeen();
    setCoverTransitioning(false);
    setRoute('home');
    writeHistoryHash('home', undefined, true);
  }, []);

  const handleOpenAccountFromCover = useCallback(() => {
    markCoverSeen();
    setCoverTransitioning(false);
    setRoute('account');
    writeHistoryHash('account');
  }, []);

  useEffect(() => {
    if (route !== 'cover') return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [route]);

  const showCoverOverlay = route === 'cover';
  const showStorefrontShell = route !== 'cover' || coverTransitioning;
  const viewRoute: PageRoute = route === 'cover' ? 'home' : route;

  return (
    <div
      className={`min-h-screen flex flex-col bg-page-gradient text-[#2B2B2B] ${
        showCoverOverlay ? 'h-[100dvh] overflow-hidden' : ''
      }`}
    >
      {showCoverOverlay && (
        <CoverPage
          coverObjects={heroConfig.coverObjects}
          onTransitionStart={handleStartCoverTransition}
          onTransitionComplete={handleExitCoverImmediate}
          onImmediateExit={handleExitCoverImmediate}
          onOpenAccount={handleOpenAccountFromCover}
        />
      )}

      {showStorefrontShell && (
        <div
          aria-hidden={showCoverOverlay || undefined}
          className={`flex-1 flex flex-col ${
            showCoverOverlay ? 'pointer-events-none select-none' : ''
          }`}
        >
        <Header
          currentRoute={viewRoute}
          onNavigate={navigate}
          onBrowseWithFilters={browseWithFilters}
          onOpenGeneralEnquiry={() => {
            setEnquiryDefaults({});
            setGeneralEnquiryOpen(true);
          }}
          cartCount={cart.length}
          visitCount={visitFabricIds.length}
          myRoomsCount={myRoomsCount}
          session={effectiveCustomerSession}
          searchValue={filters.search}
        />

        {visitNotice && (
          <div
            role="status"
            className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#2B2B2B] text-[#F7F2EA] text-xs px-4 py-2.5 border border-[#B08D57]/60 flex items-center gap-3"
          >
            <span>{visitNotice}</span>
            <button
              type="button"
              onClick={() => navigate('booking')}
              className="underline decoration-[#B08D57] underline-offset-4 cursor-pointer shrink-0"
            >
              Open visit
            </button>
          </div>
        )}

        <main className="flex-1">
          <div
            key={`${viewRoute}-${viewRoute === 'fabric' ? selectedFabricId : 'view'}`}
            className={showCoverOverlay ? '' : 'animate-page-enter'}
          >
          {viewRoute === 'home' && (
            <HomePage
              fabrics={liveFabrics}
              fabricCount={liveFabrics.length}
              heroConfig={heroConfig}
              wideCurtainMultiplier={heroConfig.wideCurtainMultiplier}
              onNavigate={navigate}
              onOpenFinder={openFinder}
              onBrowseWithFilters={browseWithFilters}
              onSelectFabric={(id) => openFabric(id, 'home')}
            />
          )}

        {route === 'collection' && (
          <CollectionPage
            fabrics={liveFabrics}
            filters={filters}
            sortBy={collectionSortBy}
            savedOnly={collectionSavedOnly}
            visibleCount={collectionVisibleCount}
            wishlistIds={visitFabricIds}
            activeTargetRoom={targetRoomForCollection}
            onClearTargetRoom={() => setTargetRoomForCollection(null)}
            onToggleWishlist={handleToggleVisitFabric}
            onRequestRoomAdd={(fabric, variantId, defaultMode) =>
              setRoomModal({ fabric, variantId, defaultMode })
            }
            onChangeFilters={setFilters}
            onChangeSortBy={setCollectionSortBy}
            onChangeSavedOnly={setCollectionSavedOnly}
            onChangeVisibleCount={setCollectionVisibleCount}
            onResetFilters={() => {
              setFilters(DEFAULT_FILTERS);
              setCollectionSavedOnly(false);
              setCollectionVisibleCount(12);
            }}
            onSelectFabric={(id) => openFabric(id, 'collection')}
            onOpenWhatsAppEnquiry={(prefillMessage) => {
              setEnquiryDefaults({
                defaultMethod: 'WhatsApp',
                defaultMessage: prefillMessage,
              });
              setGeneralEnquiryOpen(true);
            }}
          />
        )}

        {route === 'about' && (
          <AboutPage
            fabricCount={liveFabrics.length}
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => {
              setEnquiryDefaults({});
              setGeneralEnquiryOpen(true);
            }}
          />
        )}

        {route === 'faqs' && (
          <FaqsPage
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => {
              setEnquiryDefaults({});
              setGeneralEnquiryOpen(true);
            }}
          />
        )}

        {route === 'policies' && (
          <PoliciesPage
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => {
              setEnquiryDefaults({});
              setGeneralEnquiryOpen(true);
            }}
          />
        )}

        {route === 'calculator' && (
          <CalculatorPage
            selectedFabric={
              calculatorFabricId
                ? (liveFabrics.find((f) => f.id === calculatorFabricId) ?? null)
                : null
            }
            wideCurtainMultiplier={heroConfig.wideCurtainMultiplier}
            onClearSelectedFabric={() => setCalculatorFabricId(null)}
            onUseQuantity={(metres, fabricId) => {
              if (fabricId) {
                setPendingOrderMetres({
                  fabricId,
                  metres,
                  openModal: true,
                });
                openFabric(fabricId, 'calculator');
              } else {
                browseWithFilters({ usage: 'curtains' });
                showVisitNotice(
                  `Estimated ${metres} m ready — pick a curtain fabric to order.`
                );
              }
            }}
            onBrowseFabrics={(partial) => browseWithFilters(partial)}
            onBookMeasurement={() => navigate('booking')}
          />
        )}

        {route === 'booking' && (
          <BookingPage
            session={effectiveCustomerSession}
            firebaseUserEmail={firebaseUser?.email}
            savedContact={savedContact}
            allFabrics={liveFabrics}
            visitFabricIds={visitFabricIds}
            swatchFirstItems={swatchFirstItems}
            preselectedFabricId={preselectedConsultancyFabricId}
            onSyncVisitFabricIds={handleSyncVisitFabricIds}
            onRemoveSwatchFirstFabric={handleRemoveSwatchFirstByFabricId}
            consultancyConfig={consultancyConfig}
            bookedSlots={bookedSlots}
            onOpenWhatsAppEnquiry={(pin) => {
              setEnquiryDefaults({
                defaultMethod: 'WhatsApp',
                defaultMessage: pin
                  ? `Hello ALFY HOMES, please let me know if you can arrange a home visit or swatches for PIN code ${pin}.`
                  : 'Hello ALFY HOMES, please let me know about home visit availability in my area.',
              });
              setGeneralEnquiryOpen(true);
            }}
            onSubmitConsultancy={handleSubmitConsultancy}
            onContinueBrowsing={() => navigate('collection')}
            onGoToAccount={() => navigate('account')}
          />
        )}

        {route === 'fabric' && (
          <FabricDetailPage
            fabric={activeFabric}
            allFabrics={liveFabrics}
            session={effectiveCustomerSession}
            savedContact={savedContact}
            existingRooms={existingCartRooms}
            isSaved={visitFabricIds.includes(activeFabric.id)}
            onToggleSave={handleToggleVisitFabric}
            backLabel={backLabel}
            onBack={handleBackFromFabric}
            onSelectFabric={(id) => openFabric(id, 'collection')}
            onAddToCart={handleAddToCart}
            onRequestRoomAdd={(fabric, variantId, defaultMode, initialLiningChoice) =>
              setRoomModal({ fabric, variantId, defaultMode, initialLiningChoice })
            }
            onBookConsultancy={(fabricId) => {
              const nextIds = [
                fabricId,
                ...visitFabricIds.filter((id) => id !== fabricId),
              ].slice(0, 10);
              handleSyncVisitFabricIds(nextIds);
              setPreselectedConsultancyFabricId(fabricId);
              navigate('booking');
            }}
            onCalculateMetres={(fabricId) => {
              setCalculatorFabricId(fabricId);
              navigate('calculator');
            }}
            wideCurtainMultiplier={heroConfig.wideCurtainMultiplier}
            liningConfig={liningConfig}
            initialOrderMetres={
              pendingOrderMetres?.fabricId === activeFabric.id
                ? pendingOrderMetres.metres
                : null
            }
            openOrderModalTrigger={
              pendingOrderMetres?.fabricId === activeFabric.id &&
              pendingOrderMetres.openModal
            }
            onOrderModalTriggerConsumed={() => {
              setPendingOrderMetres((prev) =>
                prev ? { ...prev, openModal: false } : null
              );
            }}
            onSaveContact={(contact) => {
              setSavedContact(contact);
              saveContact(contact);
            }}
            onGoToCart={() => navigate('cart')}
          />
        )}

        {route === 'finder' && (
          <FabricFinderPage
            fabrics={liveFabrics}
            taxonomy={taxonomy}
            launchPayload={finderLaunch}
            controlledState={finderState}
            controlledStep={finderStep}
            onChangeState={setFinderState}
            onChangeStep={setFinderStep}
            wishlistIds={visitFabricIds}
            finderSavedIds={finderSavedIds}
            onToggleWishlist={handleToggleVisitFabric}
            onToggleFinderSaved={handleToggleFinderSaved}
            onAddToCart={handleAddToCart}
            onRequestRoomAdd={(fabric, variantId, defaultMode) =>
              setRoomModal({ fabric, variantId, defaultMode })
            }
            onSelectFabric={(id) => openFabric(id, 'finder')}
            onQuickAddSwatch={handleQuickAddSwatch}
            onGoToCart={() => navigate('cart')}
          />
        )}

        {route === 'wishlist' && (
          <MyRoomsPage
            projectRooms={projectRooms}
            cartItems={cart}
            visitFabricIds={visitFabricIds}
            allFabrics={liveFabrics}
            liningConfig={liningConfig}
            onAddRoom={handleAddRoom}
            onRemoveRoom={handleRemoveRoom}
            onRemoveCartItem={handleRemoveCartItem}
            onUpdateItemIntent={handleUpdateItemIntent}
            onUpdateMetres={handleUpdateMetres}
            onUpdateItemLining={handleUpdateItemLining}
            onToggleMeasurementNeeded={handleToggleMeasurementNeeded}
            onRemoveVisitFabric={handleToggleVisitFabric}
            onBrowseForRoom={(roomName) => {
              setTargetRoomForCollection(roomName);
              setFilters(DEFAULT_FILTERS);
              navigate('collection');
            }}
            onSelectFabric={(id) => openFabric(id, 'wishlist')}
            onGoToCart={() => navigate('cart')}
            onBookConsultancy={() => navigate('booking')}
          />
        )}

        {route === 'cart' && (
          <CartPage
            items={cart}
            allFabrics={liveFabrics}
            projectRooms={projectRooms}
            liningConfig={liningConfig}
            session={effectiveCustomerSession}
            savedContact={savedContact}
            consultancyConfig={consultancyConfig}
            bookedSlots={bookedSlots}
            onAddRoom={handleAddRoom}
            onRemoveRoom={handleRemoveRoom}
            onChangeItemRoom={handleChangeItemRoom}
            onUpdateMetres={handleUpdateMetres}
            onUpdateItemIntent={handleUpdateItemIntent}
            onUpdateItemLining={handleUpdateItemLining}
            onToggleMeasurementNeeded={handleToggleMeasurementNeeded}
            onRemoveItem={handleRemoveCartItem}
            onBrowseForRoom={(roomName) => {
              setTargetRoomForCollection(roomName);
              setFilters(DEFAULT_FILTERS);
              navigate('collection');
            }}
            onSelectFabric={(id) => openFabric(id, 'cart')}
            onContinueBrowsing={() => navigate('collection')}
            onOpenWhatsAppEnquiry={(pin) => {
              setEnquiryDefaults({
                defaultMethod: 'WhatsApp',
                defaultMessage: pin
                  ? `Hello ALFY HOMES, please let me know if you can arrange a home visit or swatches for PIN code ${pin}.`
                  : 'Hello ALFY HOMES, please let me know about home visit availability in my area.',
              });
              setGeneralEnquiryOpen(true);
            }}
            onSubmitUnifiedSelection={handleSubmitUnifiedSelection}
          />
        )}

        {route === 'account' && (
          <AccountPage
            firebaseUser={firebaseUser}
            authError={authError}
            cartCount={cart.length}
            visitCount={visitFabricIds.length}
            allFabrics={liveFabrics}
            liningConfig={liningConfig}
            customerConsultancies={customerConsultancies}
            customerOrders={customerOrders}
            onUpdateOrderLining={handleUpdateCustomerOrderLining}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onNavigate={navigate}
          />
        )}

        {route === 'staff' && (
          <StaffPage
            staffSession={staffSession}
            authLoading={staffAuthLoading}
            authError={authError}
            onGoogleSignIn={handleGoogleSignIn}
            onLogout={handleGoogleSignOut}
            fabrics={liveFabrics}
            customFabricIds={customFabricIds}
            taxonomy={taxonomy}
            customerRequests={customerRequests}
            consultancyBookings={staffConsultancies}
            consultancyConfig={consultancyConfig}
            bookedSlots={bookedSlots}
            orders={staffOrders}
            swatchRequests={swatchRequests}
            bookings={bookings}
            staffMembers={staffMembers}
            staffInvites={staffInvites}
            auditLogs={auditLogs}
            onDeleteRequest={handleDeleteRequest}
            onUpdateSwatch={handleUpdateSwatch}
            onDeleteSwatch={handleDeleteSwatch}
            onCreateManualSwatch={handleCreateManualSwatch}
            onConvertSwatchToBooking={handleConvertSwatchToBooking}
            onUpdateBooking={handleUpdateBooking}
            onDeleteBooking={handleDeleteBooking}
            onCreateManualBooking={handleCreateManualBooking}
            onUpdateVariantStock={handleUpdateVariantStock}
            onUpdateFabricPrice={handleUpdateFabricPrice}
            onUpdateFabricMeta={handleUpdateFabricMeta}
            onSaveTaxonomy={handleSaveTaxonomy}
            onResetTaxonomy={handleResetTaxonomy}
            onAddCustomFabric={handleAddCustomFabric}
            onDeleteCustomFabric={handleDeleteCustomFabric}
            onUpdateOrderLining={handleUpdateStaffOrderLining}
            heroConfig={heroConfig}
            onSaveHeroConfig={handleSaveHeroConfig}
            onInspectFabric={(id) => openFabric(id, 'staff')}
          />
        )}
        </div>
        </main>

        <Footer
          fabricCount={liveFabrics.length}
          onNavigate={navigate}
          onOpenGeneralEnquiry={() => setGeneralEnquiryOpen(true)}
          flushTop={viewRoute === 'home'}
        />
        </div>
      )}

      {showStorefrontShell && (
        <>
          <GeneralEnquiryModal
            open={generalEnquiryOpen}
            onClose={() => {
              setGeneralEnquiryOpen(false);
              setEnquiryDefaults({});
            }}
            session={effectiveCustomerSession}
            savedContact={savedContact}
            defaultMethod={enquiryDefaults.defaultMethod}
            defaultMessage={enquiryDefaults.defaultMessage}
          />

          <RoomAssignModal
            open={roomModal !== null}
            fabric={roomModal?.fabric ?? null}
            initialVariantId={roomModal?.variantId}
            initialMode={roomModal?.defaultMode}
            initialRoom={targetRoomForCollection ?? undefined}
            initialLiningChoice={roomModal?.initialLiningChoice}
            liningConfig={liningConfig}
            existingRooms={existingCartRooms}
            currentSwatchCount={countSwatchItems(cart)}
            onClose={() => setRoomModal(null)}
            onConfirm={(payload) => {
              handleAddToCart(payload);
            }}
          />
        </>
      )}
    </div>
  );
}
