export type LengthUnit = 'cm' | 'in' | 'ft';

export interface CurtainCalcInput {
  width: number;
  drop: number;
  unit: LengthUnit;
  fullness: number; // 1.5, 2.0, 2.5, 3.0
  fabricWidthCm: number; // e.g., 140 or 280
  includeLining?: boolean;
}

export interface CurtainCalcResult {
  valid: boolean;
  widthCm: number;
  dropCm: number;
  totalGatheredWidthCm: number;
  panels: number;
  cutLengthCm: number;
  rawMetres: number;
  recommendedMetres: number; // rounded up to whole metre
  liningMetres: number;
  railroaded: boolean; // wide-width (>= 260 cm) can run continuously when drop allows
}

export function toCm(value: number, unit: LengthUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (unit === 'cm') return value;
  if (unit === 'in') return value * 2.54;
  return value * 30.48;
}

export function fromCm(cm: number, unit: LengthUnit): number {
  if (unit === 'cm') return Math.round(cm);
  if (unit === 'in') return Math.round(cm / 2.54);
  return Math.round((cm / 30.48) * 10) / 10;
}

export const FULLNESS_OPTIONS = [
  { value: 1.5, label: '1.5×', description: 'Tailored & minimal' },
  { value: 2.0, label: '2.0×', description: 'Classic gather (standard)' },
  { value: 2.5, label: '2.5×', description: 'Generous pinch pleat' },
  { value: 3.0, label: '3.0×', description: 'Lush sheer / heritage' },
];

/**
 * Calculates curtain panels, cut length, total cloth metres, and optional lining.
 * Includes 15 cm heading allowance + 20 cm double bottom hem (35 cm total vertical allowance)
 * and 12 cm side-hem allowance per panel pair.
 */
export function calculateCurtainMetres(input: CurtainCalcInput): CurtainCalcResult {
  const widthCm = toCm(input.width, input.unit);
  const dropCm = toCm(input.drop, input.unit);

  if (widthCm <= 0 || dropCm <= 0) {
    return {
      valid: false,
      widthCm: 0,
      dropCm: 0,
      totalGatheredWidthCm: 0,
      panels: 0,
      cutLengthCm: 0,
      rawMetres: 0,
      recommendedMetres: 0,
      liningMetres: 0,
      railroaded: false,
    };
  }

  const verticalAllowanceCm = 35; // 15 cm header + 20 cm hem
  const cutLengthCm = Math.round(dropCm + verticalAllowanceCm);
  const totalGatheredWidthCm = Math.round(widthCm * input.fullness + 16); // +16 cm side hems / overlap
  const rollWidth = Math.max(100, input.fabricWidthCm || 140);

  // Wide-width rolls (280–300 cm) can be railroaded seamlessly if cutLength <= rollWidth
  const canRailroad = rollWidth >= 260 && cutLengthCm <= rollWidth;

  let panels: number;
  let rawMetres: number;

  if (canRailroad) {
    panels = 2; // standard centre-opening pair cut seamlessly across width
    rawMetres = totalGatheredWidthCm / 100;
  } else {
    const usableRollWidth = rollWidth - 8; // seam allowances
    panels = Math.max(2, Math.ceil(totalGatheredWidthCm / usableRollWidth));
    // Ensure even count for balanced left/right pair when width > 90 cm
    if (widthCm > 90 && panels % 2 !== 0) {
      panels += 1;
    }
    rawMetres = (panels * cutLengthCm) / 100;
  }

  const recommendedMetres = Math.max(2, Math.ceil(rawMetres));

  // Lining is usually on a standard 140 cm roll
  const liningPanelsRaw = Math.max(2, Math.ceil(totalGatheredWidthCm / 132));
  const liningPanels = widthCm > 90 && liningPanelsRaw % 2 !== 0 ? liningPanelsRaw + 1 : liningPanelsRaw;
  const liningMetres = input.includeLining
    ? Math.max(2, Math.ceil((liningPanels * (dropCm + 28)) / 100))
    : 0;

  return {
    valid: true,
    widthCm: Math.round(widthCm),
    dropCm: Math.round(dropCm),
    totalGatheredWidthCm,
    panels,
    cutLengthCm,
    rawMetres: Math.round(rawMetres * 10) / 10,
    recommendedMetres,
    liningMetres,
    railroaded: canRailroad,
  };
}

export interface UpholsteryPreset {
  id: string;
  label: string;
  note: string;
  metresPerUnit: number; // for standard 140 cm roll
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
    raw *= 1.15; // +15% pattern matching allowance
  }
  return {
    rawMetres: Math.round(raw * 10) / 10,
    recommendedMetres: raw > 0 ? Math.ceil(raw) : 0,
    pieceCount: pieces,
  };
}
