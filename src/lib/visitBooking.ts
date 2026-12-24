import type {
  ConsultancyAvailabilityConfig,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancySwatchSelection,
  Fabric,
} from '../types';

export const MAX_VISIT_FABRICS = 10;

export const VISIT_MEASURE_ITEMS = [
  { id: 'curtains', label: 'Curtains' },
  { id: 'sheers', label: 'Sheers' },
  { id: 'blinds', label: 'Blinds' },
  { id: 'sofa', label: 'Sofa' },
  { id: 'upholstery', label: 'Upholstery' },
] as const;

export type VisitMeasureItemId = (typeof VISIT_MEASURE_ITEMS)[number]['id'];

export function getVisitItemLabel(id: VisitMeasureItemId): string {
  return VISIT_MEASURE_ITEMS.find((it) => it.id === id)?.label ?? id;
}

export function deriveVisitServiceType(
  selectedMeasureItems: VisitMeasureItemId[],
  selectedFabricCount: number
): ConsultancyServiceType {
  if (selectedMeasureItems.length > 0 && selectedFabricCount > 0) {
    return 'combined';
  }
  if (selectedMeasureItems.length > 0) {
    return 'measurement';
  }
  return 'swatch';
}

export function buildVisitRooms(
  selectedMeasureItems: VisitMeasureItemId[],
  selectedFabrics: ConsultancySwatchSelection[]
): ConsultancyRoomSpec[] {
  if (selectedMeasureItems.length === 0) {
    return [
      {
        id: 'visit-swatches',
        roomName: 'Swatch review at home',
        serviceNeeded: 'Swatch viewing',
        details:
          selectedFabrics.length > 0
            ? `${selectedFabrics.length} selected fabric${selectedFabrics.length === 1 ? '' : 's'} to bring`
            : 'General home fabric review',
        swatchFabricIds: selectedFabrics.map((f) => f.fabricId).slice(0, MAX_VISIT_FABRICS),
      },
    ];
  }

  return selectedMeasureItems.slice(0, 20).map((itemId) => {
    const label = getVisitItemLabel(itemId);
    return {
      id: `visit-${itemId}`,
      roomName: label,
      serviceNeeded: `${label} measurement`,
      details: `Measure ${label.toLowerCase()} during home visit`,
      swatchFabricIds: selectedFabrics.map((f) => f.fabricId).slice(0, MAX_VISIT_FABRICS),
    };
  });
}

export function deriveMeasurementServiceType(
  selectedMeasureItems: VisitMeasureItemId[]
):
  | 'Curtain Measurements'
  | 'Sheer Measurements'
  | 'Sofa Measurements'
  | 'Other Furniture Measurements'
  | 'Multiple Requirements'
  | undefined {
  if (selectedMeasureItems.length === 0) return undefined;
  if (selectedMeasureItems.length > 1) return 'Multiple Requirements';
  const only = selectedMeasureItems[0];
  if (only === 'curtains') return 'Curtain Measurements';
  if (only === 'sheers') return 'Sheer Measurements';
  if (only === 'sofa') return 'Sofa Measurements';
  return 'Other Furniture Measurements';
}

export function toggleVisitFabricIdList(
  currentIds: string[],
  fabricId: string,
  max = MAX_VISIT_FABRICS
): { nextIds: string[]; added: boolean; removed: boolean; full: boolean } {
  if (currentIds.includes(fabricId)) {
    return {
      nextIds: currentIds.filter((id) => id !== fabricId),
      added: false,
      removed: true,
      full: false,
    };
  }
  if (currentIds.length >= max) {
    return {
      nextIds: currentIds,
      added: false,
      removed: false,
      full: true,
    };
  }
  return {
    nextIds: [...currentIds, fabricId],
    added: true,
    removed: false,
    full: false,
  };
}

export function addVisitFabricIdsBatch(
  currentIds: string[],
  toAddIds: string[],
  max = MAX_VISIT_FABRICS
): { nextIds: string[]; addedCount: number; skippedCount: number } {
  const next = [...currentIds];
  let addedCount = 0;
  let skippedCount = 0;
  for (const id of toAddIds) {
    if (next.includes(id)) continue;
    if (next.length >= max) {
      skippedCount += 1;
      continue;
    }
    next.push(id);
    addedCount += 1;
  }
  return { nextIds: next, addedCount, skippedCount };
}

export function safePublicPhotoUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.length > 490) {
    return undefined;
  }
  return trimmed;
}

export function fabricToVisitSelection(
  fabric: Fabric,
  variantId?: string,
  room?: string
): ConsultancySwatchSelection {
  const variant =
    fabric.variants.find((v) => v.id === variantId) ?? fabric.variants[0];
  return {
    fabricId: fabric.id,
    fabricName: fabric.name,
    fabricSku: fabric.sku,
    variantName: variant.name,
    room: room?.trim() || 'Home visit',
    photoUrl: safePublicPhotoUrl(fabric.photoUrl),
    variantHex: variant.hex,
  };
}

export function getVisitChargeDisplay(
  config?: ConsultancyAvailabilityConfig & { visitCharge?: number | null }
): string {
  const charge = config?.visitCharge;
  if (typeof charge === 'number' && !Number.isNaN(charge)) {
    if (charge <= 0) return '₹0 (confirmed in booking settings)';
    return `₹${charge.toLocaleString('en-IN')}`;
  }
  return 'Not listed online — our team confirms any applicable charge before visiting.';
}
