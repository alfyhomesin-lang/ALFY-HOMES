import { formatINR } from '../data/fabrics';
import type {
  CartItem,
  CurtainLiningChoice,
  Fabric,
  LiningConfig,
  LiningOptionConfig,
  OrderLineItem,
  OrderStatus,
  SavedItemCategory,
} from '../types';

export const LINING_CHOICE_LABELS: Record<CurtainLiningChoice, string> = {
  none: 'No lining',
  'semi-blackout': 'Semi blackout',
  'blackout-100': '100% blackout',
};

export const LINING_STITCH_NOTE =
  'Lining is stitched directly to the curtain.';

export const LINING_EDGE_LIGHT_NOTE =
  'Some light may still enter around the edges.';

export const LINING_TO_BE_CONFIRMED = 'To be confirmed';

export const DEFAULT_LINING_CONFIG: LiningConfig = {
  available: true,
  'semi-blackout': {
    enabled: true,
    pricePerMetre: 250,
    widthCm: 137,
    stitchingCharge: 150,
  },
  'blackout-100': {
    enabled: true,
    pricePerMetre: 420,
    widthCm: 137,
    stitchingCharge: 180,
  },
};

function sanitizeOption(
  raw: unknown,
  fallback: LiningOptionConfig
): LiningOptionConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const enabled =
    typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled;
  const priceNum = Number(obj.pricePerMetre);
  const widthNum = Number(obj.widthCm);
  const stitchNum = Number(obj.stitchingCharge);
  return {
    enabled,
    pricePerMetre:
      Number.isFinite(priceNum) && priceNum >= 0
        ? Math.round(priceNum)
        : fallback.pricePerMetre,
    widthCm:
      Number.isFinite(widthNum) && widthNum >= 50 && widthNum <= 400
        ? Math.round(widthNum)
        : fallback.widthCm,
    stitchingCharge:
      Number.isFinite(stitchNum) && stitchNum >= 0
        ? Math.round(stitchNum)
        : fallback.stitchingCharge,
  };
}

export function sanitizeLiningConfig(raw: unknown): LiningConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    available:
      typeof obj.available === 'boolean'
        ? obj.available
        : DEFAULT_LINING_CONFIG.available,
    'semi-blackout': sanitizeOption(
      obj['semi-blackout'],
      DEFAULT_LINING_CONFIG['semi-blackout']
    ),
    'blackout-100': sanitizeOption(
      obj['blackout-100'],
      DEFAULT_LINING_CONFIG['blackout-100']
    ),
  };
}

export function normalizeLiningChoice(raw: unknown): CurtainLiningChoice {
  if (raw === 'semi-blackout' || raw === 'blackout-100' || raw === 'none') {
    return raw;
  }
  return 'none';
}

/**
 * Curtain lining is ONLY offered for non-sheer curtain fabrics
 * whose staff `liningAllowed` flag is not `false`.
 */
export function isNonSheerCurtainFabric(fabric?: Fabric | null): boolean {
  if (!fabric) return false;
  if (fabric.opacity === 'sheer' || fabric.material === 'sheer') return false;
  const supportsCurtains =
    fabric.use === 'curtains' ||
    fabric.use === 'both' ||
    Boolean(fabric.applications?.includes('curtains'));
  return supportsCurtains;
}

export function isLiningEligibleFabric(
  fabric?: Fabric | null,
  category?: SavedItemCategory
): boolean {
  if (!fabric) return false;
  if (category && category !== 'curtains') return false;
  if (!isNonSheerCurtainFabric(fabric)) return false;
  if (fabric.liningAllowed === false) return false;
  return true;
}

export function isLiningEligibleItem(
  item: {
    mode?: string;
    category?: SavedItemCategory;
    opacity?: string;
    fabricId?: string;
  },
  fabric?: Fabric | null
): boolean {
  const cat =
    item.category ??
    (item.mode === 'sheers'
      ? 'sheers'
      : item.mode === 'upholstery'
        ? 'upholstery'
        : item.opacity === 'sheer'
          ? 'sheers'
          : 'curtains');
  if (cat !== 'curtains') return false;
  if (item.opacity === 'sheer') return false;
  if (fabric) {
    return isLiningEligibleFabric(fabric, cat);
  }
  return true;
}

export function getLiningOptionConfig(
  choice: CurtainLiningChoice,
  liningConfig?: LiningConfig | null
): LiningOptionConfig | null {
  if (choice === 'none') return null;
  const cfg = liningConfig ?? DEFAULT_LINING_CONFIG;
  return cfg[choice];
}

export function isLiningOptionAvailable(
  choice: CurtainLiningChoice,
  liningConfig?: LiningConfig | null
): boolean {
  if (choice === 'none') return true;
  const cfg = liningConfig ?? DEFAULT_LINING_CONFIG;
  if (!cfg.available) return false;
  return Boolean(cfg[choice]?.enabled);
}

export interface LiningDisplayBreakdown {
  choice: CurtainLiningChoice;
  choiceLabel: string;
  hasLining: boolean;
  quantityText: string;
  costText: string;
  knownMetres: number | null;
  knownCost: number | null;
  pricePerMetre: number | null;
  widthCm: number | null;
  stitchingCharge: number | null;
  edgeLightNote: string | null;
  stitchNote: string;
}

