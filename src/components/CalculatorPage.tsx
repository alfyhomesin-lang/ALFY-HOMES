import { useMemo, useState } from 'react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import {
  DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  UPHOLSTERY_PRESETS,
  calculateUpholsteryMetres,
} from '../lib/calculator';
import type { CollectionFilters, Fabric } from '../types';
import { CurtainCalculatorSection } from './CurtainCalculatorSection';

interface CalculatorPageProps {
  selectedFabric?: Fabric | null;
  wideCurtainMultiplier?: number;
  onUseQuantity?: (metres: number, fabricId?: string) => void;
  onClearSelectedFabric?: () => void;
  onBrowseFabrics: (filter: Partial<CollectionFilters>) => void;
  onBookMeasurement: () => void;
}

export function CalculatorPage({
  selectedFabric = null,
  wideCurtainMultiplier = DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  onUseQuantity,
  onClearSelectedFabric,
  onBrowseFabrics,
  onBookMeasurement,
}: CalculatorPageProps) {
  const [mode, setMode] = useState<'curtains' | 'upholstery'>('curtains');
  const [quantities, setQuantities] = useState<Record<string, number>>({
    'sofa-3': 1,
    'cushion-45': 4,
  });
  const [patternRepeat, setPatternRepeat] = useState<boolean>(false);

  const upholstery = useMemo(
    () => calculateUpholsteryMetres(quantities, patternRepeat),
    [quantities, patternRepeat]
  );

  const adjustPiece = (id: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      return { ...prev, [id]: next };
    });
  };

  return (
    <div className="bg-[#F7F2EA] text-[#2B2B2B] min-h-[75vh] animate-page-enter">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 sm:pt-12 pb-20">
        {/* Editorial Header */}
        <header className="pb-6 border-b border-[#B08D57]/55 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div>
            <p className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#5C5852] mb-2">
              Curtain Yardage Estimator
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] tracking-[-0.03em] leading-[0.98] text-balance">
              How much fabric?
            </h1>
            <p className="mt-2.5 text-sm text-[#5C5852] max-w-xl leading-relaxed">
              Enter your window size in any unit to see panel count, live drapery preview, and total cloth rounded up to the next 0.5 m.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Calculator mode"
            className="inline-flex border border-[#D9D1C4] bg-[#FBF8F3] p-1 self-start sm:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'curtains'}
              onClick={() => setMode('curtains')}
              className={`px-5 py-2.5 min-h-[42px] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer transition-colors whitespace-nowrap active:scale-[0.98] ${
                mode === 'curtains'
                  ? 'bg-[#2B2B2B] text-[#F7F2EA] font-semibold'
                  : 'text-[#5C5852] hover:text-[#2B2B2B]'
              }`}
            >
              Curtains
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upholstery'}
              onClick={() => setMode('upholstery')}
              className={`px-5 py-2.5 min-h-[42px] text-xs font-mono uppercase tracking-[0.1em] cursor-pointer transition-colors whitespace-nowrap active:scale-[0.98] ${
                mode === 'upholstery'
                  ? 'bg-[#2B2B2B] text-[#F7F2EA] font-semibold'
                  : 'text-[#5C5852] hover:text-[#2B2B2B]'
              }`}
            >
              Upholstery
            </button>
          </div>
        </header>

        {mode === 'curtains' ? (
          <div key="mode-curtains" className="mt-8 animate-finder-step">
            <CurtainCalculatorSection
              selectedFabric={selectedFabric}
              wideCurtainMultiplier={wideCurtainMultiplier}
              variant="standalone"
              hideHeading
              onUseQuantity={onUseQuantity}
              onChooseCurtainFabric={() => onBrowseFabrics({ usage: 'curtains' })}
              onBookMeasurement={onBookMeasurement}
              onClearSelectedFabric={onClearSelectedFabric}
            />
          </div>
        ) : (
          <div
            key="mode-upholstery"
            className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start animate-finder-step"
          >
            <div className="lg:col-span-7 bg-[#FBF8F3] border border-[#D9D1C4] p-5 sm:p-8">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#2B2B2B] tracking-[-0.02em] pb-4 border-b border-[#D9D1C4]">
                Select furniture pieces
              </h2>
              <div className="divide-y divide-[#D9D1C4]">
                {UPHOLSTERY_PRESETS.map((piece) => {
                  const qty = quantities[piece.id] ?? 0;
                  return (
                    <div
                      key={piece.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#2B2B2B]">
                          {piece.label}
                        </p>
                        <p className="text-xs text-[#5C5852] mt-0.5">
                          {piece.note} ·{' '}
                          <span className="font-mono tabular-nums">
                            {piece.metresPerUnit} m
                          </span>{' '}
                          each
                        </p>
                      </div>
                      <div className="inline-flex items-center border border-[#D9D1C4] bg-[#F7F2EA] shrink-0">
                        <button
                          type="button"
                          aria-label={`Remove ${piece.label}`}
                          onClick={() => adjustPiece(piece.id, -1)}
                          className="w-11 h-11 flex items-center justify-center text-[#2B2B2B] hover:bg-[#EFE9DE] cursor-pointer active:scale-95 transition-transform"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-[#2B2B2B]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add ${piece.label}`}
                          onClick={() => adjustPiece(piece.id, 1)}
                          className="w-11 h-11 flex items-center justify-center text-[#2B2B2B] hover:bg-[#EFE9DE] cursor-pointer active:scale-95 transition-transform"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <label className="flex items-start gap-3 pt-5 mt-2 border-t border-[#D9D1C4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={patternRepeat}
                  onChange={(e) => setPatternRepeat(e.target.checked)}
                  className="mt-0.5 w-5 h-5 accent-[#7A1F32] shrink-0"
                />
                <span className="text-sm text-[#2B2B2B]">
                  Add 15% allowance for patterned or striped fabrics
                  <span className="block text-xs text-[#5C5852] mt-0.5">
                    Important for ikat, checks, botanicals, and jacquards.
                  </span>
                </span>
              </label>
            </div>

            <aside className="lg:col-span-5 bg-[#DDE2D5] border border-[#C6CEBC] p-6 sm:p-8 lg:sticky lg:top-24">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4B5044]">
                Estimated upholstery cloth (140 cm roll)
              </p>
              <p className="mt-1.5 font-display font-extrabold text-5xl sm:text-6xl tabular-nums text-[#2B2B2B] tracking-[-0.03em]">
                {upholstery.recommendedMetres > 0
                  ? `${upholstery.recommendedMetres} m`
                  : '0 m'}
              </p>
              <p className="mt-2 text-xs text-[#3D4238] font-mono tabular-nums">
                {upholstery.pieceCount} piece
                {upholstery.pieceCount === 1 ? '' : 's'} · raw{' '}
                {upholstery.rawMetres} m
                {patternRepeat ? ' (incl. +15% repeat)' : ''}
              </p>

              <div className="mt-7 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onBrowseFabrics({ usage: 'upholstery' })}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-5 py-3.5 min-h-[48px] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
                >
                  <span>Browse upholstery fabrics</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setQuantities({})}
                  className="w-full text-center text-xs text-[#3D4238] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 py-2 min-h-[40px] cursor-pointer"
                >
                  Clear pieces
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
