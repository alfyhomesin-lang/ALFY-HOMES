export type LengthUnit = 'in' | 'cm' | 'ft' | 'mm' | 'm';

export type CurtainFabricWidthIn = 54 | 110;

export const DEFAULT_WIDE_CURTAIN_MULTIPLIER = 2.7;

export const LENGTH_UNIT_OPTIONS: {
  id: LengthUnit;
  label: string;
  short: string;
}[] = [
  { id: 'in', label: 'inch', short: 'in' },
  { id: 'cm', label: 'cm', short: 'cm' },
  { id: 'ft', label: 'feet', short: 'ft' },
  { id: 'mm', label: 'mm', short: 'mm' },
  { id: 'm', label: 'metre', short: 'm' },
];

const EPS = 1e-9;

/** Exact ISO international conversion factor: inches per unit */
const INCHES_PER_UNIT: Record<LengthUnit, number> = {
  in: 1,
  cm: 1 / 2.54,
  ft: 12,
  mm: 1 / 25.4,
  m: 100 / 2.54,
};

/** Exact conversion from any supported unit to inches */
export function toInches(value: number, unit: LengthUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value * INCHES_PER_UNIT[unit];
}

/** Exact conversion from inches to any supported unit */
export function fromInches(inches: number, unit: LengthUnit): number {
  if (!Number.isFinite(inches) || inches <= 0) return 0;
  return inches / INCHES_PER_UNIT[unit];
}

/**
 * Formats a numeric value cleanly for text inputs without trailing zeros
 * or floating-point noise (e.g. 182.88000000000002 -> "182.88").
 */
export function formatDimensionForInput(inches: number, unit: LengthUnit): string {
  if (!Number.isFinite(inches) || inches <= 0) return '';
  const converted = fromInches(inches, unit);
  const decimalsByUnit: Record<LengthUnit, number> = {
    in: 2,
    cm: 2,
    ft: 3,
    mm: 1,
    m: 3,
  };
  const d = decimalsByUnit[unit];
  const rounded = Number(converted.toFixed(d));
  return String(rounded);
}

/** Round UP to the next 0.5 m with epsilon guard to prevent float drift (e.g. 11.0000000002 -> 11, not 11.5) */
export function roundUpToHalfMetre(metres: number): number {
  if (!Number.isFinite(metres) || metres <= 0) return 0;
  return Math.ceil(metres * 2 - EPS) / 2;
}

export interface CurtainFormulaInput {
  widthInches: number;
  heightInches: number;
  fabricWidthInches: CurtainFabricWidthIn;
  windows: number;
  wideMultiplier?: number;
  isPatternedOrOneWay?: boolean;
}

export type CurtainFormulaStatus =
  | 'ok'
  | 'invalid-input'
  | 'contact-patterned'
  | 'contact-height';

export const CURTAIN_ESTIMATE_DISCLAIMER =
  'Meterage is an estimate and may vary for printed or patterned fabrics because of design repeat and pattern matching. We will confirm the final quantity before your order.';

export interface CurtainFormulaResult {
  status: CurtainFormulaStatus;
  widthInches: number;
  heightInches: number;
  fabricWidthInches: CurtainFabricWidthIn;
  windows: number;
  wideMultiplier: number;
  isPatternedOrOneWay: boolean;
  panelsPerWindow: number;
  totalPanels: number;
  metresPerPanel: number;
  rawMetres: number;
  totalMetres: number; // rounded up to next 0.5 m
  totalYards: number;
  totalFeet: number;
  contactMessage: string | null;
}

export function sanitizeWideMultiplier(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1.5 || num > 4.5) {
    return DEFAULT_WIDE_CURTAIN_MULTIPLIER;
  }
  return Math.round(num * 100) / 100;
}

/**
 * Exact ALFY HOMES curtain yardage calculation (always evaluated in inches):
 * - 54-inch fabric:
 *     panels = ceil(width / 20)
 *     metres per panel = (height + 10) / 39
 *     total = panels * metres per panel * windows
 * - 110-inch fabric:
 *     if height + 10 <= 110: total = (width * multiplier / 39) * windows
 *     else: "Contact us for calculation"
 * - Patterned or one-way fabric still returns the basic estimate paired with
 *   CURTAIN_ESTIMATE_DISCLAIMER (height check for 110" still triggers contact message).
 * - Total rounded up to the next 0.5 m.
 */