/**
 * Computes separate lining quantity & cost labels without ever assuming
 * lining metres equal curtain metres. Whenever lining metres or rates are
 * unknown, both quantity and cost display "To be confirmed".
 */
export function buildLiningBreakdown(
  item: {
    liningChoice?: CurtainLiningChoice;
    liningMetres?: number | null;
    liningPricePerMetre?: number;
    liningWidthCm?: number;
    liningStitchingCharge?: number;
  },
  liningConfig?: LiningConfig | null
): LiningDisplayBreakdown {
  const choice = normalizeLiningChoice(item.liningChoice);
  const choiceLabel = LINING_CHOICE_LABELS[choice];
  if (choice === 'none') {
    return {
      choice,
      choiceLabel,
      hasLining: false,
      quantityText: 'None',
      costText: '₹0',
      knownMetres: null,
      knownCost: 0,
      pricePerMetre: null,
      widthCm: null,
      stitchingCharge: null,
      edgeLightNote: null,
      stitchNote: LINING_STITCH_NOTE,
    };
  }

  const cfgOpt = getLiningOptionConfig(choice, liningConfig);
  const pricePerMetre =
    typeof item.liningPricePerMetre === 'number' && item.liningPricePerMetre >= 0
      ? item.liningPricePerMetre
      : cfgOpt && cfgOpt.pricePerMetre > 0
        ? cfgOpt.pricePerMetre
        : null;
  const widthCm =
    typeof item.liningWidthCm === 'number' && item.liningWidthCm > 0
      ? item.liningWidthCm
      : cfgOpt && cfgOpt.widthCm > 0
        ? cfgOpt.widthCm
        : null;
  const stitchingCharge =
    typeof item.liningStitchingCharge === 'number' && item.liningStitchingCharge >= 0
      ? item.liningStitchingCharge
      : cfgOpt && cfgOpt.stitchingCharge >= 0
        ? cfgOpt.stitchingCharge
        : null;

  const knownMetres =
    typeof item.liningMetres === 'number' &&
    Number.isFinite(item.liningMetres) &&
    item.liningMetres > 0
      ? Math.round(item.liningMetres * 100) / 100
      : null;

  const knownCost =
    knownMetres !== null && pricePerMetre !== null && pricePerMetre > 0
      ? Math.round(knownMetres * pricePerMetre + (stitchingCharge ?? 0))
      : null;

  return {
    choice,
    choiceLabel,
    hasLining: true,
    quantityText: knownMetres !== null ? `${knownMetres} m` : LINING_TO_BE_CONFIRMED,
    costText: knownCost !== null ? formatINR(knownCost) : LINING_TO_BE_CONFIRMED,
    knownMetres,
    knownCost,
    pricePerMetre,
    widthCm,
    stitchingCharge,
    edgeLightNote: choice === 'blackout-100' ? LINING_EDGE_LIGHT_NOTE : null,
    stitchNote: LINING_STITCH_NOTE,
  };
}

/** Customers and staff can change curtain lining until the order is Confirmed */
export function canEditOrderLining(status?: OrderStatus | string): boolean {
  return !status || status === 'Placed';
}

export function buildLiningFieldsForCartOrOrder(
  choice: CurtainLiningChoice,
  liningConfig?: LiningConfig | null,
  knownLiningMetres?: number | null
): Pick<
  CartItem & OrderLineItem,
  | 'liningChoice'
  | 'liningMetres'
  | 'liningPricePerMetre'
  | 'liningWidthCm'
  | 'liningStitchingCharge'
> {
  const safeChoice = normalizeLiningChoice(choice);
  if (safeChoice === 'none') {
    return {
      liningChoice: 'none',
      liningMetres: null,
      liningPricePerMetre: undefined,
      liningWidthCm: undefined,
      liningStitchingCharge: undefined,
    };
  }
  const opt = getLiningOptionConfig(safeChoice, liningConfig);
  return {
    liningChoice: safeChoice,
    liningMetres:
      typeof knownLiningMetres === 'number' &&
      Number.isFinite(knownLiningMetres) &&
      knownLiningMetres > 0
        ? Math.round(knownLiningMetres * 100) / 100
        : null,
    liningPricePerMetre: opt?.pricePerMetre,
    liningWidthCm: opt?.widthCm,
    liningStitchingCharge: opt?.stitchingCharge,
  };
}

export function summarizeOrderLiningStatus(
  items: { liningChoice?: CurtainLiningChoice; liningMetres?: number | null; liningPricePerMetre?: number; liningStitchingCharge?: number }[],
  liningConfig?: LiningConfig | null
): {
  hasAnyLining: boolean;
  hasUnconfirmedLining: boolean;
  confirmedLiningSubtotal: number;
} {
  let hasAnyLining = false;
  let hasUnconfirmedLining = false;
  let confirmedLiningSubtotal = 0;

  for (const item of items) {
    const bd = buildLiningBreakdown(item, liningConfig);
    if (!bd.hasLining) continue;
    hasAnyLining = true;
    if (bd.knownCost === null) {
      hasUnconfirmedLining = true;
    } else {
      confirmedLiningSubtotal += bd.knownCost;
    }
  }

  return {
    hasAnyLining,
    hasUnconfirmedLining,
    confirmedLiningSubtotal,
  };
}
