import { useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import {
  CURTAIN_ESTIMATE_DISCLAIMER,
  DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  LENGTH_UNIT_OPTIONS,
  calculateExactCurtainMetres,
  formatDimensionForInput,
  sanitizeWideMultiplier,
  toInches,
  type CurtainFabricWidthIn,
  type LengthUnit,
} from '../lib/calculator';
import { formatINR } from '../data/fabrics';
import { buildWhatsAppShareUrl } from '../lib/fabricCopy';
import type { Fabric } from '../types';
import { FabricSwatch } from './FabricSwatch';

export interface CurtainCalculatorSectionProps {
  /** Optional fabric used to prefill width (54" vs 110") and pattern toggle */
  selectedFabric?: Fabric | null;
  /** Staff-editable 110" multiplier from heroConfig */
  wideCurtainMultiplier?: number;
  /** Placement variant controls primary CTA wording & outer chrome */
  variant?: 'homepage' | 'fabric-page' | 'standalone';
  /** Optional anchor id (e.g. "how-much-fabric") for smooth scrolling */
  sectionId?: string;
  /** Called on fabric page / standalone when clicking "Use this quantity" */
  onUseQuantity?: (metres: number, fabricId?: string) => void;
  /** Called on homepage when clicking "Choose a curtain fabric" */
  onChooseCurtainFabric?: () => void;
  /** Called when clicking "Book measurement" */
  onBookMeasurement?: () => void;
  /** Optional clear selected fabric callback (standalone view) */
  onClearSelectedFabric?: () => void;
  /** Hide the internal section heading when wrapper already renders it */
  hideHeading?: boolean;
}

export function getInitialFabricWidth(fabric?: Fabric | null): CurtainFabricWidthIn {
  if (!fabric) return 54;
  return fabric.widthCm >= 220 ? 110 : 54;
}

export function isPatternedOrOneWayFabric(fabric?: Fabric | null): boolean {
  if (!fabric) return false;
  if (fabric.pattern && fabric.pattern.toLowerCase() !== 'plain') return true;
  if (
    fabric.patternRepeat &&
    fabric.patternRepeat.trim() &&
    !/^(none|no|n\/a|0)$/i.test(fabric.patternRepeat.trim())
  ) {
    return true;
  }
  return false;
}

function formatMetresClean(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
}

/** Smooth interactive window schematic with gold rod & wine curtain panels gliding in */
function WindowPreviewDrawing({
  widthInches,
  heightInches,
  unit,
  fabricWidthInches,
  panelsPerWindow,
  isContactCase,
  valid,
  gradientSuffix,
}: {
  widthInches: number;
  heightInches: number;
  unit: LengthUnit;
  fabricWidthInches: CurtainFabricWidthIn;
  panelsPerWindow: number;
  isContactCase: boolean;
  valid: boolean;
  gradientSuffix: string;
}) {
  const [curtainsDrawn, setCurtainsDrawn] = useState(false);

  // Trigger smooth curtain glide-in whenever dimensions / width / panels change
  useEffect(() => {
    setCurtainsDrawn(false);
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => setCurtainsDrawn(true));
    });
    return () => {
      window.cancelAnimationFrame(outer);
      if (inner) window.cancelAnimationFrame(inner);
    };
  }, [widthInches, heightInches, fabricWidthInches, panelsPerWindow]);

  const safeW = valid && widthInches > 0 ? widthInches : 72;
  const safeH = valid && heightInches > 0 ? heightInches : 96;

  // Map window proportions comfortably into SVG viewport (380 × 268)
  const maxBoxW = 240;
  const maxBoxH = 160;
  const minBoxW = 92;
  const minBoxH = 82;
  const ratio = Math.max(0.38, Math.min(2.6, safeW / safeH));

  let winW: number;
  let winH: number;
  if (ratio >= maxBoxW / maxBoxH) {
    winW = maxBoxW;
    winH = Math.max(minBoxH, Math.round(maxBoxW / ratio));
  } else {
    winH = maxBoxH;
    winW = Math.max(minBoxW, Math.round(maxBoxH * ratio));
  }

  const cx = 190;
  const rodY = 48;
  const winX = Math.round(cx - winW / 2);
  const winY = rodY + 12;
  const rodPad = 24;
  const rodLeft = winX - rodPad;
  const rodRight = winX + winW + rodPad;
  const drapeH = winH + 18;

  // Curtain panel geometry
  const displayPanels =
    fabricWidthInches === 54
      ? Math.max(1, Math.min(10, panelsPerWindow || 2))
      : 2;
  const leftCount = Math.ceil(displayPanels / 2);
  const rightCount = Math.floor(displayPanels / 2);

  // Each panel width covers part of the rod proportionally (with a natural light gap in center)
  const fullSideSpan = winW * 0.36;
  const leftPanelW = leftCount > 0 ? fullSideSpan / leftCount : 0;
  const rightPanelW = rightCount > 0 ? fullSideSpan / rightCount : 0;

  const widthLabel = valid
    ? `${formatDimensionForInput(safeW, unit)} ${unit}`
    : '—';
  const heightLabel = valid
    ? `${formatDimensionForInput(safeH, unit)} ${unit}`
    : '—';

  const goldId = `alfy-gold-rod-${gradientSuffix}`;
  const wineId = `alfy-wine-fold-${gradientSuffix}`;
  const lightId = `alfy-window-light-${gradientSuffix}`;
  const reducedClass =
    'motion-reduce:transition-none motion-reduce:transform-none';

  return (
    <div className="bg-[#FBF8F3] border border-[#D9D1C4] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-[#D9D1C4]">
        <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5C5852]">
          Live window preview
        </p>
        {valid && !isContactCase && (
          <p className="text-[11px] font-mono font-semibold text-[#7A1F32] tabular-nums">
            {fabricWidthInches === 54
              ? `${panelsPerWindow} panel${panelsPerWindow === 1 ? '' : 's'} · 54" cloth`
              : 'Seamless wide width · 110" cloth'}
          </p>
        )}
        {isContactCase && (
          <p className="text-[11px] font-mono text-[#7A1F32]">
            Custom layout
          </p>
        )}
      </div>

      <svg
        viewBox="0 0 380 268"
        role="img"
        aria-label={
          valid
            ? `Window ${widthLabel} wide by ${heightLabel} tall with gold rod and ${
                fabricWidthInches === 54
                  ? `${panelsPerWindow} wine curtain panels`
                  : 'wide wine curtain drapery'
              }`
            : 'Window preview awaiting dimensions'
        }
        className="w-full h-auto max-h-[260px] select-none"
      >
        <defs>
          <linearGradient id={goldId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#EAD29E" />
            <stop offset="48%" stopColor="#B08D57" />
            <stop offset="100%" stopColor="#7C5E2F" />
          </linearGradient>
          <linearGradient id={wineId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#581322" />
            <stop offset="32%" stopColor="#7A1F32" />
            <stop offset="62%" stopColor="#932A40" />
            <stop offset="100%" stopColor="#4F101E" />
          </linearGradient>
          <linearGradient id={lightId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FBF8F3" />
            <stop offset="100%" stopColor="#EAE3D5" />
          </linearGradient>
        </defs>

        {/* Soft recessed wall shadow */}
        <rect
          x={winX - 4}
          y={winY - 4}
          width={winW + 8}
          height={winH + 8}
          fill="#EFE9DE"
          stroke="#D9D1C4"
          strokeWidth="1"
          className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${reducedClass}`}
        />

        {/* Window glass */}
        <rect
          x={winX}
          y={winY}
          width={winW}
          height={winH}
          fill={`url(#${lightId})`}
          stroke="#B8AE9E"
          strokeWidth="1.2"
          className={`transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${reducedClass}`}
        />

        {/* Architectural window mullions */}
        <line
          x1={cx}
          y1={winY}
          x2={cx}
          y2={winY + winH}
          stroke="#C8BFAE"
          strokeWidth="1.2"
        />
        <line
          x1={winX}
          y1={Math.round(winY + winH * 0.52)}
          x2={winX + winW}
          y2={Math.round(winY + winH * 0.52)}
          stroke="#C8BFAE"
          strokeWidth="1.2"
        />

        {/* Subtle window sill */}
        <rect
          x={winX - 10}
          y={winY + winH}
          width={winW + 20}
          height="5"
          fill="#D9D1C4"
          stroke="#B8AE9E"
          strokeWidth="0.6"
        />

        {/* Wine curtain panels — Left stack gliding smoothly inward */}
        <g
          style={{
            transform: curtainsDrawn ? 'translateX(0px)' : 'translateX(-26px)',
            opacity: valid ? (curtainsDrawn ? 1 : 0.35) : 0.2,
            transition:
              'transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease-out',
          }}
          className={reducedClass}
        >
          {Array.from({ length: leftCount }, (_, idx) => {
            const x = winX - 8 + idx * (leftPanelW + 1.5);
            return (
              <g key={`l-${idx}`}>
                <rect
                  x={x}
                  y={rodY + 2}
                  width={Math.max(8, leftPanelW - 0.5)}
                  height={drapeH}
                  fill={`url(#${wineId})`}
                  stroke="#4B0E1B"
                  strokeWidth="0.5"
                />
                {/* Gold curtain ring */}
                <ellipse
                  cx={x + Math.max(8, leftPanelW - 0.5) / 2}
                  cy={rodY + 1}
                  rx="2.6"
                  ry="3.4"
                  fill="none"
                  stroke="#B08D57"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}
        </g>

        {/* Wine curtain panels — Right stack gliding smoothly inward */}
        <g
          style={{
            transform: curtainsDrawn ? 'translateX(0px)' : 'translateX(26px)',
            opacity: valid ? (curtainsDrawn ? 1 : 0.35) : 0.2,
            transition:
              'transform 520ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease-out',
          }}
          className={reducedClass}
        >
          {Array.from({ length: rightCount }, (_, idx) => {
            const x =
              winX +
              winW +
              8 -
              (idx + 1) * (rightPanelW + 1.5) +
              1.5;
            return (
              <g key={`r-${idx}`}>
                <rect
                  x={x}
                  y={rodY + 2}
                  width={Math.max(8, rightPanelW - 0.5)}
                  height={drapeH}
                  fill={`url(#${wineId})`}
                  stroke="#4B0E1B"
                  strokeWidth="0.5"
                />
                {/* Gold curtain ring */}
                <ellipse
                  cx={x + Math.max(8, rightPanelW - 0.5) / 2}
                  cy={rodY + 1}
                  rx="2.6"
                  ry="3.4"
                  fill="none"
                  stroke="#B08D57"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}
        </g>

        {/* Gold rod brackets */}
        <rect x={winX - 10} y={rodY - 3} width="3" height="10" fill="#7C5E2F" />
        <rect x={winX + winW + 7} y={rodY - 3} width="3" height="10" fill="#7C5E2F" />

        {/* Gold curtain rod */}
        <rect
          x={rodLeft}
          y={rodY - 2.5}
          width={rodRight - rodLeft}
          height="5"
          rx="2.5"
          fill={`url(#${goldId})`}
          stroke="#7C5E2F"
          strokeWidth="0.45"
        />

        {/* Sculpted gold finials */}
        <circle
          cx={rodLeft - 3}
          cy={rodY}
          r="5"
          fill={`url(#${goldId})`}
          stroke="#7C5E2F"
          strokeWidth="0.5"
        />
        <circle
          cx={rodRight + 3}
          cy={rodY}
          r="5"
          fill={`url(#${goldId})`}
          stroke="#7C5E2F"
          strokeWidth="0.5"
        />

        {/* Top width dimension hairline */}
        <line
          x1={winX}
          y1="22"
          x2={winX + winW}
          y2="22"
          stroke="#B08D57"
          strokeWidth="1"
        />
        <line x1={winX} y1="18" x2={winX} y2="26" stroke="#B08D57" strokeWidth="1" />
        <line
          x1={winX + winW}
          y1="18"
          x2={winX + winW}
          y2="26"
          stroke="#B08D57"
          strokeWidth="1"
        />
        <text
          x={cx}
          y="14"
          textAnchor="middle"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          fill="#2B2B2B"
        >
          W: {widthLabel}
        </text>

        {/* Right height dimension hairline */}
        <line
          x1={rodRight + 20}
          y1={winY}
          x2={rodRight + 20}
          y2={winY + winH}
          stroke="#B08D57"
          strokeWidth="1"
        />
        <line
          x1={rodRight + 16}
          y1={winY}
          x2={rodRight + 24}
          y2={winY}
          stroke="#B08D57"
          strokeWidth="1"
        />
        <line
          x1={rodRight + 16}
          y1={winY + winH}
          x2={rodRight + 24}
          y2={winY + winH}
          stroke="#B08D57"
          strokeWidth="1"
        />
        <text
          x={rodRight + 28}
          y={winY + winH / 2 + 4}
          textAnchor="start"
          fontSize="10.5"
          fontFamily="IBM Plex Mono, monospace"
          fill="#2B2B2B"
        >
          {heightLabel}
        </text>

        {/* Bottom caption inside drawing for 54-inch panel count */}
        <text
          x={cx}
          y="252"
          textAnchor="middle"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
          fill="#5C5852"
        >
          {!valid
            ? 'Enter width and height to preview'
            : isContactCase
              ? 'Custom tailoring required — contact us'
              : fabricWidthInches === 54
                ? `${panelsPerWindow} panel${panelsPerWindow === 1 ? '' : 's'} shown (${leftCount} left · ${rightCount} right)${
                    panelsPerWindow > 10 ? ' · scaled preview' : ''
                  }`
                : 'Seamless wide-width drapery (2 folds shown)'}
        </text>
      </svg>
    </div>
  );
}

/**
 * Reusable "How much fabric?" curtain calculator section.
 * - Mobile: stacked inputs → live window drawing → result card.
 * - Desktop (lg+): inputs on the left, live window drawing + result card on the right.
 */
export function CurtainCalculatorSection({
  selectedFabric = null,
  wideCurtainMultiplier = DEFAULT_WIDE_CURTAIN_MULTIPLIER,
  variant = 'standalone',
  sectionId = 'how-much-fabric',
  onUseQuantity,
  onChooseCurtainFabric,
  onBookMeasurement,
  onClearSelectedFabric,
  hideHeading = false,
}: CurtainCalculatorSectionProps) {
  const reactId = useId();
  const gradientSuffix = reactId.replace(/[^a-zA-Z0-9_-]/g, '');

  // Canonical exact values stored in inches so unit switching NEVER introduces rounding drift
  const [unit, setUnit] = useState<LengthUnit>('in');
  const [widthInches, setWidthInches] = useState<number>(72);
  const [heightInches, setHeightInches] = useState<number>(96);
  const [widthStr, setWidthStr] = useState<string>('72');
  const [heightStr, setHeightStr] = useState<string>('96');

  const [fabricWidthInches, setFabricWidthInches] =
    useState<CurtainFabricWidthIn>(() => getInitialFabricWidth(selectedFabric));
  const [windowsStr, setWindowsStr] = useState<string>('1');
  const [isPatternedOrOneWay, setIsPatternedOrOneWay] = useState<boolean>(() =>
    isPatternedOrOneWayFabric(selectedFabric)
  );
  const [touchedSubmit, setTouchedSubmit] = useState(false);

  // Sync fabric prefills whenever customer opens a different curtain fabric
  useEffect(() => {
    if (!selectedFabric) return;
    setFabricWidthInches(getInitialFabricWidth(selectedFabric));
    setIsPatternedOrOneWay(isPatternedOrOneWayFabric(selectedFabric));
  }, [selectedFabric]);

  const safeWideMultiplier = useMemo(
    () => sanitizeWideMultiplier(wideCurtainMultiplier),
    [wideCurtainMultiplier]
  );

  const parsedWindows = useMemo(() => {
    const raw = parseFloat(windowsStr);
    if (!Number.isFinite(raw) || raw < 1) return 0;
    return Math.floor(raw);
  }, [windowsStr]);

  const widthError = useMemo(() => {
    const trimmed = widthStr.trim();
    if (!trimmed) return 'Enter window width.';
    const n = parseFloat(trimmed);
    if (!Number.isFinite(n) || n <= 0) return 'Width must be greater than 0.';
    return null;
  }, [widthStr]);

  const heightError = useMemo(() => {
    const trimmed = heightStr.trim();
    if (!trimmed) return 'Enter window height.';
    const n = parseFloat(trimmed);
    if (!Number.isFinite(n) || n <= 0) return 'Height must be greater than 0.';
    return null;
  }, [heightStr]);

  const windowsError = useMemo(() => {
    if (!windowsStr.trim()) return 'Enter number of windows (1 or more).';
    if (parsedWindows < 1) return 'Must be at least 1 window.';
    return null;
  }, [windowsStr, parsedWindows]);

  const hasInputErrors = Boolean(widthError || heightError || windowsError);

  const result = useMemo(
    () =>
      calculateExactCurtainMetres({
        widthInches: widthError ? 0 : widthInches,
        heightInches: heightError ? 0 : heightInches,
        fabricWidthInches,
        windows: parsedWindows,
        wideMultiplier: safeWideMultiplier,
        isPatternedOrOneWay,
      }),
    [
      widthError,
      heightError,
      widthInches,
      heightInches,
      fabricWidthInches,
      parsedWindows,
      safeWideMultiplier,
      isPatternedOrOneWay,
    ]
  );

  const handleUnitChange = (nextUnit: LengthUnit) => {
    if (nextUnit === unit) return;
    setUnit(nextUnit);
    if (widthInches > 0) {
      setWidthStr(formatDimensionForInput(widthInches, nextUnit));
    } else {
      setWidthStr('');
    }
    if (heightInches > 0) {
      setHeightStr(formatDimensionForInput(heightInches, nextUnit));
    } else {
      setHeightStr('');
    }
  };

  const handleWidthInput = (raw: string) => {
    setWidthStr(raw);
    const num = parseFloat(raw);
    if (Number.isFinite(num) && num > 0) {
      setWidthInches(toInches(num, unit));
    } else {
      setWidthInches(0);
    }
  };

  const handleHeightInput = (raw: string) => {
    setHeightStr(raw);
    const num = parseFloat(raw);
    if (Number.isFinite(num) && num > 0) {
      setHeightInches(toInches(num, unit));
    } else {
      setHeightInches(0);
    }
  };

  const adjustWindows = (delta: number) => {
    const current = parsedWindows >= 1 ? parsedWindows : 1;
    const next = Math.max(1, Math.min(50, current + delta));
    setWindowsStr(String(next));
  };

  const isContactCase = result.status === 'contact-height';
  const showHomepageCta =
    variant === 'homepage' || (variant === 'standalone' && !selectedFabric);

  const handlePrimaryCta = () => {
    if (showHomepageCta) {
      onChooseCurtainFabric?.();
      return;
    }
    setTouchedSubmit(true);
    if (hasInputErrors || result.status !== 'ok') return;
    onUseQuantity?.(result.totalMetres, selectedFabric?.id);
  };

  const whatsappSummary = useMemo(() => {
    const fabricPart = selectedFabric
      ? ` Fabric: ${selectedFabric.name} (${selectedFabric.sku}).`
      : '';
    if (isContactCase) {
      return `Hello ALFY HOMES, please help calculate curtain fabric (${widthStr} × ${heightStr} ${unit}, ${parsedWindows || 1} window(s), ${fabricWidthInches}" width — height + 10" exceeds 110" wide roll).${fabricPart}`;
    }
    if (result.status !== 'ok') {
      return `Hello ALFY HOMES, I need help calculating curtain fabric yardage.${fabricPart}`;
    }
    const detail =
      fabricWidthInches === 54
        ? `${result.panelsPerWindow} panels/window, ${result.metresPerPanel.toFixed(2)} m/panel`
        : `110" wide (${safeWideMultiplier}× multiplier)`;
    const patternNote = isPatternedOrOneWay ? ' (patterned/one-way cloth)' : '';
    return `Hello ALFY HOMES, curtain estimate: ${formatMetresClean(result.totalMetres)} m (${result.totalYards} yd / ${result.totalFeet} ft) for ${result.windows} window(s) of ${widthStr} × ${heightStr} ${unit} (${detail})${patternNote}.${fabricPart}`;
  }, [
    selectedFabric,
    isContactCase,
    result,
    widthStr,
    heightStr,
    unit,
    parsedWindows,
    fabricWidthInches,
    safeWideMultiplier,
    isPatternedOrOneWay,
  ]);

  const wrapperClass =
    variant === 'homepage'
      ? 'bg-[#F7F2EA] text-[#2B2B2B] border-b border-[#B08D57]/55'
      : variant === 'fabric-page'
        ? 'mt-12 pt-10 border-t border-[#B08D57]/55 text-[#2B2B2B]'
        : 'text-[#2B2B2B]';

  const innerClass =
    variant === 'homepage'
      ? 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-16'
      : '';

  return (
    <section
      id={sectionId}
      aria-labelledby={`${sectionId}-heading`}
      className={wrapperClass}
    >
      <div className={innerClass}>
        {!hideHeading && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7 pb-5 border-b border-[#B08D57]/45">
            <div>
              <p className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#5C5852] mb-1.5">
                {variant === 'fabric-page' && selectedFabric
                  ? `Curtain Estimator · ${selectedFabric.widthCm} cm roll (${getInitialFabricWidth(selectedFabric)}")`
                  : 'Curtain Yardage Estimator'}
              </p>
              <h2
                id={`${sectionId}-heading`}
                className="font-display font-extrabold text-[clamp(1.75rem,3.6vw,2.75rem)] uppercase text-[#2B2B2B] tracking-[-0.03em] leading-[0.98]"
              >
                How much fabric?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#5C5852] max-w-md leading-relaxed">
              Enter your window size in any unit to see panel count, live drapery preview, and estimated metres rounded up to the next 0.5 m.
            </p>
          </div>
        )}

        {/* Mobile: stacked inputs → drawing → result | Desktop (lg+): inputs left, drawing + result right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Inputs (Left on desktop, First on mobile) */}
          <div className="lg:col-span-6 space-y-5 bg-[#FBF8F3] border border-[#D9D1C4] p-5 sm:p-7">
            {selectedFabric && variant === 'standalone' && (
              <div className="flex items-center gap-3 p-3 bg-[#DDE2D5] border border-[#C6CEBC]">
                <div className="w-12 h-12 shrink-0 overflow-hidden border border-[#2B2B2B]/15 bg-[#FBF8F3]">
                  <FabricSwatch
                    hex={selectedFabric.variants[0]?.hex || '#888888'}
                    accentHex={selectedFabric.variants[0]?.accentHex || '#666666'}
                    weave={selectedFabric.weave}
                    opacity={selectedFabric.opacity}
                    view="flat"
                    photoUrl={selectedFabric.photoUrl}
                    className="w-full h-full"
                    label={selectedFabric.name}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#4B5044]">
                    Selected fabric · {selectedFabric.widthCm} cm roll ({getInitialFabricWidth(selectedFabric)}&quot;)
                  </p>
                  <p className="text-sm font-semibold text-[#2B2B2B] truncate">
                    {selectedFabric.name} · {formatINR(selectedFabric.pricePerMetre)}/m
                  </p>
                </div>
                {onClearSelectedFabric && (
                  <button
                    type="button"
                    onClick={onClearSelectedFabric}
                    className="text-[11px] font-mono underline underline-offset-4 text-[#2B2B2B] hover:text-[#7A1F32] cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                )}
              </div>
            )}

            {/* Unit buttons: inch, cm, feet, mm, metre */}
            <div>
              <span className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[#5C5852] mb-2">
                Measurement unit
              </span>
              <div
                role="group"
                aria-label="Measurement unit"
                className="grid grid-cols-5 border border-[#D9D1C4] bg-[#F7F2EA] p-0.5 gap-0.5"
              >
                {LENGTH_UNIT_OPTIONS.map((opt) => {
                  const active = unit === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleUnitChange(opt.id)}
                      className={`py-2.5 min-h-[44px] text-[11px] sm:text-xs font-mono cursor-pointer transition-colors whitespace-nowrap active:scale-[0.97] ${
                        active
                          ? 'bg-[#7A1F32] text-[#F7F2EA] font-semibold'
                          : 'text-[#5C5852] hover:text-[#2B2B2B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Width & Height */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                  Window width ({unit})
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  inputMode="decimal"
                  value={widthStr}
                  onChange={(e) => handleWidthInput(e.target.value)}
                  placeholder={`e.g. ${formatDimensionForInput(72, unit)}`}
                  aria-invalid={Boolean(widthError)}
                  className={`w-full bg-[#F7F2EA] border px-3.5 py-3 min-h-[48px] text-base font-mono tabular-nums text-[#2B2B2B] outline-none transition-colors ${
                    widthError
                      ? 'border-[#7A1F32] focus:border-[#7A1F32]'
                      : 'border-[#D9D1C4] focus:border-[#2B2B2B]'
                  }`}
                />
                {widthError && (
                  <span className="block mt-1 text-xs text-[#7A1F32]" role="alert">
                    {widthError}
                  </span>
                )}
              </label>

              <label className="block">
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                  Window height ({unit})
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  inputMode="decimal"
                  value={heightStr}
                  onChange={(e) => handleHeightInput(e.target.value)}
                  placeholder={`e.g. ${formatDimensionForInput(96, unit)}`}
                  aria-invalid={Boolean(heightError)}
                  className={`w-full bg-[#F7F2EA] border px-3.5 py-3 min-h-[48px] text-base font-mono tabular-nums text-[#2B2B2B] outline-none transition-colors ${
                    heightError
                      ? 'border-[#7A1F32] focus:border-[#7A1F32]'
                      : 'border-[#D9D1C4] focus:border-[#2B2B2B]'
                  }`}
                />
                {heightError && (
                  <span className="block mt-1 text-xs text-[#7A1F32]" role="alert">
                    {heightError}
                  </span>
                )}
              </label>
            </div>

            {/* Fabric width (54" or 110") & Number of windows */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                  Fabric width
                </span>
                <div className="grid grid-cols-2 border border-[#D9D1C4] bg-[#F7F2EA] p-0.5 gap-0.5">
                  {([54, 110] as CurtainFabricWidthIn[]).map((fw) => {
                    const active = fabricWidthInches === fw;
                    return (
                      <button
                        key={fw}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFabricWidthInches(fw)}
                        className={`py-2.5 min-h-[44px] text-xs font-mono cursor-pointer transition-colors active:scale-[0.98] ${
                          active
                            ? 'bg-[#2B2B2B] text-[#F7F2EA] font-semibold'
                            : 'text-[#5C5852] hover:text-[#2B2B2B]'
                        }`}
                      >
                        {fw} inch
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#5C5852] mb-1.5">
                  Number of windows
                </span>
                <div className="flex items-stretch border border-[#D9D1C4] bg-[#F7F2EA]">
                  <button
                    type="button"
                    aria-label="Decrease windows"
                    onClick={() => adjustWindows(-1)}
                    className="w-11 min-h-[46px] flex items-center justify-center text-[#2B2B2B] hover:bg-[#EFE9DE] cursor-pointer active:scale-95 transition-transform"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    aria-label="Number of windows"
                    value={windowsStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '' || /^\d+$/.test(raw)) {
                        setWindowsStr(raw);
                      }
                    }}
                    className="flex-1 min-w-0 bg-transparent text-center font-mono text-sm font-semibold tabular-nums text-[#2B2B2B] outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase windows"
                    onClick={() => adjustWindows(1)}
                    className="w-11 min-h-[46px] flex items-center justify-center text-[#2B2B2B] hover:bg-[#EFE9DE] cursor-pointer active:scale-95 transition-transform"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {windowsError && (
                  <span className="block mt-1 text-xs text-[#7A1F32]" role="alert">
                    {windowsError}
                  </span>
                )}
              </div>
            </div>

            {/* Printed / patterned fabric toggle — keeps basic estimate visible with disclaimer */}
            <label className="flex items-start gap-3 pt-3 border-t border-[#D9D1C4] cursor-pointer">
              <input
                type="checkbox"
                checked={isPatternedOrOneWay}
                onChange={(e) => setIsPatternedOrOneWay(e.target.checked)}
                className="mt-0.5 w-5 h-5 accent-[#7A1F32] shrink-0"
              />
              <span className="text-sm text-[#2B2B2B]">
                Printed, patterned, or one-way fabric
                <span className="block text-xs text-[#5C5852] mt-0.5">
                  We show the basic estimate below and confirm final quantity for repeat matching before your order.
                </span>
              </span>
            </label>

            {touchedSubmit && hasInputErrors && (
              <p
                role="alert"
                className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3.5 py-2.5"
              >
                Please enter a valid window width, height, and at least 1 window.
              </p>
            )}
          </div>

          {/* Drawing + Result (Right on desktop, Stacked beneath inputs on mobile) */}
          <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-24">
            <WindowPreviewDrawing
              widthInches={widthInches}
              heightInches={heightInches}
              unit={unit}
              fabricWidthInches={fabricWidthInches}
              panelsPerWindow={result.panelsPerWindow}
              isContactCase={isContactCase}
              valid={!widthError && !heightError}
              gradientSuffix={gradientSuffix}
            />

            {/* Result Panel */}
            <div className="bg-[#DDE2D5] border border-[#C6CEBC] p-5 sm:p-7 space-y-5">
              {isContactCase ? (
                <div className="space-y-3">
                  <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4B5044]">
                    Calculation result
                  </p>
                  <p className="font-display font-extrabold text-2xl sm:text-3xl text-[#7A1F32] tracking-[-0.02em] leading-tight">
                    Contact us for calculation
                  </p>
                  <p className="text-sm text-[#2B2B2B] leading-relaxed">
                    Your height plus 10&quot; allowance ({(heightInches + 10).toFixed(1)}&quot;) exceeds the 110&quot; wide-width roll height. Switch to 54 inch fabric or message our team for a custom seam plan.
                  </p>
                  <p
                    data-testid="calc-disclaimer"
                    className="text-xs text-[#2B2B2B] bg-[#FBF8F3]/80 border border-[#B08D57]/55 px-3 py-2.5 leading-relaxed"
                  >
                    {CURTAIN_ESTIMATE_DISCLAIMER}
                  </p>
                </div>
              ) : hasInputErrors || result.status !== 'ok' ? (
                <div className="space-y-2.5">
                  <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4B5044]">
                    Total fabric needed
                  </p>
                  <p className="font-display font-extrabold text-4xl sm:text-5xl text-[#2B2B2B]/55 tabular-nums">
                    —
                  </p>
                  <p className="text-xs text-[#3D4238]">
                    Enter positive window width, height, and number of windows above.
                  </p>
                  <p
                    data-testid="calc-disclaimer"
                    className="text-xs text-[#2B2B2B] bg-[#FBF8F3]/80 border border-[#B08D57]/55 px-3 py-2.5 leading-relaxed"
                  >
                    {CURTAIN_ESTIMATE_DISCLAIMER}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#4B5044]">
                        Total fabric needed
                      </p>
                      <p
                        data-testid="calc-total-metres"
                        className="mt-1 font-display font-extrabold text-5xl sm:text-6xl tabular-nums text-[#2B2B2B] tracking-[-0.03em] leading-none"
                      >
                        {formatMetresClean(result.totalMetres)} m
                      </p>
                    </div>
                    <div className="text-left sm:text-right font-mono text-xs sm:text-sm text-[#3D4238] tabular-nums space-y-0.5">
                      <p>{result.totalYards.toFixed(2)} yards</p>
                      <p>{result.totalFeet.toFixed(2)} feet</p>
                    </div>
                  </div>

                  {/* Required verbatim disclaimer directly below the total */}
                  <p
                    data-testid="calc-disclaimer"
                    className="text-xs text-[#2B2B2B] bg-[#FBF8F3]/85 border border-[#B08D57]/60 px-3.5 py-2.5 leading-relaxed"
                  >
                    {CURTAIN_ESTIMATE_DISCLAIMER}
                  </p>

                  <dl className="pt-4 border-t border-[#B08D57]/55 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
                    <div>
                      <dt className="text-[#4B5044] text-[11px] font-mono uppercase tracking-[0.08em]">
                        Panels
                      </dt>
                      <dd
                        data-testid="calc-panels"
                        className="mt-0.5 font-mono font-semibold text-base tabular-nums text-[#2B2B2B]"
                      >
                        {result.panelsPerWindow}
                        {result.windows > 1
                          ? ` × ${result.windows}`
                          : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#4B5044] text-[11px] font-mono uppercase tracking-[0.08em]">
                        Metres / panel
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-base tabular-nums text-[#2B2B2B]">
                        {result.metresPerPanel.toFixed(2)} m
                      </dd>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="text-[#4B5044] text-[11px] font-mono uppercase tracking-[0.08em]">
                        Rounded from
                      </dt>
                      <dd className="mt-0.5 font-mono text-base tabular-nums text-[#2B2B2B]">
                        {result.rawMetres.toFixed(2)} m
                      </dd>
                    </div>
                  </dl>
                </>
              )}

              {/* Primary Actions */}
              <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={
                    !showHomepageCta &&
                    (hasInputErrors || result.status !== 'ok')
                  }
                  onClick={handlePrimaryCta}
                  className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] disabled:opacity-45 text-[#F7F2EA] px-5 py-3.5 min-h-[48px] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:cursor-not-allowed transition-colors active:scale-[0.985]"
                >
                  {showHomepageCta ? (
                    <>
                      <span>Choose a curtain fabric</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4 shrink-0" />
                      <span>Use this quantity</span>
                    </>
                  )}
                </button>
                {onBookMeasurement && (
                  <button
                    type="button"
                    onClick={onBookMeasurement}
                    className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#FBF8F3] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] text-[#2B2B2B] px-5 py-3.5 min-h-[48px] text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors active:scale-[0.985]"
                  >
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span>Book measurement</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <a
                  href={buildWhatsAppShareUrl(whatsappSummary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#2B2B2B] hover:text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Send estimate on WhatsApp</span>
                </a>
                <span className="font-mono text-[10.5px] text-[#4B5044] tabular-nums">
                  {fabricWidthInches === 110
                    ? `110" factor: ${safeWideMultiplier}×`
                    : '54" formula: 20" panel width'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
