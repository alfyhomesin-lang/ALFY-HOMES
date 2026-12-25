import { jsPDF } from 'jspdf';
import type {
  CartItem,
  ConsultancyBooking,
  ConsultancyRoomSpec,
  ConsultancyServiceType,
  ConsultancySwatchSelection,
  CurtainLiningChoice,
  Fabric,
  LiningConfig,
} from '../types';
import { CURTAIN_ESTIMATE_DISCLAIMER } from './calculator';
import {
  LINING_STITCH_NOTE,
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  isLiningEligibleItem,
  summarizeOrderLiningStatus,
} from './lining';
import {
  getCategoryLabel,
  getItemCategory,
  getItemIntent,
} from './selectionRules';
import { formatPdfCurrency, formatPdfRate } from './selectionSheetPdf';

export interface ConsultancyReceiptBookingData {
  bookingCode: string;
  requestCode?: string;
  serviceType: ConsultancyServiceType;
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  pinCode: string;
  preferredDate: string;
  timeSlot: string;
  rooms: ConsultancyRoomSpec[];
  selectedFabrics: ConsultancySwatchSelection[];
  status?: ConsultancyBooking['status'];
  createdAt?: string;
}

export interface FormalReceiptLineItem {
  room: string;
  usage: string;
  fabricName: string;
  fabricSku?: string;
  variantName: string;
  variantHex?: string;
  intent: 'order' | 'swatch';
  metres: number;
  pricePerMetre: number;
  measurementNeeded?: boolean;
  note?: string;
  liningChoice?: CurtainLiningChoice;
  liningMetres?: number | null;
  liningPricePerMetre?: number;
  liningWidthCm?: number;
  liningStitchingCharge?: number;
}

export interface OrderReceiptPdfOptions {
  receiptTitle?: string;
  orderCode?: string;
  requestCode: string;
  swatchReference?: string;
  bookingCode?: string;
  issuedAt?: string;
  customerName: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  pinCode: string;
  items: FormalReceiptLineItem[];
  liningConfig?: LiningConfig;
  subtotal: number;
  swatchCount?: number;
  swatchDeliveryLabel?: string;
  visitScheduleLabel?: string;
  measureItemsLabel?: string;
  measurementNeeded?: boolean;
  notes?: string;
  filename?: string;
}

export interface ConsultancyReceiptPdfOptions {
  booking: ConsultancyReceiptBookingData;
  allFabrics?: Fabric[];
  visitChargeLabel: string;
  filename?: string;
}

const IVORY: [number, number, number] = [247, 242, 234];
const CARD_BG: [number, number, number] = [251, 248, 243];
const ZEBRA_BG: [number, number, number] = [253, 251, 248];
const SAGE: [number, number, number] = [221, 226, 213];
const CHARCOAL: [number, number, number] = [43, 43, 43];
const WINE: [number, number, number] = [122, 31, 50];
const GOLD: [number, number, number] = [176, 141, 87];
const MUTED: [number, number, number] = [92, 88, 82];
const BORDER: [number, number, number] = [208, 199, 185];
const WHITE: [number, number, number] = [255, 255, 255];

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex ?? '').replace('#', '').trim();
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (!Number.isNaN(n)) {
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  return [180, 175, 168];
}

function formatDateTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return safe.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function stampFooters(doc: jsPDF, label: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const count = doc.getNumberOfPages();
  for (let p = 1; p <= count; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(
      `ALFY HOMES  |  ${label}  |  Page ${p} of ${count}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }
}

export function cartItemsToReceiptLines(items: CartItem[]): FormalReceiptLineItem[] {
  return items.map((it) => {
    const isCurtain =
      getItemIntent(it) === 'order' &&
      (isLiningEligibleItem(it) ||
        (it.liningChoice && it.liningChoice !== 'none'));
    return {
      room: it.room?.trim() || 'Select Later',
      usage: getCategoryLabel(getItemCategory(it)),
      fabricName: it.fabricName,
      fabricSku: it.fabricSku,
      variantName: it.variantName,
      variantHex: it.variantHex,
      intent: getItemIntent(it),
      metres: Math.max(0, Number(it.metres) || 0),
      pricePerMetre: Math.max(0, Number(it.pricePerMetre) || 0),
      measurementNeeded: Boolean(it.measurementNeeded),
      note: it.note,
      liningChoice: isCurtain ? (it.liningChoice ?? 'none') : undefined,
      liningMetres: isCurtain ? it.liningMetres : undefined,
      liningPricePerMetre: isCurtain ? it.liningPricePerMetre : undefined,
      liningWidthCm: isCurtain ? it.liningWidthCm : undefined,
      liningStitchingCharge: isCurtain ? it.liningStitchingCharge : undefined,
    };
  });
}

export function downloadOrderReceiptPdf(options: OrderReceiptPdfOptions): void {
  const {
    receiptTitle,
    orderCode,
    requestCode,
    swatchReference,
    bookingCode,
    issuedAt,
    customerName,
    phone,
    email,
    deliveryAddress,
    pinCode,
    items,
    liningConfig,
    subtotal,
    swatchCount = 0,
    swatchDeliveryLabel,
    visitScheduleLabel,
    measureItemsLabel,
    measurementNeeded,
    notes,
    filename,
  } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;

  const primaryRef = orderCode || swatchReference || requestCode;
  const computedTitle =
    receiptTitle ||
    (orderCode
      ? 'OFFICIAL FABRIC ORDER RECEIPT'
      : 'OFFICIAL SWATCH & SELECTION RECEIPT');

  // Letterhead banner
  doc.setFillColor(...IVORY);
  doc.rect(0, 0, pageWidth, 37, 'F');
  doc.setFillColor(...WINE);
  doc.rect(0, 0, pageWidth, 2.4, 'F');

  doc.setTextColor(...WINE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('ALFY HOMES', marginX, 11.5);

  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('CURATED DRAPERY, SHEERS & UPHOLSTERY', marginX, 16);

  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(computedTitle, marginX, 26.5);

  // Reference block top right
  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(`Receipt Ref: ${primaryRef}`, pageWidth - marginX, 12, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  doc.text(`Request Ref: ${requestCode}`, pageWidth - marginX, 17, {
    align: 'right',
  });
  doc.text(`Issued: ${formatDateTime(issuedAt)}`, pageWidth - marginX, 21.8, {
    align: 'right',
  });
  doc.setTextColor(...WINE);
  doc.setFont('helvetica', 'bold');
  doc.text('Payment: Pending Confirmation', pageWidth - marginX, 26.6, {
    align: 'right',
  });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(marginX, 36.8, pageWidth - marginX, 36.8);

  let y = 42;

  // Customer & Delivery / Reference Grid Box
  const addressLines = doc.splitTextToSize(deliveryAddress, 84) as string[];
  const leftHeight = 14 + addressLines.length * 4;
  const rightMetaRows = [
    orderCode ? `Order Code: ${orderCode}` : '',
    swatchReference
      ? `Swatch Ref: ${swatchReference} (${swatchCount} item${swatchCount === 1 ? '' : 's'})`
      : '',
    swatchDeliveryLabel ? `Swatch Handover: ${swatchDeliveryLabel}` : '',
    bookingCode ? `Consultancy Ref: ${bookingCode}` : '',
    visitScheduleLabel ? `Visit Slot: ${visitScheduleLabel}` : '',
    measureItemsLabel ? `To Measure: ${measureItemsLabel}` : '',
  ].filter(Boolean);
  const rightHeight = 10 + Math.max(2, rightMetaRows.length) * 4.5;
  const infoBoxHeight = Math.max(leftHeight, rightHeight, 24);

  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, infoBoxHeight, 'FD');
  doc.line(marginX + 94, y, marginX + 94, y + infoBoxHeight);

  // Left: Customer & Delivery
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text('CUSTOMER & DELIVERY DETAILS', marginX + 3, y + 5.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...CHARCOAL);
  doc.text(customerName, marginX + 3, y + 10.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Mobile: +91 ${phone.replace(/\D/g, '')}${email ? `  |  ${email}` : ''}`,
    marginX + 3,
    y + 14.5
  );
  doc.setTextColor(...MUTED);
  doc.text(addressLines, marginX + 3, y + 19);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `PIN Code: ${pinCode}`,
    marginX + 3,
    y + 19 + addressLines.length * 4
  );

  // Right: Reference & Order Status
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text('ORDER & CONSULTANCY REFERENCES', marginX + 97, y + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...CHARCOAL);
  rightMetaRows.forEach((line, idx) => {
    doc.text(line, marginX + 97, y + 10.2 + idx * 4.5);
  });

  y += infoBoxHeight + 6;

  // Table Columns (186 mm)
  const col = {
    sno: { x: marginX, w: 12 },
    room: { x: marginX + 12, w: 28 },
    usage: { x: marginX + 40, w: 27 },
    fabric: { x: marginX + 67, w: 59 },
    qty: { x: marginX + 126, w: 20 },
    rate: { x: marginX + 146, w: 20 },
    amount: { x: marginX + 166, w: 20 },
  };

  const drawTableHeader = () => {
    doc.setFillColor(...CHARCOAL);
    doc.setDrawColor(...CHARCOAL);
    doc.rect(marginX, y, contentWidth, 8.5, 'FD');

    doc.setTextColor(...WHITE);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('S.NO.', col.sno.x + col.sno.w / 2, y + 5.6, { align: 'center' });
    doc.text('ROOM', col.room.x + 2, y + 5.6);
    doc.text('USAGE', col.usage.x + 2, y + 5.6);
    doc.text('FABRIC NAME & SHADE', col.fabric.x + 2, y + 5.6);
    doc.text('CHOICE / QTY', col.qty.x + col.qty.w - 2, y + 5.6, {
      align: 'right',
    });
    doc.text('RATE / M', col.rate.x + col.rate.w - 2, y + 5.6, {
      align: 'right',
    });
    doc.text('AMOUNT', col.amount.x + col.amount.w - 2, y + 5.6, {
      align: 'right',
    });

    y += 8.5;
  };

  const ensureTableSpace = (needed: number) => {
    if (y + needed > pageHeight - 28) {
      doc.addPage();
      y = 16;
      drawTableHeader();
    }
  };

  drawTableHeader();

  let totalMetres = 0;
  items.forEach((item, index) => {
    const sno = index + 1;
    if (item.intent === 'order') totalMetres += item.metres;

    const subDetails = [
      item.fabricSku ? `Code: ${item.fabricSku}` : '',
      `Colour: ${item.variantName}`,
      item.measurementNeeded ? 'Measurement needed' : '',
    ]
      .filter(Boolean)
      .join('  |  ');

    const liningBd =
      item.intent === 'order' && item.liningChoice !== undefined
        ? buildLiningBreakdown(item, liningConfig)
        : null;
    const liningText = liningBd
      ? liningBd.hasLining
        ? `Lining: ${liningBd.choiceLabel} (${LINING_STITCH_NOTE}) | Qty: ${liningBd.quantityText} | Cost: ${liningBd.costText}${
            liningBd.edgeLightNote ? ` | ${liningBd.edgeLightNote}` : ''
          }`
        : `Lining: ${liningBd.choiceLabel}`
      : '';

    const nameLines = doc.splitTextToSize(
      item.fabricName,
      col.fabric.w - 11
    ) as string[];
    const detailLines = doc.splitTextToSize(
      subDetails,
      col.fabric.w - 11
    ) as string[];
    const liningLines = liningText
      ? (doc.splitTextToSize(liningText, col.fabric.w - 11) as string[])
      : [];
    const roomLines = doc.splitTextToSize(
      item.room || 'Direct Order',
      col.room.w - 3.5
    ) as string[];
    const usageLines = doc.splitTextToSize(
      item.usage || 'Curtains',
      col.usage.w - 3.5
    ) as string[];
    const noteLines = item.note
      ? (doc.splitTextToSize(`Note: ${item.note}`, col.fabric.w - 11) as string[])
      : [];

    const maxLines = Math.max(
      nameLines.length + detailLines.length + liningLines.length + noteLines.length,
      roomLines.length,
      usageLines.length,
      2
    );
    const rowHeight = Math.max(12, maxLines * 4 + 4.5);

    ensureTableSpace(rowHeight);

    doc.setFillColor(...(sno % 2 === 0 ? ZEBRA_BG : WHITE));
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.rect(marginX, y, contentWidth, rowHeight, 'FD');

    for (const boundary of [
      col.room.x,
      col.usage.x,
      col.fabric.x,
      col.qty.x,
      col.rate.x,
      col.amount.x,
    ]) {
      doc.line(boundary, y, boundary, y + rowHeight);
    }

    // S.No.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...CHARCOAL);
    doc.text(String(sno), col.sno.x + col.sno.w / 2, y + 5.5, {
      align: 'center',
    });

    // Room & Usage
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.text(roomLines, col.room.x + 2, y + 5.2);
    doc.text(usageLines, col.usage.x + 2, y + 5.2);

    // Colour chip & Fabric name
    const [r, g, b] = hexToRgb(item.variantHex);
    doc.setFillColor(r, g, b);
    doc.setDrawColor(...BORDER);
    doc.rect(col.fabric.x + 2, y + 3.2, 5.2, 5.2, 'FD');

    const fabX = col.fabric.x + 9;
    let fabY = y + 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...CHARCOAL);
    doc.text(nameLines, fabX, fabY);
    fabY += nameLines.length * 3.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(detailLines, fabX, fabY);
    fabY += detailLines.length * 3.6;
    if (liningLines.length > 0) {
      doc.setTextColor(...CHARCOAL);
      doc.text(liningLines, fabX, fabY);
      fabY += liningLines.length * 3.6;
    }
    if (noteLines.length > 0) {
      doc.setTextColor(...WINE);
      doc.text(noteLines, fabX, fabY);
    }

    // Qty / Choice
    if (item.intent === 'swatch') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...CHARCOAL);
      doc.text('Swatch first', col.qty.x + col.qty.w - 2, y + 5.2, {
        align: 'right',
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...MUTED);
      doc.text('12 x 12 cm', col.qty.x + col.qty.w - 2, y + 9, {
        align: 'right',
      });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...CHARCOAL);
      doc.text(`${item.metres} m`, col.qty.x + col.qty.w - 2, y + 5.2, {
        align: 'right',
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...MUTED);
      doc.text('Order fabric', col.qty.x + col.qty.w - 2, y + 9, {
        align: 'right',
      });
    }

    // Rate / m
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...CHARCOAL);
    doc.text(
      formatPdfRate(item.pricePerMetre),
      col.rate.x + col.rate.w - 2,
      y + 5.2,
      { align: 'right' }
    );

    // Line amount
    if (item.intent === 'swatch') {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text('Swatch', col.amount.x + col.amount.w - 2, y + 5.2, {
        align: 'right',
      });
    } else {
      const lineTotal = item.metres * item.pricePerMetre;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...CHARCOAL);
      doc.text(
        formatPdfCurrency(lineTotal),
        col.amount.x + col.amount.w - 2,
        y + 5.2,
        { align: 'right' }
      );
    }

    y += rowHeight;
  });

  // Grand Total Band
  const liningSummary = summarizeOrderLiningStatus(
    items.filter((i) => i.intent === 'order'),
    liningConfig
  );
  if (y + (liningSummary.hasAnyLining ? 52 : 42) > pageHeight - 16) {
    doc.addPage();
    y = 18;
  }

  doc.setFillColor(...IVORY);
  doc.setDrawColor(...CHARCOAL);
  doc.setLineWidth(0.35);
  doc.rect(marginX, y, contentWidth, 10, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `ESTIMATED CLOTH TOTAL (${items.length} Item${items.length === 1 ? '' : 's'})`,
    marginX + 3,
    y + 6.4
  );
  doc.text(
    totalMetres > 0 ? `${totalMetres} m` : 'Swatches',
    col.qty.x + col.qty.w - 2,
    y + 6.4,
    { align: 'right' }
  );
  doc.setTextColor(...WINE);
  doc.text(
    subtotal > 0 ? formatPdfCurrency(subtotal) : 'Swatch Only',
    col.amount.x + col.amount.w - 2,
    y + 6.4,
    { align: 'right' }
  );
  y += 10;

  if (liningSummary.hasAnyLining) {
    doc.setFillColor(...CARD_BG);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, contentWidth, 9, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...CHARCOAL);
    doc.text(
      'CURTAIN LINING (STITCHED TO CURTAIN)',
      marginX + 3,
      y + 5.8
    );
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(
      liningSummary.hasUnconfirmedLining
        ? LINING_TO_BE_CONFIRMED
        : 'Measured',
      col.qty.x + col.qty.w - 2,
      y + 5.8,
      { align: 'right' }
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...CHARCOAL);
    doc.text(
      liningSummary.hasUnconfirmedLining
        ? LINING_TO_BE_CONFIRMED
        : formatPdfCurrency(liningSummary.confirmedLiningSubtotal),
      col.amount.x + col.amount.w - 2,
      y + 5.8,
      { align: 'right' }
    );
    y += 9;
  }

  y += 4;

  // Notes & Payment Confirmation Box
  doc.setFillColor(...SAGE);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  const statusNotes: string[] = [
    CURTAIN_ESTIMATE_DISCLAIMER,
    'Confirmation Notice: We will confirm price, stock, and delivery before you pay. No online payment has been collected.',
  ];
  if (measurementNeeded) {
    statusNotes.push(
      'Measurement Hold: Items marked "Measurement needed" will await site measurements before cutting or dispatch.'
    );
  }
  if (notes) {
    statusNotes.push(`Customer Note: ${notes.slice(0, 140)}`);
  }
  const wrappedNotes = statusNotes.flatMap(
    (line) => doc.splitTextToSize(line, contentWidth - 6) as string[]
  );
  const noteHeight = wrappedNotes.length * 4.2 + 6;
  doc.rect(marginX, y, contentWidth, noteHeight, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...CHARCOAL);
  doc.text(wrappedNotes, marginX + 3, y + 5.2);

  stampFooters(doc, `Receipt ${primaryRef}`);
  doc.save(filename || `ALFY-HOMES-Receipt-${primaryRef}.pdf`);
}

