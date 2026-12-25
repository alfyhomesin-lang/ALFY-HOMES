import { useEffect, useState, type FormEvent } from 'react';
import { Check, Download, MessageCircle, Ruler, X } from 'lucide-react';
import { formatINR } from '../data/fabrics';
import { CURTAIN_ESTIMATE_DISCLAIMER } from '../lib/calculator';
import { isValidIndianMobile, normalizeIndianMobile } from '../lib/crypto';
import { buildWhatsAppShareUrl } from '../lib/fabricCopy';
import { submitFabricOrder } from '../lib/firestoreService';
import {
  downloadOrderReceiptPdf,
  type OrderReceiptPdfOptions,
} from '../lib/receiptPdf';
import {
  buildLiningBreakdown,
  buildLiningFieldsForCartOrOrder,
  isLiningEligibleFabric,
  normalizeLiningChoice,
} from '../lib/lining';
import { getCategoryLabel } from '../lib/selectionRules';
import type {
  CartItemMode,
  ContactDetails,
  CurtainLiningChoice,
  CustomerSession,
  Fabric,
  LiningConfig,
} from '../types';
import { CurtainLiningSelector } from './CurtainLiningSelector';

interface DirectOrderModalProps {
  open: boolean;
  fabric: Fabric | null;
  initialVariantId?: string;
  initialMetres?: number | null;
  initialLiningChoice?: CurtainLiningChoice;
  liningConfig?: LiningConfig;
  session?: CustomerSession | null;
  savedContact?: ContactDetails | null;
  onClose: () => void;
  onHelpMeMeasure: (fabricId: string) => void;
  onSaveContact: (contact: ContactDetails) => void;
}

interface DirectOrderReceipt {
  orderCode: string;
  requestCode: string;
  variantName: string;
  variantHex: string;
  metres: number;
  estimatedTotal: number;
  liningChoice?: CurtainLiningChoice;
  liningMetres?: number | null;
  liningPricePerMetre?: number;
  liningWidthCm?: number;
  liningStitchingCharge?: number;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  pinCode: string;
}

