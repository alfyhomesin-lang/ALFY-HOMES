import { formatINR } from '../data/fabrics';
import {
  LINING_CHOICE_LABELS,
  LINING_EDGE_LIGHT_NOTE,
  LINING_STITCH_NOTE,
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  getLiningOptionConfig,
  isLiningEligibleFabric,
  isLiningOptionAvailable,
} from '../lib/lining';
import type {
  CurtainLiningChoice,
  Fabric,
  LiningConfig,
  SavedItemCategory,
} from '../types';

export interface CurtainLiningSelectorProps {
  fabric?: Fabric | null;
  category?: SavedItemCategory;
  liningConfig?: LiningConfig | null;
  value: CurtainLiningChoice;
  onChange: (choice: CurtainLiningChoice) => void;
  liningMetres?: number | null;
  liningPricePerMetre?: number;
  liningWidthCm?: number;
  liningStitchingCharge?: number;
  disabled?: boolean;
  compact?: boolean;
}

const CHOICES: CurtainLiningChoice[] = [
  'none',
  'semi-blackout',
  'blackout-100',
];

export function CurtainLiningSelector({
  fabric,
  category,
  liningConfig,
  value,
  onChange,
  liningMetres,
  liningPricePerMetre,
  liningWidthCm,
  liningStitchingCharge,
  disabled = false,
  compact = false,
}: CurtainLiningSelectorProps) {
  if (fabric && !isLiningEligibleFabric(fabric, category)) {
    return null;
  }

  const breakdown = buildLiningBreakdown(
    {
      liningChoice: value,
      liningMetres,
      liningPricePerMetre,
      liningWidthCm,
      liningStitchingCharge,
    },
    liningConfig
  );

  const globalUnavailable = liningConfig ? !liningConfig.available : false;

  return (
    <div
      className={
        compact
          ? 'bg-[#FBF8F3] border border-[#D9D1C4] p-3 space-y-2.5'
          : 'bg-[#FBF8F3] border border-[#D9D1C4] p-4 space-y-3'
      }
      data-testid="curtain-lining-selector"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#2B2B2B] font-semibold">
            Choose your lining
          </p>
          <p className="text-[11.5px] text-[#5C5852] mt-0.5">
            {LINING_STITCH_NOTE} Can be changed until the order is confirmed.
          </p>
        </div>
        {globalUnavailable && (
          <span className="text-[10.5px] font-mono uppercase tracking-[0.08em] text-[#7A1F32]">
            Lining currently unavailable
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="Choose your lining"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2"
      >
        {CHOICES.map((opt) => {
          const active = value === opt;
          const optAvailable = isLiningOptionAvailable(opt, liningConfig);
          const cfg = getLiningOptionConfig(opt, liningConfig);
          const isOptDisabled = disabled || (!optAvailable && !active);

          return (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={isOptDisabled}
              onClick={() => onChange(opt)}
              className={`text-left border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
              } ${
                active
                  ? 'border-[#7A1F32] bg-[#F7ECEE] text-[#2B2B2B]'
                  : 'border-[#D9D1C4] bg-white hover:border-[#2B2B2B] text-[#2B2B2B]'
              }`}
            >
              <span className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold">
                  {LINING_CHOICE_LABELS[opt]}
                </span>
                {active && (
                  <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#7A1F32]">
                    Selected
                  </span>
                )}
              </span>

              {opt === 'none' ? (
                <span className="block text-[11px] text-[#5C5852] mt-0.5">
                  Curtain fabric only
                </span>
              ) : (
                <span className="block text-[10.5px] font-mono text-[#5C5852] mt-0.5">
                  {optAvailable
                    ? cfg && cfg.pricePerMetre > 0
                      ? `${formatINR(cfg.pricePerMetre)}/m · ${cfg.widthCm} cm · +${formatINR(cfg.stitchingCharge)} stitch`
                      : LINING_TO_BE_CONFIRMED
                    : 'Unavailable'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {value === 'blackout-100' && (
        <p
          data-testid="lining-edge-light-note"
          className="text-[11.5px] text-[#7A1F32] bg-[#F7ECEE]/75 border border-[#D8B4BC] px-3 py-1.5"
        >
          {LINING_EDGE_LIGHT_NOTE}
        </p>
      )}

      {breakdown.hasLining && (
        <div className="pt-2 border-t border-[#D9D1C4] grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-[0.08em] text-[#5C5852]">
              Lining quantity
            </span>
            <span
              data-testid="lining-quantity-value"
              className="font-mono font-medium text-[#2B2B2B]"
            >
              {breakdown.quantityText}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-[0.08em] text-[#5C5852]">
              Lining cost
            </span>
            <span
              data-testid="lining-cost-value"
              className="font-mono font-medium text-[#2B2B2B]"
            >
              {breakdown.costText}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
