import { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Plus, SwatchBook, X } from 'lucide-react';
import { MATERIAL_LABELS, OPACITY_LABELS, USE_LABELS, formatINR } from '../data/fabrics';
import type { CartItemMode, Fabric } from '../types';
import { FabricSwatch } from './FabricSwatch';

interface QuickViewModalProps {
  fabric: Fabric | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleWishlist?: (fabricId: string) => void;
  onOpenFull: (fabricId: string) => void;
  onRequestRoomAdd?: (fabric: Fabric, variantId?: string, defaultMode?: CartItemMode) => void;
}

export function QuickViewModal({
  fabric,
  isSaved,
  onClose,
  onToggleWishlist,
  onOpenFull,
  onRequestRoomAdd,
}: QuickViewModalProps) {
  const [variantId, setVariantId] = useState('');

  useEffect(() => {
    if (fabric) {
      setVariantId(fabric.variants[0]?.id ?? '');
    }
  }, [fabric]);

  useEffect(() => {
    if (!fabric) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fabric, onClose]);

  if (!fabric) return null;

  const variant =
    fabric.variants.find((v) => v.id === variantId) ?? fabric.variants[0];
  const sellingUnit = fabric.sellingUnit ?? 'metre';
  const swatchAvail = fabric.swatchAvailable !== false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quickview-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#FFFFFF] border border-[#D6D6D3] shadow-[0_24px_60px_rgba(0,0,0,0.2)] grid grid-cols-1 md:grid-cols-12 overflow-hidden animate-page-enter"
      >
        <div className="md:col-span-6 bg-[#F6F5F2] border-b md:border-b-0 md:border-r border-[#D6D6D3] p-4 flex flex-col">
          <div className="aspect-[4/4.2] w-full overflow-hidden border border-[#D6D6D3] bg-[#FFFFFF]">
            <FabricSwatch
              hex={variant.hex}
              accentHex={variant.accentHex}
              weave={fabric.weave}
              opacity={fabric.opacity}
              view={fabric.photoUrl ? 'flat' : 'drape'}
              photoUrl={fabric.photoUrl}
              className="w-full h-full"
              label={`${fabric.name} in ${variant.name}`}
            />
          </div>
          <p className="mt-2.5 text-[11px] font-mono text-[#66635E] flex items-center justify-between">
            <span>{fabric.sku}</span>
            <span>{swatchAvail ? 'Swatch Available' : 'Consult Only'}</span>
          </p>
        </div>

        <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#A7957E]">
                  {MATERIAL_LABELS[fabric.material]} · {OPACITY_LABELS[fabric.opacity]}
                </p>
                <h2
                  id="quickview-title"
                  className="font-display font-bold text-2xl sm:text-3xl uppercase text-[#111111] mt-1 leading-tight"
                >
                  {fabric.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close quick view"
                className="p-1.5 text-[#66635E] hover:text-[#111111] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="font-mono text-xl text-[#171717] tabular-nums">
              {formatINR(fabric.pricePerMetre)}
              <span className="text-xs font-sans text-[#525252]">
                {' '}
                / {sellingUnit}
              </span>
            </p>

            <p className="text-xs text-[#525252] leading-relaxed">
              {fabric.tagline}. {fabric.description}
            </p>

            <div>
              <p className="text-[11px] text-[#7A7874] mb-2">
                Shade: <span className="text-[#171717] font-medium">{variant.name}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {fabric.variants.map((v) => {
                  const active = v.id === variant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariantId(v.id)}
                      title={v.name}
                      className={`w-7 h-7 p-0.5 border cursor-pointer ${
                        active ? 'border-[#171717]' : 'border-[#D8D6D1]'
                      }`}
                    >
                      <span
                        className="block w-full h-full"
                        style={{ backgroundColor: v.hex }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-[#D8D6D1] text-xs">
              <div>
                <dt className="text-[#7A7874]">Width</dt>
                <dd className="font-mono text-[#171717]">{fabric.widthCm} cm</dd>
              </div>
              <div>
                <dt className="text-[#7A7874]">Weight</dt>
                <dd className="font-mono text-[#171717]">{fabric.gsm} gsm</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#7A7874]">Composition &amp; Use</dt>
                <dd className="text-[#171717]">
                  {fabric.composition} · {USE_LABELS[fabric.use]}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="grid grid-cols-2 gap-2.5">
              {onRequestRoomAdd && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestRoomAdd(
                      fabric,
                      variant.id,
                      fabric.opacity === 'sheer' || fabric.material === 'sheer'
                        ? 'sheers'
                        : fabric.use === 'upholstery'
                          ? 'upholstery'
                          : 'curtains'
                    );
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 bg-[#171717] text-white px-3.5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Fabric</span>
                </button>
              )}
              {onRequestRoomAdd && swatchAvail && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestRoomAdd(fabric, variant.id, 'swatch');
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 border border-[#171717] bg-[#FFFFFF] text-[#171717] px-3.5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  <SwatchBook className="w-3.5 h-3.5" />
                  <span>Order Swatch</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFull(fabric.id);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#171717] underline underline-offset-4 cursor-pointer"
              >
                <span>Open Full Specifications &amp; Metre Calculator</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={() => onToggleWishlist(fabric.id)}
                  className="inline-flex items-center gap-1 text-xs text-[#525252] hover:text-[#171717] cursor-pointer"
                >
                  <Bookmark
                    className="w-3.5 h-3.5"
                    fill={isSaved ? 'currentColor' : 'none'}
                  />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
