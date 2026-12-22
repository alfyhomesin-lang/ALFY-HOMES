import { useCallback, useEffect, useMemo, useState } from 'react';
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
  type SubmittedOrderReceipt,
  type SubmittedSwatchReceipt,
} from './components/CartPage';
import { CollectionPage } from './components/CollectionPage';
import { FabricDetailPage } from './components/FabricDetailPage';
import { FabricFinderPage } from './components/FabricFinderPage';
import { Footer } from './components/Footer';
import { GeneralEnquiryModal } from './components/GeneralEnquiryModal';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import {
  AboutPage,
  CollectionsPage,
  FaqsPage,
  ForYourHomePage,
  PoliciesPage,
  WishlistPage,
} from './components/InfoPages';
import { RoomAssignModal } from './components/RoomAssignModal';
import { StaffPage } from './components/StaffPage';
import { FABRICS } from './data/fabrics';
import { DEFAULT_TAXONOMY_CONFIG } from './data/finderTaxonomy';
import { auth, googleProvider } from './lib/firebase';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  DEFAULT_HERO_CONFIG,
  addRequestInternalEntry,
  deleteBooking,
  deleteCustomerRequest,
  deleteCustomFabricDoc,
  deleteSwatchRequest,
  requestCustomerConsultancyCancel,
  requestCustomerConsultancyReschedule,
  resolveStaffSession,
  saveConsultancyConfig,
  saveCustomFabricDoc,
  saveFabricOverrideDoc,
  saveHeroConfig,
  saveTaxonomyDoc,
  saveUserSavedData,
  submitBookingOrder,
  submitConsultancyBooking,
  submitFabricOrder,
  submitSwatchOrder,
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
  updateSwatchRequest,
  type StaffSessionResult,
} from './lib/firestoreService';
import {
  loadAccounts,
  loadCart,
  loadContact,
  loadFinderSavedIds,
  loadProjectRooms,
  loadRecentlyViewedIds,
  loadSession,
  loadWishlistIds,
  markCoverSeen,
  saveAccounts,
  saveCart,
  saveContact,
  saveFinderSavedIds,
  saveProjectRooms,
  saveRecentlyViewedIds,
  saveSession,
  saveWishlistIds,
} from './lib/storage';
import type {
  BookedSlotDoc,
  BookingRoomEntry,
  CartItem,
  CartItemMode,
  CollectionFilters,
  ConsultancyAvailabilityConfig,
  ConsultancyBooking,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancySwatchSelection,
  ContactDetails,
  CustomerAccount,
  CustomerRequest,
  CustomerSession,
  Fabric,
  FabricOrder,
  FabricOverride,
  HeroConfig,
  MeasurementBooking,
  MeasurementServiceType,
  PageRoute,
  PreferredContactMethod,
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
  cover: 'ALFY HOMES — Bring Store at Your Home | Furnishing Fabrics',
  home: 'ALFY HOMES — Bring Store at Your Home | Curated Furnishing Fabrics',
  collection: 'Shop Furnishing Fabrics | ALFY HOMES',
  fabric: 'Fabric Specification | ALFY HOMES',
  finder: 'Smart Fabric Finder | ALFY HOMES',
  collections: 'Curated Fabric Collections | ALFY HOMES',
  'for-your-home': 'For Your Home — Room & Space Fabric Guide | ALFY HOMES',
  about: 'About ALFY HOMES — Bring Store at Your Home',
  faqs: 'Frequently Asked Questions | ALFY HOMES',
  policies: 'Shipping, Returns & Policies | ALFY HOMES',
  wishlist: 'Saved Fabrics & Wishlist | ALFY HOMES',
  calculator: 'Curtain Metre Calculator | ALFY HOMES',
  cart: 'Room-Wise Project Bag | ALFY HOMES',
  booking: 'Consultancy — Bring Store at Your Home | ALFY HOMES',
  account: 'Customer Account | ALFY HOMES',
  staff: 'Operations Console | ALFY HOMES',
};

const VALID_ROUTES = new Set<PageRoute>([
  'home',
  'cover',
  'collection',
  'fabric',
  'finder',
  'collections',
  'for-your-home',
  'about',
  'faqs',
  'policies',
  'wishlist',
  'calculator',
  'cart',
  'booking',
  'account',
  'staff',
]);

