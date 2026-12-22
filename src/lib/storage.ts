import type {
  CartItem,
  ContactDetails,
  CustomerAccount,
  CustomerSession,
} from '../types';

export const STORAGE_KEYS = {
  cart: 'alfy-cart-v1',
  projectRooms: 'alfy-project-rooms-v1',
  wishlistIds: 'alfy-wishlist-v1',
  finderSavedIds: 'alfy-finder-saved-v1',
  recentlyViewedIds: 'alfy-recent-fabrics-v1',
  contact: 'alfy-contact-v1',
  accounts: 'alfy-accounts-v1',
  session: 'alfy-session-v1',
  coverSeen: 'alfy-cover-seen-v1',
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

// Customer storefront accounts (localStorage, hashed passwords only)
export function loadAccounts(): CustomerAccount[] {
  return safeJsonParse<CustomerAccount[]>(localStorage.getItem(STORAGE_KEYS.accounts), []);
}

export function saveAccounts(accounts: CustomerAccount[]): void {
  localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(accounts));
}

// Signed-in customer storefront session (sessionStorage)
export function loadSession(): CustomerSession | null {
  return safeJsonParse<CustomerSession | null>(sessionStorage.getItem(STORAGE_KEYS.session), null);
}

export function saveSession(session: CustomerSession | null): void {
  if (!session) {
    sessionStorage.removeItem(STORAGE_KEYS.session);
  } else {
    sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  }
}

// Cover seen (sessionStorage — tab session only)
export function hasSeenCover(): boolean {
  return sessionStorage.getItem(STORAGE_KEYS.coverSeen) === '1';
}

export function markCoverSeen(): void {
  sessionStorage.setItem(STORAGE_KEYS.coverSeen, '1');
}

export function generateReference(prefix: 'SW' | 'MV' | 'REQ' | 'CON' | 'ORD'): string {
  const num = 1000 + Math.floor(Math.random() * 8999);
  return `${prefix}-${num}`;
}