export function calculateExactCurtainMetres(
  input: CurtainFormulaInput
): CurtainFormulaResult {
  const wideMultiplier = sanitizeWideMultiplier(input.wideMultiplier);
  const isPatternedOrOneWay = Boolean(input.isPatternedOrOneWay);
  const windows = Number.isInteger(input.windows) && input.windows >= 1
    ? input.windows
    : Math.max(1, Math.floor(Number(input.windows) || 0));

  const base: CurtainFormulaResult = {
    status: 'invalid-input',
    widthInches: input.widthInches > 0 ? input.widthInches : 0,
    heightInches: input.heightInches > 0 ? input.heightInches : 0,
    fabricWidthInches: input.fabricWidthInches,
    windows,
    wideMultiplier,
    isPatternedOrOneWay,
    panelsPerWindow: 0,
    totalPanels: 0,
    metresPerPanel: 0,
    rawMetres: 0,
    totalMetres: 0,
    totalYards: 0,
    totalFeet: 0,
    contactMessage: null,
  };

  if (
    !Number.isFinite(input.widthInches) ||
    !Number.isFinite(input.heightInches) ||
    input.widthInches <= 0 ||
    input.heightInches <= 0 ||
    !Number.isFinite(input.windows) ||
    input.windows < 1
  ) {
    return base;
  }

  if (input.fabricWidthInches === 110) {
    if (input.heightInches + 10 > 110 + EPS) {
      return {
        ...base,
        status: 'contact-height',
        contactMessage: 'Contact us for calculation',
      };
    }
    const rawMetres = ((input.widthInches * wideMultiplier) / 39) * windows;
    const totalMetres = roundUpToHalfMetre(rawMetres);
    return {
      ...base,
      status: 'ok',
      panelsPerWindow: 2,
      totalPanels: 2 * windows,
      metresPerPanel: rawMetres / (2 * windows),
      rawMetres,
      totalMetres,
      totalYards: Math.round((totalMetres / 0.9144) * 100) / 100,
      totalFeet: Math.round((totalMetres / 0.3048) * 100) / 100,
    };
  }

  // 54-inch fabric
  const panelsPerWindow = Math.ceil(input.widthInches / 20 - EPS);
  const metresPerPanel = (input.heightInches + 10) / 39;
  const rawMetres = panelsPerWindow * metresPerPanel * windows;
  const totalMetres = roundUpToHalfMetre(rawMetres);

  return {
    ...base,
    status: 'ok',
    panelsPerWindow,
    totalPanels: panelsPerWindow * windows,
    metresPerPanel,
    rawMetres,
    totalMetres,
    totalYards: Math.round((totalMetres / 0.9144) * 100) / 100,
    totalFeet: Math.round((totalMetres / 0.3048) * 100) / 100,
  };
}

/* ---------- Legacy upholstery & helper exports kept for compatibility ---------- */

export const FULLNESS_OPTIONS = [
  { value: 1.5, label: '1.5×', description: 'Tailored & minimal' },
  { value: 2.0, label: '2.0×', description: 'Classic gather (standard)' },
  { value: 2.5, label: '2.5×', description: 'Generous pinch pleat' },
  { value: 3.0, label: '3.0×', description: 'Lush sheer / heritage' },
];

export interface UpholsteryPreset {
  id: string;
  label: string;
  note: string;
  metresPerUnit: number;
}

export const UPHOLSTERY_PRESETS: UpholsteryPreset[] = [
  { id: 'dining-chair-seat', label: 'Dining chair (seat pad)', note: '1 seat cushion', metresPerUnit: 0.8 },
  { id: 'dining-chair-full', label: 'Dining chair (full back)', note: 'Seat + upholstered back', metresPerUnit: 2.0 },
  { id: 'armchair', label: 'Accent armchair', note: 'Compact club or teak frame', metresPerUnit: 4.5 },
  { id: 'wingback', label: 'Lounge / wingback chair', note: 'High back with arms', metresPerUnit: 6.0 },
  { id: 'sofa-2', label: '2-seater sofa', note: 'Loose seat & back cushions', metresPerUnit: 9.0 },
  { id: 'sofa-3', label: '3-seater sofa', note: 'Standard 7–8 ft apartment sofa', metresPerUnit: 12.5 },
  { id: 'sectional', label: 'L-shaped sectional', note: '5–6 seater with chaise', metresPerUnit: 18.0 },
  { id: 'ottoman', label: 'Ottoman / footstool', note: 'Medium rectangular pouffe', metresPerUnit: 2.5 },
  { id: 'headboard-king', label: 'King bed headboard', note: 'Padded full-width panel', metresPerUnit: 4.0 },
  { id: 'window-bench', label: 'Window seat cushion', note: 'Up to 6 ft bay window bench', metresPerUnit: 3.0 },
  { id: 'cushion-45', label: 'Throw cushion (45 × 45 cm)', note: 'Standard square cover', metresPerUnit: 0.6 },
];

export function calculateUpholsteryMetres(
  selections: Record<string, number>,
  patternRepeat: boolean
): { rawMetres: number; recommendedMetres: number; pieceCount: number } {
  let raw = 0;
  let pieces = 0;
  for (const preset of UPHOLSTERY_PRESETS) {
    const qty = selections[preset.id] ?? 0;
    if (qty > 0) {
      raw += preset.metresPerUnit * qty;
      pieces += qty;
    }
  }
  if (patternRepeat && raw > 0) {
    raw *= 1.15;
  }
  return {
    rawMetres: Math.round(raw * 10) / 10,
    recommendedMetres: raw > 0 ? Math.ceil(raw) : 0,
    pieceCount: pieces,
  };
}
