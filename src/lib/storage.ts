import type { CartItem, ContactDetails } from '../types';

export const STORAGE_KEYS = {
  cart: 'alfy-cart-v1',
  projectRooms: 'alfy-project-rooms-v1',
  wishlistIds: 'alfy-wishlist-v1',
  visitFabricIds: 'alfy-visit-fabrics-v1',
  finderSavedIds: 'alfy-finder-saved-v1',
  recentlyViewedIds: 'alfy-recent-fabrics-v1',
  contact: 'alfy-contact-v1',
  coverSeen: 'alfy-cover-seen-v3',
} as const;

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// Cart (localStorage)
export function loadCart(): CartItem[] {
  return safeJsonParse<CartItem[]>(localStorage.getItem(STORAGE_KEYS.cart), []);
}

export function saveCart(items: CartItem[]): void {
  localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(items));
}

// Explicit Project Rooms in Cart (preserved even when temporarily empty until deleted)
export function loadProjectRooms(): string[] {
  return safeJsonParse<string[]>(localStorage.getItem(STORAGE_KEYS.projectRooms), []);
}

export function saveProjectRooms(rooms: string[]): void {
  localStorage.setItem(STORAGE_KEYS.projectRooms, JSON.stringify(rooms));
}

// Wishlist / Saved Fabrics (localStorage + synced to Firestore when signed in)
export function loadWishlistIds(): string[] {
  return safeJsonParse<string[]>(localStorage.getItem(STORAGE_KEYS.wishlistIds), []);
}

export function saveWishlistIds(ids: string[]): void {
  localStorage.setItem(STORAGE_KEYS.wishlistIds, JSON.stringify(ids));
}

// Home visit fabric shortlist (max 10 fabrics)
export function loadVisitFabricIds(): string[] {
  const parsed = safeJsonParse<string[]>(localStorage.getItem(STORAGE_KEYS.visitFabricIds), []);
  return Array.isArray(parsed) ? Array.from(new Set(parsed.filter(Boolean))).slice(0, 10) : [];
}

export function saveVisitFabricIds(ids: string[]): void {
  const clean = Array.from(new Set(ids.filter(Boolean))).slice(0, 10);
  localStorage.setItem(STORAGE_KEYS.visitFabricIds, JSON.stringify(clean));
}

// Fabric Finder Saved Selections (for easy access in Consultancy Step 1)
export function loadFinderSavedIds(): string[] {
  return safeJsonParse<string[]>(localStorage.getItem(STORAGE_KEYS.finderSavedIds), []);
}

export function saveFinderSavedIds(ids: string[]): void {
  localStorage.setItem(STORAGE_KEYS.finderSavedIds, JSON.stringify(ids));
}

// Recently viewed fabrics (last 8)
export function loadRecentlyViewedIds(): string[] {
  return safeJsonParse<string[]>(localStorage.getItem(STORAGE_KEYS.recentlyViewedIds), []);
}

export function saveRecentlyViewedIds(ids: string[]): void {
  localStorage.setItem(STORAGE_KEYS.recentlyViewedIds, JSON.stringify(ids.slice(0, 8)));
}

// Contact details (localStorage convenience prefill)
export function loadContact(): ContactDetails | null {
  return safeJsonParse<ContactDetails | null>(localStorage.getItem(STORAGE_KEYS.contact), null);
}

export function saveContact(contact: ContactDetails): void {
  localStorage.setItem(STORAGE_KEYS.contact, JSON.stringify(contact));
}

// Cover seen (localStorage — show only on first visit, with sessionStorage mirror fallback)
export function hasSeenCover(): boolean {
  try {
    return (
      localStorage.getItem(STORAGE_KEYS.coverSeen) === '1' ||
      sessionStorage.getItem(STORAGE_KEYS.coverSeen) === '1'
    );
  } catch {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.coverSeen) === '1';
    } catch {
      return false;
    }
  }
}

export function markCoverSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.coverSeen, '1');
  } catch {
    // Ignore restricted storage frames
  }
  try {
    sessionStorage.setItem(STORAGE_KEYS.coverSeen, '1');
  } catch {
    // Ignore restricted storage frames
  }
}

export function generateReference(prefix: 'SW' | 'MV' | 'REQ' | 'CON' | 'ORD'): string {
  const num = 1000 + Math.floor(Math.random() * 8999);
  return `${prefix}-${num}`;
}
