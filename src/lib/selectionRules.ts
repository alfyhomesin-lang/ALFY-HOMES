import type {
  CartItem,
  FabricOrder,
  OrderStatus,
  SavedItemCategory,
  SavedItemIntent,
} from '../types';

export const MAX_SWATCHES = 5;

export const SAVED_CATEGORY_OPTIONS: { id: SavedItemCategory; label: string }[] = [
  { id: 'curtains', label: 'Curtains' },
  { id: 'sheers', label: 'Sheers' },
  { id: 'upholstery', label: 'Upholstery' },
  { id: 'light-upholstery', label: 'Light Upholstery' },
];

export const ORDER_HOLD_BLOCKED_STATUSES: readonly OrderStatus[] = [
  'In Preparation',
  'Dispatched',
  'Delivered',
];

export function getItemIntent(item: Pick<CartItem, 'intent' | 'mode'>): SavedItemIntent {
  if (item.intent === 'order' || item.intent === 'swatch') {
    return item.intent;
  }
  return item.mode === 'swatch' ? 'swatch' : 'order';
}

export function getItemCategory(
  item: Pick<CartItem, 'category' | 'mode'>
): SavedItemCategory {
  if (
    item.category === 'curtains' ||
    item.category === 'sheers' ||
    item.category === 'upholstery' ||
    item.category === 'light-upholstery'
  ) {
    return item.category;
  }
  if (item.mode === 'sheers') return 'sheers';
  if (item.mode === 'upholstery') return 'upholstery';
  return 'curtains';
}

export function getCategoryLabel(category: SavedItemCategory): string {
  return (
    SAVED_CATEGORY_OPTIONS.find((opt) => opt.id === category)?.label ?? 'Curtains'
  );
}

export function countSwatchItems(items: Pick<CartItem, 'intent' | 'mode'>[]): number {
  let count = 0;
  for (const item of items) {
    if (getItemIntent(item) === 'swatch') count += 1;
  }
  return count;
}

export function canAddAnotherSwatch(
  items: Pick<CartItem, 'id' | 'intent' | 'mode'>[],
  targetItemId?: string
): { allowed: boolean; currentCount: number; message?: string } {
  const currentCount = countSwatchItems(items);
  if (targetItemId) {
    const existing = items.find((i) => i.id === targetItemId);
    if (existing && getItemIntent(existing) === 'swatch') {
      return { allowed: true, currentCount };
    }
  }
  if (currentCount >= MAX_SWATCHES) {
    return {
      allowed: false,
      currentCount,
      message: `You can choose up to ${MAX_SWATCHES} swatches at a time. Switch one swatch to "Order fabric" or remove one first.`,
    };
  }
  return { allowed: true, currentCount };
}

export function isOrderWaitingForMeasurement(
  order: Pick<FabricOrder, 'measurementNeeded' | 'measurementsCompleted'>
): boolean {
  return Boolean(order.measurementNeeded) && !order.measurementsCompleted;
}

export function canTransitionOrderStatus(
  order: Pick<FabricOrder, 'measurementNeeded' | 'measurementsCompleted'>,
  nextStatus: OrderStatus
): boolean {
  if (!isOrderWaitingForMeasurement(order)) return true;
  return !ORDER_HOLD_BLOCKED_STATUSES.includes(nextStatus);
}

export interface RoomSelectionGroup {
  roomName: string;
  items: CartItem[];
  orderItems: CartItem[];
  swatchItems: CartItem[];
  orderMetres: number;
  orderSubtotal: number;
}

export function groupSelectionByRoom(
  items: CartItem[],
  projectRooms: string[] = [],
  includeEmptyRooms = false
): RoomSelectionGroup[] {
  const map = new Map<string, CartItem[]>();
  if (includeEmptyRooms) {
    for (const r of projectRooms) {
      const clean = r.trim();
      if (clean && !map.has(clean)) map.set(clean, []);
    }
  }
  for (const item of items) {
    const room = item.room?.trim() || 'Select Later';
    const existing = map.get(room) ?? [];
    existing.push(item);
    map.set(room, existing);
  }

  return Array.from(map.entries()).map(([roomName, roomItems]) => {
    const orderItems = roomItems.filter((i) => getItemIntent(i) === 'order');
    const swatchItems = roomItems.filter((i) => getItemIntent(i) === 'swatch');
    const orderMetres = orderItems.reduce(
      (sum, i) => sum + Math.max(0, Number(i.metres) || 0),
      0
    );
    const orderSubtotal = orderItems.reduce(
      (sum, i) => sum + Math.max(0, Number(i.metres) || 0) * Math.max(0, Number(i.pricePerMetre) || 0),
      0
    );
    return {
      roomName,
      items: roomItems,
      orderItems,
      swatchItems,
      orderMetres,
      orderSubtotal,
    };
  });
}
