import { useState } from 'react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import {
  FULLNESS_OPTIONS,
  UPHOLSTERY_PRESETS,
  calculateCurtainMetres,
  calculateUpholsteryMetres,
  type LengthUnit,
} from '../lib/calculator';
import type { CollectionFilters } from '../types';

interface CalculatorPageProps {
  onBrowseFabrics: (filter: Partial<CollectionFilters>) => void;
  onBookMeasurement: () => void;
}

export function CalculatorPage({
  onBrowseFabrics,
  onBookMeasurement,
}: CalculatorPageProps) {
  const [mode, setMode] = useState<'curtains' | 'upholstery'>('curtains');

  // Curtain inputs
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [widthStr, setWidthStr] = useState('240');
  const [dropStr, setDropStr] = useState('260');
  const [fullness, setFullness] = useState<number>(2.0);
  const [rollWidth, setRollWidth] = useState<number>(145);
  const [includeLining, setIncludeLining] = useState<boolean>(true);
  const [windowCount, setWindowCount] = useState<number>(1);

  // Upholstery inputs
  const [quantities, setQuantities] = useState<Record<string, number>>({
    'sofa-3': 1,
    'cushion-45': 4,
  });
  const [patternRepeat, setPatternRepeat] = useState<boolean>(false);

  const singleWindow = calculateCurtainMetres({
    width: parseFloat(widthStr) || 0,
    drop: parseFloat(dropStr) || 0,
    unit,
    fullness,
    fabricWidthCm: rollWidth,
    includeLining,
  });

  const totalCurtainMetres = singleWindow.valid
    ? singleWindow.recommendedMetres * windowCount
    : 0;
  const totalLiningMetres = singleWindow.valid
    ? singleWindow.liningMetres * windowCount
    : 0;

  const upholstery = calculateUpholsteryMetres(quantities, patternRepeat);

  const handleUnitChange = (next: LengthUnit) => {
    if (next === unit) return;
    if (next === 'cm') {
      setWidthStr('240');
      setDropStr('260');
    } else if (next === 'in') {
      setWidthStr('94');
      setDropStr('102');
    } else {
      setWidthStr('7.9');
      setDropStr('8.5');
    }
    setUnit(next);
  };

  const adjustPiece = (id: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      return { ...prev, [id]: next };
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
      <div className="pb-6 border-b border-[#D6D6D3] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#A7957E] mb-1.5">
            Rounded Up to Sensible Whole Metres
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
            Metre Calculator.
          </h1>
        </div>

        {/* Two-mode segmented switch */}
        <div className="inline-flex border border-[#EAEAEA] bg-[#FAFAFA] p-0.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('curtains')}
            className={`px-4 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'curtains'
                ? 'bg-[#000000] text-white'
                : 'text-[#555555] hover:text-[#111111]'
            }`}
          >
            Curtains
          </button>
          <button
            type="button"
            onClick={() => setMode('upholstery')}
            className={`px-4 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'upholstery'
                ? 'bg-[#000000] text-white'
                : 'text-[#555555] hover:text-[#111111]'
            }`}
          >
            Upholstery
          </button>
        </div>
      </div>

      {mode === 'curtains' ? (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Inputs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl text-[#111111]">
                Window &amp; track dimensions
              </h2>
              <div className="inline-flex border border-[#EAEAEA] bg-white p-0.5">
                {(['cm', 'in', 'ft'] as LengthUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitChange(u)}
                    className={`px-3 py-1 text-xs font-mono cursor-pointer ${
                      unit === u
                        ? 'bg-[#000000] text-white'
                        : 'text-[#555555] hover:text-[#111111]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Track or rod width ({unit})
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={widthStr}
                  onChange={(e) => setWidthStr(e.target.value)}
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-3 text-base font-mono tabular-nums text-[#111111]"
                />
                <span className="block mt-1 text-[11px] text-[#888888]">
                  Measure rod end-to-end, extending 15 cm beyond frame each side.
                </span>
              </label>

              <label className="block">
                <span className="block text-xs text-[#555555] mb-1.5">
                  Finished curtain drop ({unit})
                </span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={dropStr}
                  onChange={(e) => setDropStr(e.target.value)}
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-3 text-base font-mono tabular-nums text-[#111111]"
                />
                <span className="block mt-1 text-[11px] text-[#888888]">
                  Includes 35 cm hidden allowance for heading tape &amp; double hem.
                </span>
              </label>
            </div>

            <div>
              <span className="block text-xs text-[#555555] mb-2">
                Fullness / gather ratio
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FULLNESS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFullness(opt.value)}
                    className={`p-3 border text-left cursor-pointer transition-colors ${
                      fullness === opt.value
                        ? 'border-[#000000] bg-[#000000] text-white'
                        : 'border-[#EAEAEA] bg-white text-[#111111] hover:border-[#000000]'
                    }`}
                  >
                    <p className="font-mono text-sm font-medium">{opt.label}</p>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        fullness === opt.value
                          ? 'text-white/75'
                          : 'text-[#555555]'
                      }`}
                    >
                      {opt.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs text-[#555555] mb-1.5">
                  Fabric roll width
                </span>
                <div className="grid grid-cols-2 border border-[#EAEAEA] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setRollWidth(145)}
                    className={`py-2.5 text-xs font-mono cursor-pointer ${
                      rollWidth === 145
                        ? 'bg-[#000000] text-white'
                        : 'text-[#555555]'
                    }`}
                  >
                    140–145 cm
                  </button>
                  <button
                    type="button"
                    onClick={() => setRollWidth(280)}
                    className={`py-2.5 text-xs font-mono cursor-pointer ${
                      rollWidth === 280
                        ? 'bg-[#000000] text-white'
                        : 'text-[#555555]'
                    }`}
                  >
                    280–300 cm
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs text-[#555555] mb-1.5">
                  Identical windows
                </span>
                <div className="inline-flex items-center border border-[#EAEAEA] bg-white">
                  <button
                    type="button"
                    aria-label="Decrease windows"
                    onClick={() => setWindowCount((c) => Math.max(1, c - 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#111111] hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-12 text-center font-mono text-sm tabular-nums">
                    {windowCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase windows"
                    onClick={() => setWindowCount((c) => Math.min(20, c + 1))}
                    className="w-10 h-10 flex items-center justify-center text-[#111111] hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <label className="flex items-start gap-3 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeLining}
                onChange={(e) => setIncludeLining(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#000000]"
              />
              <span className="text-sm text-[#555555]">
                Include separate cotton or dimout lining calculation
                <span className="block text-xs text-[#888888]">
                  Recommended for pure linen and silk blends on west-facing
                  Mumbai windows.
                </span>
              </span>
            </label>
          </div>

          {/* Summary panel */}
          <aside className="lg:col-span-5 bg-[#FAFAFA] border border-[#EAEAEA] p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="text-xs text-[#888888]">Recommended cloth order</p>
            <p className="mt-1 font-mono text-5xl font-medium tabular-nums text-[#111111]">
              {singleWindow.valid ? `${totalCurtainMetres} m` : '—'}
            </p>
            {singleWindow.valid && (
              <p className="mt-1.5 text-xs text-[#555555] font-mono tabular-nums">
                Raw estimate: {(singleWindow.rawMetres * windowCount).toFixed(1)}{' '}
                m · rounded up to whole metres
              </p>
            )}

            <dl className="mt-6 pt-6 border-t border-[#EAEAEA] space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#555555]">Panels per window</dt>
                <dd className="font-mono tabular-nums text-[#111111]">
                  {singleWindow.valid
                    ? `${singleWindow.panels}${singleWindow.railroaded ? ' (seamless)' : ''}`
                    : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#555555]">Cut drop length</dt>
                <dd className="font-mono tabular-nums text-[#111111]">
                  {singleWindow.valid ? `${singleWindow.cutLengthCm} cm` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#555555]">Gathered flat width</dt>
                <dd className="font-mono tabular-nums text-[#111111]">
                  {singleWindow.valid
                    ? `${singleWindow.totalGatheredWidthCm} cm`
                    : '—'}
                </dd>
              </div>
              {includeLining && (
                <div className="flex justify-between pt-3 border-t border-[#EAEAEA]">
                  <dt className="text-[#555555]">Lining cloth (140 cm roll)</dt>
                  <dd className="font-mono font-medium tabular-nums text-[#111111]">
                    {singleWindow.valid ? `${totalLiningMetres} m` : '—'}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-7 space-y-2.5">
              <button
                type="button"
                onClick={() => onBrowseFabrics({ usage: 'curtains' })}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#000000] hover:bg-[#111111] text-white px-5 py-3.5 text-sm font-medium cursor-pointer"
              >
                <span>Browse curtain fabrics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBookMeasurement}
                className="w-full inline-flex items-center justify-center gap-2 border border-[#000000] text-[#111111] hover:bg-[#FAFAFA] px-4 py-2.5 text-xs font-medium cursor-pointer"
              >
                <span>Book a home measurement</span>
                <span className="px-1.5 py-[2px] text-[9px] leading-none font-mono tracking-[0.08em] uppercase bg-[#000000] text-white">
                  Free
                </span>
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Furniture piece selector */}
          <div className="lg:col-span-7">
            <h2 className="font-serif text-2xl text-[#111111] mb-4">
              Select furniture pieces
            </h2>
            <div className="divide-y divide-[#EAEAEA] border-y border-[#EAEAEA]">
              {UPHOLSTERY_PRESETS.map((piece) => {
                const qty = quantities[piece.id] ?? 0;
                return (
                  <div
                    key={piece.id}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111111]">
                        {piece.label}
                      </p>
                      <p className="text-xs text-[#888888]">
                        {piece.note} ·{' '}
                        <span className="font-mono tabular-nums">
                          {piece.metresPerUnit} m
                        </span>{' '}
                        each
                      </p>
                    </div>
                    <div className="inline-flex items-center border border-[#EAEAEA] bg-white shrink-0">
                      <button
                        type="button"
                        aria-label={`Remove ${piece.label}`}
                        onClick={() => adjustPiece(piece.id, -1)}
                        className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center font-mono text-sm tabular-nums text-[#111111]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Add ${piece.label}`}
                        onClick={() => adjustPiece(piece.id, 1)}
                        className="w-9 h-9 flex items-center justify-center text-[#111111] hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-start gap-3 mt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={patternRepeat}
                onChange={(e) => setPatternRepeat(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#000000]"
              />
              <span className="text-sm text-[#555555]">
                Add 15% allowance for patterned or striped fabrics
                <span className="block text-xs text-[#888888]">
                  Important for ikat, checks, botanicals, and Art Deco
                  jacquards.
                </span>
              </span>
            </label>
          </div>

          {/* Upholstery summary */}
          <aside className="lg:col-span-5 bg-[#FAFAFA] border border-[#EAEAEA] p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="text-xs text-[#888888]">
              Estimated upholstery cloth (140 cm roll)
            </p>
            <p className="mt-1 font-mono text-5xl font-medium tabular-nums text-[#111111]">
              {upholstery.recommendedMetres > 0
                ? `${upholstery.recommendedMetres} m`
                : '0 m'}
            </p>
            <p className="mt-1.5 text-xs text-[#555555] font-mono tabular-nums">
              {upholstery.pieceCount} piece
              {upholstery.pieceCount === 1 ? '' : 's'} · raw{' '}
              {upholstery.rawMetres} m
              {patternRepeat ? ' (incl. +15% repeat)' : ''}
            </p>

            {upholstery.pieceCount > 0 && (
              <ul className="mt-5 pt-5 border-t border-[#EAEAEA] space-y-2 text-xs text-[#555555]">
                {UPHOLSTERY_PRESETS.filter((p) => (quantities[p.id] ?? 0) > 0).map(
                  (p) => {
                    const q = quantities[p.id];
                    return (
                      <li key={p.id} className="flex justify-between gap-2">
                        <span>
                          {q} × {p.label}
                        </span>
                        <span className="font-mono tabular-nums">
                          {(p.metresPerUnit * q).toFixed(1)} m
                        </span>
                      </li>
                    );
                  }
                )}
              </ul>
            )}

            <div className="mt-7 space-y-2.5">
              <button
                type="button"
                onClick={() => onBrowseFabrics({ usage: 'upholstery' })}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#000000] hover:bg-[#111111] text-white px-5 py-3.5 text-sm font-medium cursor-pointer"
              >
                <span>Browse upholstery fabrics</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setQuantities({})}
                className="w-full text-center text-xs text-[#555555] hover:text-[#111111] underline underline-offset-4 py-2 cursor-pointer"
              >
                Clear pieces
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