export function downloadConsultancyReceiptPdf(
  options: ConsultancyReceiptPdfOptions
): void {
  const { booking, allFabrics = [], visitChargeLabel, filename } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;

  const fabricById = new Map<string, Fabric>();
  for (const f of allFabrics) {
    fabricById.set(f.id, f);
  }

  // Letterhead banner
  doc.setFillColor(...IVORY);
  doc.rect(0, 0, pageWidth, 37, 'F');
  doc.setFillColor(...WINE);
  doc.rect(0, 0, pageWidth, 2.4, 'F');

  doc.setTextColor(...WINE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('ALFY HOMES', marginX, 11.5);

  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('AT-HOME FABRIC CONSULTATION & MEASUREMENT SERVICE', marginX, 16);

  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text('HOME CONSULTANCY BOOKING RECEIPT', marginX, 26.5);

  // Reference top right
  doc.setTextColor(...CHARCOAL);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.text(`Booking Ref: ${booking.bookingCode}`, pageWidth - marginX, 12, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...MUTED);
  if (booking.requestCode) {
    doc.text(`Request Ref: ${booking.requestCode}`, pageWidth - marginX, 17, {
      align: 'right',
    });
  }
  doc.text(
    `Issued: ${formatDateTime(booking.createdAt)}`,
    pageWidth - marginX,
    21.8,
    { align: 'right' }
  );
  doc.setTextColor(...WINE);
  doc.setFont('helvetica', 'bold');
  doc.text(`Status: ${booking.status ?? 'New'}`, pageWidth - marginX, 26.6, {
    align: 'right',
  });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.5);
  doc.line(marginX, 36.8, pageWidth - marginX, 36.8);

  let y = 42;

  // Customer + Appointment Grid
  const addrLines = doc.splitTextToSize(booking.address, 84) as string[];
  const measureLabel =
    booking.rooms.map((r) => r.roomName).join(', ') || booking.serviceType;
  const measureLines = doc.splitTextToSize(
    `Items to Measure: ${measureLabel}`,
    84
  ) as string[];
  const chargeLines = doc.splitTextToSize(
    `Visit Charge: ${visitChargeLabel}`,
    84
  ) as string[];

  const leftHeight = 16 + addrLines.length * 4;
  const rightHeight =
    18 + measureLines.length * 4 + chargeLines.length * 4;
  const boxHeight = Math.max(leftHeight, rightHeight, 30);

  doc.setFillColor(...CARD_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, boxHeight, 'FD');
  doc.line(marginX + 94, y, marginX + 94, y + boxHeight);

  // Left: Client Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text('CLIENT & VISIT ADDRESS', marginX + 3, y + 5.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...CHARCOAL);
  doc.text(booking.customerName, marginX + 3, y + 10.4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Mobile: +91 ${booking.phone.replace(/\D/g, '')}${booking.email ? `  |  ${booking.email}` : ''}`,
    marginX + 3,
    y + 14.8
  );
  doc.setTextColor(...MUTED);
  doc.text(addrLines, marginX + 3, y + 19.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `PIN Code: ${booking.pinCode}`,
    marginX + 3,
    y + 19.2 + addrLines.length * 4
  );

  // Right: Appointment Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text('APPOINTMENT SCHEDULE', marginX + 97, y + 5.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...WINE);
  doc.text(
    `${booking.preferredDate}  |  ${booking.timeSlot}`,
    marginX + 97,
    y + 10.4
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.9);
  doc.setTextColor(...CHARCOAL);
  doc.text(measureLines, marginX + 97, y + 15.2);
  doc.setTextColor(...MUTED);
  doc.text(
    chargeLines,
    marginX + 97,
    y + 15.6 + measureLines.length * 4
  );

  y += boxHeight + 7;

  // Selected Fabrics Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `SELECTED FABRICS TO CARRY (${booking.selectedFabrics.length})`,
    marginX,
    y
  );
  y += 3;

  const col = {
    sno: { x: marginX, w: 12 },
    room: { x: marginX + 12, w: 30 },
    usage: { x: marginX + 42, w: 28 },
    fabric: { x: marginX + 70, w: 68 },
    code: { x: marginX + 138, w: 24 },
    rate: { x: marginX + 162, w: 24 },
  };

  const drawHeader = () => {
    doc.setFillColor(...CHARCOAL);
    doc.setDrawColor(...CHARCOAL);
    doc.rect(marginX, y, contentWidth, 8.5, 'FD');

    doc.setTextColor(...WHITE);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('S.NO.', col.sno.x + col.sno.w / 2, y + 5.6, { align: 'center' });
    doc.text('ROOM / AREA', col.room.x + 2, y + 5.6);
    doc.text('USAGE', col.usage.x + 2, y + 5.6);
    doc.text('FABRIC NAME & COLOUR', col.fabric.x + 2, y + 5.6);
    doc.text('SKU', col.code.x + 2, y + 5.6);
    doc.text('RATE / M', col.rate.x + col.rate.w - 2, y + 5.6, {
      align: 'right',
    });

    y += 8.5;
  };

  if (booking.selectedFabrics.length === 0) {
    doc.setFillColor(...CARD_BG);
    doc.setDrawColor(...BORDER);
    doc.rect(marginX, y, contentWidth, 14, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...MUTED);
    doc.text(
      'No specific fabrics were pre-selected. Our specialist will carry curated sample books matched to your items to measure.',
      marginX + 3,
      y + 8.5
    );
    y += 19;
  } else {
    drawHeader();
    booking.selectedFabrics.forEach((sw, idx) => {
      const sno = idx + 1;
      const fab = fabricById.get(sw.fabricId);
      const usageText = fab
        ? fab.opacity === 'sheer' || fab.material === 'sheer'
          ? 'Sheers'
          : fab.use === 'upholstery'
            ? 'Upholstery'
            : fab.use === 'both'
              ? 'Curtains / Upholstery'
              : 'Curtains'
        : booking.rooms[0]?.roomName || 'General';

      const roomText = sw.room || 'Home Visit';
      const nameLines = doc.splitTextToSize(
        `${sw.fabricName} (${sw.variantName})`,
        col.fabric.w - 11
      ) as string[];
      const roomLines = doc.splitTextToSize(
        roomText,
        col.room.w - 3.5
      ) as string[];
      const usageLines = doc.splitTextToSize(
        usageText,
        col.usage.w - 3.5
      ) as string[];

      const rowHeight = Math.max(
        11,
        Math.max(nameLines.length, roomLines.length, usageLines.length) * 4 + 4.5
      );

      if (y + rowHeight > pageHeight - 26) {
        doc.addPage();
        y = 16;
        drawHeader();
      }

      doc.setFillColor(...(sno % 2 === 0 ? ZEBRA_BG : WHITE));
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.2);
      doc.rect(marginX, y, contentWidth, rowHeight, 'FD');

      for (const boundary of [
        col.room.x,
        col.usage.x,
        col.fabric.x,
        col.code.x,
        col.rate.x,
      ]) {
        doc.line(boundary, y, boundary, y + rowHeight);
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...CHARCOAL);
      doc.text(String(sno), col.sno.x + col.sno.w / 2, y + 5.5, {
        align: 'center',
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(roomLines, col.room.x + 2, y + 5.2);
      doc.text(usageLines, col.usage.x + 2, y + 5.2);

      const [r, g, b] = hexToRgb(sw.variantHex);
      doc.setFillColor(r, g, b);
      doc.setDrawColor(...BORDER);
      doc.rect(col.fabric.x + 2, y + 3.2, 5, 5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...CHARCOAL);
      doc.text(nameLines, col.fabric.x + 9, y + 5.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...MUTED);
      doc.text(fab?.sku || '—', col.code.x + 2, y + 5.2);

      doc.setTextColor(...CHARCOAL);
      doc.text(
        fab ? formatPdfRate(fab.pricePerMetre) : '—',
        col.rate.x + col.rate.w - 2,
        y + 5.2,
        { align: 'right' }
      );

      y += rowHeight;
    });
    y += 6;
  }

  // Confirmation Notice
  if (y + 22 > pageHeight - 16) {
    doc.addPage();
    y = 18;
  }
  doc.setFillColor(...SAGE);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.rect(marginX, y, contentWidth, 16, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.9);
  doc.setTextColor(...CHARCOAL);
  doc.text(
    `Our specialist will call you on +91 ${booking.phone.replace(/\D/g, '')} before arriving on ${booking.preferredDate} (${booking.timeSlot}).`,
    marginX + 3,
    y + 6.2
  );
  doc.setTextColor(...MUTED);
  doc.text(
    'No online payment has been collected. Final fabric pricing, yardage & stitching estimates are shared after measurement.',
    marginX + 3,
    y + 11.4
  );

  stampFooters(doc, `Consultancy Booking ${booking.bookingCode}`);
  doc.save(filename || `ALFY-HOMES-Consultancy-${booking.bookingCode}.pdf`);
}