export function DirectOrderModal({
  open,
  fabric,
  initialVariantId,
  initialMetres,
  initialLiningChoice = 'none',
  liningConfig,
  session,
  savedContact,
  onClose,
  onHelpMeMeasure,
  onSaveContact,
}: DirectOrderModalProps) {
  const [variantId, setVariantId] = useState('');
  const [metresInput, setMetresInput] = useState('5');
  const [liningChoice, setLiningChoice] = useState<CurtainLiningChoice>('none');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<DirectOrderReceipt | null>(null);

  useEffect(() => {
    if (!open || !fabric) return;
    setVariantId(initialVariantId || fabric.variants[0]?.id || '');
    setMetresInput(
      initialMetres && Number.isFinite(initialMetres) && initialMetres > 0
        ? String(initialMetres)
        : '5'
    );
    setLiningChoice(
      isLiningEligibleFabric(fabric, 'curtains')
        ? normalizeLiningChoice(initialLiningChoice)
        : 'none'
    );
    setCustomerName(session?.name || savedContact?.name || '');
    setPhone(session?.mobile || savedContact?.phone || '');
    setAddress(savedContact?.address || '');
    setPinCode(savedContact?.pinCode || '');
    setError(null);
    setReceipt(null);
    setSubmitting(false);
  }, [
    open,
    fabric,
    initialVariantId,
    initialMetres,
    initialLiningChoice,
    session,
    savedContact,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !fabric) return null;

  const variant =
    fabric.variants.find((v) => v.id === variantId) ?? fabric.variants[0];
  const parsedMetres = Math.max(0, Number(metresInput) || 0);
  const safeMetres = parsedMetres > 0 ? Math.max(1, parsedMetres) : 0;
  const estimatedTotal = safeMetres * fabric.pricePerMetre;

  const itemMode: CartItemMode =
    fabric.opacity === 'sheer' || fabric.material === 'sheer'
      ? 'sheers'
      : fabric.use === 'upholstery'
        ? 'upholstery'
        : 'curtains';

  const liningEligible = isLiningEligibleFabric(fabric, 'curtains');
  const activeLiningBreakdown = liningEligible
    ? buildLiningBreakdown({ liningChoice }, liningConfig)
    : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (safeMetres < 1) {
      setError('Please enter at least 1 metre (or tap "Help me measure").');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (address.trim().length < 10) {
      setError('Please enter your full delivery address.');
      return;
    }
    const cleanPin = pinCode.replace(/\D/g, '').slice(0, 6);
    if (!/^[0-9]{6}$/.test(cleanPin)) {
      setError('Please enter a valid 6-digit PIN code.');
      return;
    }

    const cleanPhone = normalizeIndianMobile(phone);
    const liningFields = liningEligible
      ? buildLiningFieldsForCartOrOrder(liningChoice, liningConfig)
      : {};
    setSubmitting(true);
    try {
      const res = await submitFabricOrder({
        customerName: customerName.trim(),
        phone: cleanPhone,
        email: session?.email || savedContact?.email || undefined,
        deliveryAddress: address.trim(),
        pinCode: cleanPin,
        preferredContactMethod: 'WhatsApp',
        items: [
          {
            fabricId: fabric.id,
            fabricName: fabric.name,
            fabricSku: fabric.sku,
            variantId: variant.id,
            variantName: variant.name,
            mode: itemMode,
            category:
              itemMode === 'sheers'
                ? 'sheers'
                : itemMode === 'upholstery'
                  ? 'upholstery'
                  : 'curtains',
            metres: safeMetres,
            pricePerMetre: fabric.pricePerMetre,
            room: 'Direct Order',
            ...liningFields,
          },
        ],
      });

      const receiptEmail = session?.email || savedContact?.email || undefined;
      onSaveContact({
        name: customerName.trim(),
        phone: cleanPhone,
        email: receiptEmail,
        address: address.trim(),
        pinCode: cleanPin,
      });

      const nextReceipt: DirectOrderReceipt = {
        orderCode: res.orderCode,
        requestCode: res.requestCode,
        variantName: variant.name,
        variantHex: variant.hex,
        metres: safeMetres,
        estimatedTotal: res.subtotal,
        ...liningFields,
        customerName: customerName.trim(),
        phone: cleanPhone,
        email: receiptEmail,
        address: address.trim(),
        pinCode: cleanPin,
      };
      setReceipt(nextReceipt);

      try {
        downloadOrderReceiptPdf(buildReceiptPayload(nextReceipt));
      } catch {
        // Confirmation UI still offers manual PDF receipt download if browser blocks auto-save
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not send your order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const buildReceiptPayload = (rec: DirectOrderReceipt): OrderReceiptPdfOptions => ({
    receiptTitle: 'OFFICIAL FABRIC ORDER RECEIPT',
    orderCode: rec.orderCode,
    requestCode: rec.requestCode,
    customerName: rec.customerName,
    phone: rec.phone,
    email: rec.email,
    deliveryAddress: rec.address,
    pinCode: rec.pinCode,
    liningConfig,
    subtotal: rec.estimatedTotal,
    items: [
      {
        room: 'Direct Order',
        usage: getCategoryLabel(
          itemMode === 'sheers'
            ? 'sheers'
            : itemMode === 'upholstery'
              ? 'upholstery'
              : 'curtains'
        ),
        fabricName: fabric.name,
        fabricSku: fabric.sku,
        variantName: rec.variantName,
        variantHex: rec.variantHex,
        intent: 'order',
        metres: rec.metres,
        pricePerMetre: fabric.pricePerMetre,
        liningChoice: rec.liningChoice,
        liningMetres: rec.liningMetres,
        liningPricePerMetre: rec.liningPricePerMetre,
        liningWidthCm: rec.liningWidthCm,
        liningStitchingCharge: rec.liningStitchingCharge,
      },
    ],
  });

  const receiptLiningBd = receipt && liningEligible
    ? buildLiningBreakdown(receipt, liningConfig)
    : null;

  const whatsappMessage = receipt
    ? `Hello ALFY HOMES, my fabric order reference is ${receipt.orderCode} (Request ${receipt.requestCode}). Fabric: ${fabric.name} (${fabric.sku}), Colour: ${receipt.variantName}, Quantity: ${receipt.metres} m, Cloth Estimate: ${formatINR(receipt.estimatedTotal)}${
        receiptLiningBd
          ? `, Lining: ${receiptLiningBd.choiceLabel} (Qty: ${receiptLiningBd.quantityText}, Cost: ${receiptLiningBd.costText})`
          : ''
      }. PIN: ${receipt.pinCode}. Please confirm price, stock and delivery.`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${fabric.name}`}
      onClick={onClose}
    >
      <div
        className="bg-[#FBF8F3] border border-[#B08D57]/60 w-full sm:max-w-lg max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#B08D57]/55">
          <div className="min-w-0">
            <p className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-[#5C5852]">
              Quick Order · No Login Required
            </p>
            <h2 className="font-display font-extrabold text-xl text-[#2B2B2B] uppercase tracking-[-0.02em] truncate">
              {fabric.name}
            </h2>
            <p className="text-xs font-mono text-[#5C5852] mt-0.5 tabular-nums">
              {fabric.sku} · {formatINR(fabric.pricePerMetre)} / {fabric.sellingUnit ?? 'metre'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order form"
            className="p-1.5 text-[#5C5852] hover:text-[#2B2B2B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {receipt ? (
          <div className="pt-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#2B2B2B]">
              <Check className="w-4 h-4 shrink-0 text-[#7A1F32]" />
              <span>Order request saved</span>
            </div>
            <p className="font-display font-extrabold text-2xl text-[#2B2B2B] uppercase tracking-[-0.02em]">
              Reference: {receipt.orderCode}
            </p>
            <p className="text-xs font-mono text-[#5C5852]">
              Request ref: {receipt.requestCode}
            </p>
            <dl className="border-t border-b border-[#D9D1C4] py-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[#5C5852]">Fabric &amp; colour</dt>
                <dd className="text-[#2B2B2B] text-right">
                  {fabric.name} — {receipt.variantName}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#5C5852]">Quantity</dt>
                <dd className="font-mono text-[#2B2B2B] tabular-nums">
                  {receipt.metres} m
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#5C5852]">Estimated cloth total</dt>
                <dd className="font-mono font-medium text-[#2B2B2B] tabular-nums">
                  {formatINR(receipt.estimatedTotal)}
                </dd>
              </div>
              {receiptLiningBd && (
                <>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#5C5852]">Curtain lining</dt>
                    <dd className="text-[#2B2B2B] text-right">
                      {receiptLiningBd.choiceLabel}
                      {receiptLiningBd.hasLining ? ` (${receiptLiningBd.stitchNote})` : ''}
                    </dd>
                  </div>
                  {receiptLiningBd.hasLining && (
                    <>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#5C5852]">Lining quantity</dt>
                        <dd className="font-mono text-[#2B2B2B]">
                          {receiptLiningBd.quantityText}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#5C5852]">Lining cost</dt>
                        <dd className="font-mono text-[#2B2B2B]">
                          {receiptLiningBd.costText}
                        </dd>
                      </div>
                      {receiptLiningBd.edgeLightNote && (
                        <p className="text-[11px] text-[#7A1F32]">
                          {receiptLiningBd.edgeLightNote}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-[#5C5852]">Delivery PIN</dt>
                <dd className="font-mono text-[#2B2B2B]">{receipt.pinCode}</dd>
              </div>
            </dl>
            <p className="text-xs text-[#2B2B2B] bg-[#FBF8F3] border border-[#B08D57]/55 px-3 py-2.5 leading-relaxed">
              {CURTAIN_ESTIMATE_DISCLAIMER}
            </p>
            <p className="text-xs text-[#2B2B2B] bg-[#DDE2D5] border border-[#C6CEBC] px-3 py-2.5">
              Your formal receipt PDF has been prepared automatically. We will confirm price, stock and delivery before you pay.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => downloadOrderReceiptPdf(buildReceiptPayload(receipt))}
                className="inline-flex items-center justify-center gap-2 border border-[#2B2B2B] bg-[#F7F2EA] hover:bg-[#2B2B2B] hover:text-[#F7F2EA] text-[#2B2B2B] px-4 py-3 text-xs font-medium cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Receipt (PDF)</span>
              </button>
              <a
                href={buildWhatsAppShareUrl(whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-4 py-3 text-xs font-medium uppercase tracking-[0.08em] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="border border-[#D9D1C4] text-[#2B2B2B] hover:border-[#2B2B2B] px-4 py-3 text-xs font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="pt-4 space-y-4">
            {/* Colour choice */}
            <div>
              <span className="block text-[11px] font-mono uppercase tracking-[0.1em] text-[#5C5852] mb-2">
                Colour: <strong className="text-[#2B2B2B] font-sans font-medium">{variant.name}</strong>
              </span>
              <div className="flex flex-wrap gap-2">
                {fabric.variants.map((v) => {
                  const active = v.id === variant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariantId(v.id)}
                      aria-label={`Choose colour ${v.name}`}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 border text-xs cursor-pointer ${
                        active
                          ? 'border-[#2B2B2B] bg-[#2B2B2B] text-[#F7F2EA]'
                          : 'border-[#D9D1C4] bg-[#F7F2EA] text-[#2B2B2B] hover:border-[#B08D57]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 border border-black/15 shrink-0"
                        style={{ backgroundColor: v.hex }}
                      />
                      <span>{v.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Metres + Help me measure */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="direct-order-metres"
                  className="text-[11px] text-[#5C5852]"
                >
                  Metres required *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onHelpMeMeasure(fabric.id);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A1F32] underline decoration-[#B08D57] underline-offset-4 cursor-pointer"
                >
                  <Ruler className="w-3 h-3" />
                  <span>Help me measure</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="direct-order-metres"
                  type="number"
                  min="1"
                  step="0.5"
                  inputMode="decimal"
                  required
                  value={metresInput}
                  onChange={(e) => setMetresInput(e.target.value)}
                  className="w-28 bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm font-mono tabular-nums text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
                <span className="text-xs font-mono text-[#5C5852] tabular-nums">
                  Cloth Est. {formatINR(estimatedTotal)}
                </span>
              </div>
              {liningEligible && activeLiningBreakdown && activeLiningBreakdown.hasLining && (
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2">
                  <div>
                    <span className="text-[#5C5852]">Lining qty: </span>
                    <strong className="font-mono text-[#2B2B2B]">
                      {activeLiningBreakdown.quantityText}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#5C5852]">Lining cost: </span>
                    <strong className="font-mono text-[#2B2B2B]">
                      {activeLiningBreakdown.costText}
                    </strong>
                  </div>
                </div>
              )}
              <p className="mt-2 text-[11.5px] text-[#2B2B2B] bg-[#F7F2EA] border border-[#B08D57]/55 px-3 py-2 leading-relaxed">
                {CURTAIN_ESTIMATE_DISCLAIMER}
              </p>
            </div>

            {liningEligible && (
              <CurtainLiningSelector
                fabric={fabric}
                category="curtains"
                liningConfig={liningConfig}
                value={liningChoice}
                onChange={setLiningChoice}
                compact
              />
            )}

            {/* Contact fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] text-[#5C5852] mb-1">Name *</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[#5C5852] mb-1">
                  Mobile (10 digits) *
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98200 12345"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm font-mono text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block sm:col-span-2">
                <span className="block text-[11px] text-[#5C5852] mb-1">
                  Address *
                </span>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat, building, street, locality"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
              </label>
              <label className="block">
                <span className="block text-[11px] text-[#5C5852] mb-1">
                  PIN code *
                </span>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) =>
                    setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="400001"
                  className="w-full bg-[#F7F2EA] border border-[#D9D1C4] px-3 py-2 text-sm font-mono text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
              </label>
            </div>

            <p className="text-xs text-[#2B2B2B] bg-[#DDE2D5] border border-[#C6CEBC] px-3 py-2.5">
              We will confirm price, stock and delivery before you pay. No online payment yet.
            </p>

            {error && (
              <p
                role="alert"
                className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#7A1F32] hover:bg-[#611827] disabled:opacity-50 text-[#F7F2EA] py-3.5 text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors"
            >
              {submitting ? 'Sending order...' : 'Confirm order request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