function parseRouteFromLocation(): { route: PageRoute; fabricId?: string } {
  try {
    const raw = window.location.hash.replace(/^#\/?/, '').trim();
    if (!raw) return { route: 'home' };
    if (raw.startsWith('fabric/')) {
      const fid = decodeURIComponent(raw.slice('fabric/'.length)).trim();
      if (fid) return { route: 'fabric', fabricId: fid };
    }
    const base = raw.split('/')[0] as PageRoute;
    if (base === 'cover') return { route: 'home' };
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
  const [previousRoute, setPreviousRoute] = useState<PageRoute>('collection');
  const [selectedFabricId, setSelectedFabricId] = useState<string>(
    initialLoc.fabricId ?? FABRICS[0].id
  );
  const [filters, setFilters] = useState<CollectionFilters>(DEFAULT_FILTERS);
  const [generalEnquiryOpen, setGeneralEnquiryOpen] = useState(false);

  // Storefront shopper browser state
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [projectRooms, setProjectRooms] = useState<string[]>(() =>
    loadProjectRooms()
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    loadWishlistIds()
  );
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
  } | null>(null);

  const [savedContact, setSavedContact] = useState<ContactDetails | null>(() =>
    loadContact()
  );
  const [accounts, setAccounts] = useState<CustomerAccount[]>(() =>
    loadAccounts()
  );
  const [session, setSession] = useState<CustomerSession | null>(() =>
    loadSession()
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
      if (remote.savedFabricIds.length > 0) {
        setWishlistIds((prev) => {
          const merged = Array.from(
            new Set([...prev, ...remote.savedFabricIds])
          );
          saveWishlistIds(merged);
          return merged;
        });
      }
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

  // Merged live fabric catalogue
  const liveFabrics = useMemo<Fabric[]>(() => {
    const combined = [...customFabrics, ...FABRICS];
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
      };
    });
  }, [customFabrics, fabricOverrides]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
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
      if (parsed.fabricId) {
        setSelectedFabricId(parsed.fabricId);
      }
      setRoute(parsed.route);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    const resolved: PageRoute = next === 'cover' ? 'home' : next;
    markCoverSeen();
    setRoute(resolved);
    writeHistoryHash(resolved);
  }, []);

  const openFabric = useCallback(
    (fabricId: string, origin?: PageRoute) => {
      const from = origin ?? route;
      markCoverSeen();
      setPreviousRoute(from === 'fabric' || from === 'cover' ? 'collection' : from);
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
      previousRoute === 'wishlist' ||
      previousRoute === 'collections' ||
      previousRoute === 'for-your-home' ||
      previousRoute === 'staff'
        ? previousRoute
        : 'collection';
    setRoute(target);
    writeHistoryHash(target);
  }, [previousRoute]);

  const browseWithFilters = useCallback((partial: Partial<CollectionFilters>) => {
    markCoverSeen();
    setFilters({ ...DEFAULT_FILTERS, ...partial });
    setRoute('collection');
    writeHistoryHash('collection');
  }, []);

  // Room Management & Wishlist Handlers
  const existingCartRooms = useMemo(() => {
    const set = new Set<string>(projectRooms);
    for (const item of cart) {
      if (item.room.trim()) set.add(item.room.trim());
    }
    return Array.from(set);
  }, [projectRooms, cart]);

  const handleAddRoom = useCallback(
    (roomName: string) => {
      const clean = roomName.trim();
      if (!clean) return;
      setProjectRooms((prev) => {
        if (prev.includes(clean)) return prev;
        const next = [...prev, clean];
        saveProjectRooms(next);
        if (firebaseUser) {
          void saveUserSavedData(firebaseUser.uid, wishlistIds, next);
        }
        return next;
      });
    },
    [firebaseUser, wishlistIds]
  );

  const handleRemoveRoom = useCallback(
    (roomName: string) => {
      setCart((prev) => {
        const next = prev.filter((item) => item.room !== roomName);
        saveCart(next);
        return next;
      });
      setProjectRooms((prev) => {
        const next = prev.filter((r) => r !== roomName);
        saveProjectRooms(next);
        if (firebaseUser) {
          void saveUserSavedData(firebaseUser.uid, wishlistIds, next);
        }
        return next;
      });
    },
    [firebaseUser, wishlistIds]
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

  const handleToggleWishlist = useCallback(
    (fabricId: string) => {
      setWishlistIds((prev) => {
        const has = prev.includes(fabricId);
        const next = has
          ? prev.filter((id) => id !== fabricId)
          : [...prev, fabricId];
        saveWishlistIds(next);
        if (firebaseUser) {
          void saveUserSavedData(firebaseUser.uid, next, projectRooms);
        }
        return next;
      });
    },
    [firebaseUser, projectRooms]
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
      metres: number;
      note?: string;
    }) => {
      const cleanRoom = payload.room.trim() || 'Living Room';
      handleAddRoom(cleanRoom);
      const variant =
        payload.fabric.variants.find((v) => v.id === payload.variantId) ??
        payload.fabric.variants[0];

      setCart((prev) => {
        const existingIdx = prev.findIndex(
          (i) =>
            i.room === cleanRoom &&
            i.fabricId === payload.fabric.id &&
            i.variantId === variant.id &&
            i.mode === payload.mode
        );

        let next: CartItem[];
        if (existingIdx >= 0) {
          next = prev.map((item, idx) => {
            if (idx !== existingIdx) return item;
            return {
              ...item,
              metres:
                item.mode === 'swatch' ? 0 : item.metres + payload.metres,
              note: payload.note ?? item.note,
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
            mode: payload.mode,
            metres: payload.mode === 'swatch' ? 0 : payload.metres,
            note: payload.note,
            addedAt: new Date().toISOString(),
          };
          next = [...prev, entry];
        }
        saveCart(next);
        return next;
      });
    },
    [handleAddRoom]
  );

  const handleQuickAddSwatch = useCallback(
    (fabric: Fabric, roomLabel: string) => {
      handleAddToCart({
        room: roomLabel,
        fabric,
        variantId: fabric.variants[0].id,
        mode: 'swatch',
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

  const handleRemoveCartItem = useCallback((itemId: string) => {
    setCart((prev) => {
      const next = prev.filter((i) => i.id !== itemId);
      saveCart(next);
      return next;
    });
  }, []);

  // Room-Wise Fabric Order Submission -> Firestore orders + customerRequests
  const handleSubmitFabricOrder = useCallback(
    async (payload: {
      customerName: string;
      phone: string;
      email?: string;
      preferredContactMethod: PreferredContactMethod;
      deliveryAddress: string;
      pinCode: string;
      notes: string;
    }): Promise<SubmittedOrderReceipt> => {
      const orderItems = cart.map((i) => ({
        fabricId: i.fabricId,
        fabricName: i.fabricName,
        fabricSku: i.fabricSku,
        variantId: i.variantId,
        variantName: i.variantName,
        mode: i.mode,
        metres: i.metres,
        pricePerMetre: i.pricePerMetre,
        room: i.room,
        note: i.note,
      }));

      const res = await submitFabricOrder({
        customerName: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        preferredContactMethod: payload.preferredContactMethod,
        deliveryAddress: payload.deliveryAddress,
        pinCode: payload.pinCode,
        items: orderItems,
        notes: payload.notes,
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

      // Clear ordered items from room cart cleanly
      setCart([]);
      saveCart([]);

      return {
        orderCode: res.orderCode,
        requestCode: res.requestCode,
        customerName: payload.customerName,
        deliveryAddress: payload.deliveryAddress,
        pinCode: payload.pinCode,
        roomsSummary: res.roomsSummary,
        subtotal: res.subtotal,
      };
    },
    [cart]
  );

  // Storefront Swatch Request -> Firestore swatchRequests + customerRequests
  const handleSubmitSwatchRequest = useCallback(
    async (payload: {
      customerName: string;
      phone: string;
      email?: string;
      preferredContactMethod: PreferredContactMethod;
      address: string;
      consideredByItem: Record<string, number>;
      selectedItemIds: string[];
      notes: string;
    }): Promise<SubmittedSwatchReceipt> => {
      const selectedItems = cart
        .filter((i) => payload.selectedItemIds.includes(i.id))
        .map((i) => ({
          fabricId: i.fabricId,
          fabricName: i.fabricName,
          variantName: i.variantName,
          consideredMetres: payload.consideredByItem[i.id] ?? i.metres,
          room: i.room,
        }));

      const totalConsideredMetres = selectedItems.reduce(
        (sum, it) => sum + it.consideredMetres,
        0
      );

      const primaryFabric = liveFabrics.find(
        (f) => f.id === selectedItems[0]?.fabricId
      );

      const res = await submitSwatchOrder({
        customerName: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        preferredContactMethod: payload.preferredContactMethod,
        address: payload.address,
        items: selectedItems,
        totalConsideredMetres,
        notes: payload.notes,
        fabricPhotoUrl: primaryFabric?.photoUrl,
      });

      const contact: ContactDetails = {
        name: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        address: payload.address,
      };
      setSavedContact(contact);
      saveContact(contact);

      return {
        reference: res.reference,
        requestCode: res.requestCode,
        customerName: payload.customerName,
        address: payload.address,
        itemCount: selectedItems.length,
        totalConsideredMetres,
      };
    },
    [cart, liveFabrics]
  );

  // Consultancy Submission (Swatch / Measurement / Combined) -> Firestore atomic transaction
  const handleSubmitConsultancy = useCallback(
    async (payload: {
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
    }): Promise<ConsultancyReceipt> => {
      const res = await submitConsultancyBooking({
        ...payload,
        slotCapacity: consultancyConfig.defaultSlotCapacity,
      });

      const contact: ContactDetails = {
        name: payload.customerName,
        phone: payload.phone,
        email: payload.email,
        pinCode: payload.pinCode,
        address: payload.address,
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

  // Account Handlers
  const handleRegister = useCallback((account: CustomerAccount) => {
    setAccounts((prev) => {
      const next = [...prev, account];
      saveAccounts(next);
      return next;
    });
  }, []);

  const handleSignIn = useCallback((nextSession: CustomerSession) => {
    setSession(nextSession);
    saveSession(nextSession);
  }, []);

  const handleSignOut = useCallback(() => {
    setSession(null);
    saveSession(null);
  }, []);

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

  // Unified customer session for UI convenience
  const effectiveCustomerSession = useMemo<CustomerSession | null>(() => {
    if (session) return session;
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
  }, [session, firebaseUser, savedContact?.phone]);

  const wishlistFabrics = useMemo(
    () => liveFabrics.filter((f) => wishlistIds.includes(f.id)),
    [liveFabrics, wishlistIds]
  );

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
      ? 'Back to Fabric Finder'
      : previousRoute === 'cart'
        ? 'Back to room cart'
        : previousRoute === 'home'
          ? 'Back to home'
          : previousRoute === 'wishlist'
            ? 'Back to saved fabrics'
            : previousRoute === 'collections'
              ? 'Back to collections'
              : previousRoute === 'for-your-home'
                ? 'Back to For Your Home'
                : previousRoute === 'staff'
                  ? 'Back to staff dashboard'
                  : 'Back to collection';

  // Ensure imported saveConsultancyConfig is recognized cleanly if needed elsewhere
  void saveConsultancyConfig;

  return (
    <div className="min-h-screen flex flex-col bg-page-gradient text-[#171717]">
      <Header
        currentRoute={route}
        onNavigate={navigate}
        onBrowseWithFilters={browseWithFilters}
        onOpenGeneralEnquiry={() => setGeneralEnquiryOpen(true)}
        cartCount={cart.length}
        wishlistCount={wishlistIds.length}
        session={effectiveCustomerSession}
      />

      <main className="flex-1">
        <div
          key={`${route}-${route === 'fabric' ? selectedFabricId : 'view'}`}
          className="animate-page-enter"
        >
        {route === 'home' && (
          <HomePage
            fabrics={liveFabrics}
            fabricCount={liveFabrics.length}
            heroConfig={heroConfig}
            onNavigate={navigate}
            onBrowseWithFilters={browseWithFilters}
            onSelectFabric={(id) => openFabric(id, 'home')}
          />
        )}

        {route === 'collection' && (
          <CollectionPage
            fabrics={liveFabrics}
            filters={filters}
            wishlistIds={wishlistIds}
            recentlyViewedFabrics={recentlyViewedFabrics}
            activeTargetRoom={targetRoomForCollection}
            onClearTargetRoom={() => setTargetRoomForCollection(null)}
            onToggleWishlist={handleToggleWishlist}
            onRequestRoomAdd={(fabric, variantId, defaultMode) =>
              setRoomModal({ fabric, variantId, defaultMode })
            }
            onChangeFilters={setFilters}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onSelectFabric={(id) => openFabric(id, 'collection')}
          />
        )}

        {route === 'collections' && (
          <CollectionsPage
            fabrics={liveFabrics}
            onBrowseCollection={(tag) => browseWithFilters({ collectionTag: tag })}
            onNavigate={navigate}
          />
        )}

        {route === 'for-your-home' && (
          <ForYourHomePage
            fabrics={liveFabrics}
            onBrowseWithFilters={browseWithFilters}
            onSelectFabric={(id) => openFabric(id, 'for-your-home')}
            onNavigate={navigate}
          />
        )}

        {route === 'about' && (
          <AboutPage
            fabricCount={liveFabrics.length}
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => setGeneralEnquiryOpen(true)}
          />
        )}

        {route === 'faqs' && (
          <FaqsPage
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => setGeneralEnquiryOpen(true)}
          />
        )}

        {route === 'policies' && (
          <PoliciesPage
            onNavigate={navigate}
            onOpenGeneralEnquiry={() => setGeneralEnquiryOpen(true)}
          />
        )}

        {route === 'wishlist' && (
          <WishlistPage
            wishlistFabrics={wishlistFabrics}
            onToggleWishlist={handleToggleWishlist}
            onSelectFabric={(id) => openFabric(id, 'wishlist')}
            onRequestRoomAdd={(fabric, variantId, defaultMode) =>
              setRoomModal({ fabric, variantId, defaultMode })
            }
            onNavigate={navigate}
          />
        )}

        {route === 'fabric' && (
          <FabricDetailPage
            fabric={activeFabric}
            allFabrics={liveFabrics}
            session={effectiveCustomerSession}
            savedContact={savedContact}
            existingRooms={existingCartRooms}
            isSaved={wishlistIds.includes(activeFabric.id)}
            onToggleSave={handleToggleWishlist}
            backLabel={backLabel}
            onBack={handleBackFromFabric}
            onSelectFabric={(id) => openFabric(id, 'collection')}
            onAddToCart={handleAddToCart}
            onGoToCart={() => navigate('cart')}
          />
        )}

        {route === 'finder' && (
          <FabricFinderPage
            fabrics={liveFabrics}
            taxonomy={taxonomy}
            wishlistIds={wishlistIds}
            finderSavedIds={finderSavedIds}
            onToggleWishlist={handleToggleWishlist}
            onToggleFinderSaved={handleToggleFinderSaved}
            onRequestRoomAdd={(fabric, variantId, defaultMode) =>
              setRoomModal({ fabric, variantId, defaultMode })
            }
            onSelectFabric={(id) => openFabric(id, 'finder')}
            onQuickAddSwatch={handleQuickAddSwatch}
            onGoToCart={() => navigate('cart')}
          />
        )}

        {route === 'calculator' && (
          <CalculatorPage
            onBrowseFabrics={browseWithFilters}
            onBookMeasurement={() => navigate('booking')}
          />
        )}

        {route === 'cart' && (
          <CartPage
            items={cart}
            allFabrics={liveFabrics}
            projectRooms={projectRooms}
            session={effectiveCustomerSession}
            savedContact={savedContact}
            onAddRoom={handleAddRoom}
            onRemoveRoom={handleRemoveRoom}
            onChangeItemRoom={handleChangeItemRoom}
            onUpdateMetres={handleUpdateMetres}
            onRemoveItem={handleRemoveCartItem}
            onBrowseForRoom={(roomName) => {
              setTargetRoomForCollection(roomName);
              setFilters(DEFAULT_FILTERS);
              navigate('collection');
            }}
            onSelectFabric={(id) => openFabric(id, 'cart')}
            onContinueBrowsing={() => navigate('collection')}
            onGoToBooking={() => navigate('booking')}
            onSubmitSwatchRequest={handleSubmitSwatchRequest}
            onSubmitFabricOrder={handleSubmitFabricOrder}
          />
        )}

        {route === 'booking' && (
          <BookingPage
            session={effectiveCustomerSession}
            firebaseUserEmail={firebaseUser?.email}
            savedContact={savedContact}
            cartItems={cart}
            allFabrics={liveFabrics}
            wishlistIds={wishlistIds}
            finderSavedIds={finderSavedIds}
            consultancyConfig={consultancyConfig}
            bookedSlots={bookedSlots}
            onSubmitConsultancy={handleSubmitConsultancy}
            onContinueBrowsing={() => navigate('collection')}
            onGoToAccount={() => navigate('account')}
          />
        )}

        {route === 'account' && (
          <AccountPage
            session={session}
            firebaseUser={firebaseUser}
            authError={authError}
            accounts={accounts}
            cartCount={cart.length}
            customerConsultancies={customerConsultancies}
            customerOrders={customerOrders}
            wishlistFabrics={wishlistFabrics}
            consultancyConfig={consultancyConfig}
            bookedSlots={bookedSlots}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onRequestReschedule={requestCustomerConsultancyReschedule}
            onRequestCancel={requestCustomerConsultancyCancel}
            onRemoveWishlist={handleToggleWishlist}
            onOpenFabric={(id) => openFabric(id, 'account')}
            onRegister={handleRegister}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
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
        flushTop={route === 'home'}
      />

      <GeneralEnquiryModal
        open={generalEnquiryOpen}
        onClose={() => setGeneralEnquiryOpen(false)}
        session={effectiveCustomerSession}
        savedContact={savedContact}
      />

      <RoomAssignModal
        open={roomModal !== null}
        fabric={roomModal?.fabric ?? null}
        initialVariantId={roomModal?.variantId}
        initialMode={roomModal?.defaultMode}
        initialRoom={targetRoomForCollection ?? undefined}
        existingRooms={existingCartRooms}
        onClose={() => setRoomModal(null)}
        onConfirm={(payload) => {
          handleAddToCart(payload);
        }}
      />
    </div>
  );
}
