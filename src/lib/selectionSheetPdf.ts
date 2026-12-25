import { jsPDF } from 'jspdf';
import type { CartItem, LiningConfig } from '../types';
import { CURTAIN_ESTIMATE_DISCLAIMER } from './calculator';
import {
  LINING_STITCH_NOTE,
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  isLiningEligibleItem,
  summarizeOrderLiningStatus,
} from './lining';
import {
  MAX_SWATCHES,
  countSwatchItems,
  getCategoryLabel,
  getItemCategory,
  getItemIntent,
  groupSelectionByRoom,
} from './selectionRules';

export interface SelectionSheetPdfOptions {
  items: CartItem[];
  projectRooms?: string[];
  liningConfig?: LiningConfig;
  customerName?: string;
  phone?: string;
  referenceCode?: string;
  swatchDeliveryLabel?: string;
  visitScheduleLabel?: string;
  filename?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const n = parseInt(clean, 16);
    if (!Number.isNaN(n)) {
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  return [180, 175, 168];
}

export function formatPdfCurrency(value: number): string {
  return `INR ${Math.round(value).toLocaleString('en-IN')}`;
}

export function formatPdfRate(pricePerMetre: number): string {
  return pricePerMetre > 0 ? `${formatPdfCurrency(pricePerMetre)}/m` : '—';
}

export function downloadSelectionSheetPdf(
  options: SelectionSheetPdfOptions
): void {
  const {
    items,
    projectRooms = [],
    liningConfig,
    customerName,
    phone,
    referenceCode,
    swatchDeliveryLabel,
    visitScheduleLabel,
    filename = 'ALFY-HOMES-Selection-Sheet.pdf',
  } = options;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 186

  // Brand Palette
  const ivory: [number, number, number] = [247, 242, 234];
  const cardBg: [number, number, number] = [251, 248, 243];
  const zebraBg: [number, number, number] = [253, 251, 248];
  const sage: [number, number, number] = [221, 226, 213];
  const charcoal: [number, number, number] = [43, 43, 43];
  const wine: [number, number, number] = [122, 31, 50];
  const gold: [number, number, number] = [176, 141, 87];
  const muted: [number, number, number] = [92, 88, 82];
  const borderCol: [number, number, number] = [208, 199, 185];
  const white: [number, number, number] = [255, 255, 255];

  const groups = groupSelectionByRoom(items, projectRooms, false);
  const totalOrderItems = items.filter((i) => getItemIntent(i) === 'order');
  const totalSwatchCount = countSwatchItems(items);
  const totalMetres = totalOrderItems.reduce(
    (s, i) => s + Math.max(0, Number(i.metres) || 0),
    0
  );
  const totalSubtotal = totalOrderItems.reduce(
    (s, i) =>
      s +
      Math.max(0, Number(i.metres) || 0) *
        Math.max(0, Number(i.pricePerMetre) || 0),
    0
  );

  // Formal Table Column Layout (total width = 186 mm)
  const col = {
    sno: { x: marginX, w: 12 },
    room: { x: marginX + 12, w: 28 },
    usage: { x: marginX + 40, w: 27 },
    fabric: { x: marginX + 67, w: 59 },
    qty: { x: marginX + 126, w: 20 },
    rate: { x: marginX + 146, w: 20 },
    amount: { x: marginX + 166, w: 20 },
  };

  let y = 14;

  // Top formal letterhead
  doc.setFillColor(...ivory);
  doc.rect(0, 0, pageWidth, 35, 'F');
  doc.setFillColor(...wine);
  doc.rect(0, 0, pageWidth, 2.2, 'F');

  doc.setTextColor(...wine);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('ALFY HOMES', marginX, 11.5);

  doc.setTextColor(...muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('CURATED DRAPERY, SHEERS & UPHOLSTERY', marginX, 16);

  doc.setTextColor(...charcoal);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('CUSTOMER SELECTION SHEET', marginX, 26);

  // Document reference block on top right
  const issuedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  doc.setTextColor(...muted);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Issue Date: ${issuedDate}`, pageWidth - marginX, 12, {
    align: 'right',
  });
  if (referenceCode) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...charcoal);
    doc.text(`Reference: ${referenceCode}`, pageWidth - marginX, 17, {
      align: 'right',
    });
  }
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...muted);
  doc.text('Status: Specification & Estimate', pageWidth - marginX, 22, {
    align: 'right',
  });

  doc.setDrawColor(...gold);
  doc.setLineWidth(0.5);
  doc.line(marginX, 34.8, pageWidth - marginX, 34.8);

  y = 40;

  // Client & Project Summary Metadata Box
  const hasExtraMeta = Boolean(visitScheduleLabel || swatchDeliveryLabel);
  const metaBoxHeight = hasExtraMeta ? 24 : 18;
  doc.setFillColor(...cardBg);
  doc.setDrawColor(...borderCol);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, metaBoxHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('PREPARED FOR', marginX + 3, y + 5.2);
  doc.text('PROJECT SUMMARY', marginX + 94, y + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...charcoal);
  const clientLine = [
    customerName ? customerName : 'Prospective Client',
    phone ? `+91 ${phone.replace(/\D/g, '')}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(clientLine, marginX + 3, y + 10.5);

  const summaryLine = `${groups.length} Room(s)  |  ${totalOrderItems.length} Order (${totalMetres} m)  |  ${totalSwatchCount}/${MAX_SWATCHES} Swatches`;
  doc.text(summaryLine, marginX + 94, y + 10.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...wine);
  doc.text(
    `Estimated Cloth Subtotal: ${totalSubtotal > 0 ? formatPdfCurrency(totalSubtotal) : 'Swatch Selection Only'}`,
    marginX + 94,
    y + 15.5
  );

  if (hasExtraMeta) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...muted);
    const metaExtra = [
      visitScheduleLabel ? `Home Consultancy: ${visitScheduleLabel}` : '',
      swatchDeliveryLabel ? `Swatch Handover: ${swatchDeliveryLabel}` : '',
    ]
      .filter(Boolean)
      .join('   |   ');
    doc.text(metaExtra, marginX + 3, y + 20.5);
  }

  y += metaBoxHeight + 6;

  const drawTableHeader = () => {
    doc.setFillColor(...charcoal);
    doc.setDrawColor(...charcoal);
    doc.rect(marginX, y, contentWidth, 8.5, 'FD');

    doc.setTextColor(...white);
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
    doc.text('ESTIMATE', col.amount.x + col.amount.w - 2, y + 5.6, {
      align: 'right',
    });

    y += 8.5;
  };

  const ensureTableSpace = (needed: number) => {
    if (y + needed > pageHeight - 24) {
      doc.addPage();
      y = 16;
      drawTableHeader();
    }
  };

  if (groups.length === 0) {
    doc.setFillColor(...cardBg);
    doc.setDrawColor(...borderCol);
    doc.rect(marginX, y, contentWidth, 16, 'FD');
    doc.setTextColor(...muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      'No fabrics are currently saved in this selection sheet.',
      marginX + 4,
      y + 10
    );
    y += 20;
  } else {
    drawTableHeader();
    let serialNumber = 0;

    for (const grp of groups) {
      ensureTableSpace(18);

      // Room group band
      doc.setFillColor(...sage);
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.25);
      doc.rect(marginX, y, contentWidth, 7.2, 'FD');

      doc.setTextColor(...charcoal);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.text(grp.roomName.toUpperCase(), marginX + 2.5, y + 4.9);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      const roomSummary = [
        `${grp.items.length} item${grp.items.length === 1 ? '' : 's'}`,
        grp.orderMetres > 0 ? `${grp.orderMetres} m` : '',
        grp.orderSubtotal > 0
          ? `Room Subtotal: ${formatPdfCurrency(grp.orderSubtotal)}`
          : 'Swatch only',
      ]
        .filter(Boolean)
        .join('  |  ');
      doc.text(roomSummary, pageWidth - marginX - 2.5, y + 4.9, {
        align: 'right',
      });
      y += 7.2;

      for (const item of grp.items) {
        serialNumber += 1;
        const intent = getItemIntent(item);
        const usageLabel = getCategoryLabel(getItemCategory(item));
        const showLining =
          intent === 'order' &&
          (isLiningEligibleItem(item) ||
            (item.liningChoice && item.liningChoice !== 'none'));
        const liningBd = showLining
          ? buildLiningBreakdown(item, liningConfig)
          : null;

        const subDetails = [
          item.fabricSku ? `Code: ${item.fabricSku}` : '',
          `Colour: ${item.variantName}`,
          item.measurementNeeded ? 'Measurement needed' : '',
        ]
          .filter(Boolean)
          .join('  |  ');

        const liningSummaryText = liningBd
          ? liningBd.hasLining
            ? `Lining: ${liningBd.choiceLabel} (${LINING_STITCH_NOTE}) | Qty: ${liningBd.quantityText} | Lining cost: ${liningBd.costText}${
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
        const liningLines = liningSummaryText
          ? (doc.splitTextToSize(liningSummaryText, col.fabric.w - 11) as string[])
          : [];
        const noteLines = item.note
          ? (doc.splitTextToSize(
              `Note: ${item.note}`,
              col.fabric.w - 11
            ) as string[])
          : [];
        const roomLines = doc.splitTextToSize(
          grp.roomName,
          col.room.w - 3.5
        ) as string[];
        const usageLines = doc.splitTextToSize(
          usageLabel,
          col.usage.w - 3.5
        ) as string[];

        const fabricBlockLines =
          nameLines.length +
          detailLines.length +
          liningLines.length +
          noteLines.length;
        const maxLines = Math.max(
          fabricBlockLines,
          roomLines.length,
          usageLines.length,
          2
        );
        const rowHeight = Math.max(12, maxLines * 4 + 4.5);

        ensureTableSpace(rowHeight);

        const isAlt = serialNumber % 2 === 0;
        doc.setFillColor(...(isAlt ? zebraBg : white));
        doc.setDrawColor(...borderCol);
        doc.setLineWidth(0.2);
        doc.rect(marginX, y, contentWidth, rowHeight, 'FD');

        // Vertical column dividers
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
        doc.setTextColor(...charcoal);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.text(
          String(serialNumber),
          col.sno.x + col.sno.w / 2,
          y + 5.5,
          { align: 'center' }
        );

        // Room
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(...charcoal);
        doc.text(roomLines, col.room.x + 2, y + 5.2);

        // Usage
        doc.setTextColor(...charcoal);
        doc.text(usageLines, col.usage.x + 2, y + 5.2);

        // Colour chip + Fabric Name + Code/Shade/Notes
        const [r, g, b] = hexToRgb(item.variantHex || '#B4AFA8');
        doc.setFillColor(r, g, b);
        doc.setDrawColor(...borderCol);
        doc.rect(col.fabric.x + 2, y + 3.2, 5.2, 5.2, 'FD');

        const fabTextX = col.fabric.x + 9;
        let fabY = y + 5.2;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.3);
        doc.setTextColor(...charcoal);
        doc.text(nameLines, fabTextX, fabY);
        fabY += nameLines.length * 3.8;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(...muted);
        doc.text(detailLines, fabTextX, fabY);
        fabY += detailLines.length * 3.6;

        if (liningLines.length > 0) {
          doc.setTextColor(...charcoal);
          doc.text(liningLines, fabTextX, fabY);
          fabY += liningLines.length * 3.6;
        }

        if (noteLines.length > 0) {
          doc.setTextColor(...wine);
          doc.text(noteLines, fabTextX, fabY);
        }

        // Choice / Qty
        if (intent === 'swatch') {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.4);
          doc.setTextColor(...charcoal);
          doc.text('Swatch first', col.qty.x + col.qty.w - 2, y + 5.2, {
            align: 'right',
          });
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(...muted);
          doc.text('12 x 12 cm', col.qty.x + col.qty.w - 2, y + 9, {
            align: 'right',
          });
        } else {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(...charcoal);
          doc.text(`${item.metres} m`, col.qty.x + col.qty.w - 2, y + 5.2, {
            align: 'right',
          });
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.8);
          doc.setTextColor(...muted);
          doc.text('Order fabric', col.qty.x + col.qty.w - 2, y + 9, {
            align: 'right',
          });
        }

        // Per-Metre Rate
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(...charcoal);
        doc.text(
          formatPdfRate(item.pricePerMetre),
          col.rate.x + col.rate.w - 2,
          y + 5.2,
          { align: 'right' }
        );

        // Estimate
        if (intent === 'swatch') {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...muted);
          doc.text('Swatch', col.amount.x + col.amount.w - 2, y + 5.2, {
            align: 'right',
          });
        } else {
          const lineTotal =
            Math.max(0, Number(item.metres) || 0) *
            Math.max(0, Number(item.pricePerMetre) || 0);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(...charcoal);
          doc.text(
            formatPdfCurrency(lineTotal),
            col.amount.x + col.amount.w - 2,
            y + 5.2,
            { align: 'right' }
          );
        }

        y += rowHeight;
      }
    }

    // Grand Total Summary Row
    const liningStatus = summarizeOrderLiningStatus(totalOrderItems, liningConfig);
    ensureTableSpace(liningStatus.hasAnyLining ? 23 : 14);
    doc.setFillColor(...ivory);
    doc.setDrawColor(...charcoal);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentWidth, 9.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...charcoal);
    doc.text(
      `CLOTH TOTAL (${serialNumber} Item${serialNumber === 1 ? '' : 's'})`,
      marginX + 3,
      y + 6.2
    );
    doc.text(`${totalMetres} m`, col.qty.x + col.qty.w - 2, y + 6.2, {
      align: 'right',
    });
    doc.setTextColor(...wine);
    doc.text(
      totalSubtotal > 0 ? formatPdfCurrency(totalSubtotal) : 'Swatch Only',
      col.amount.x + col.amount.w - 2,
      y + 6.2,
      { align: 'right' }
    );
    y += 9.5;

    if (liningStatus.hasAnyLining) {
      doc.setFillColor(...cardBg);
      doc.setDrawColor(...borderCol);
      doc.setLineWidth(0.25);
      doc.rect(marginX, y, contentWidth, 9, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...charcoal);
      doc.text(
        'CURTAIN LINING (STITCHED TO CURTAIN)',
        marginX + 3,
        y + 5.8
      );
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...muted);
      doc.text(
        liningStatus.hasUnconfirmedLining
          ? LINING_TO_BE_CONFIRMED
          : 'Measured',
        col.qty.x + col.qty.w - 2,
        y + 5.8,
        { align: 'right' }
      );
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...charcoal);
      doc.text(
        liningStatus.hasUnconfirmedLining
          ? LINING_TO_BE_CONFIRMED
          : formatPdfCurrency(liningStatus.confirmedLiningSubtotal),
        col.amount.x + col.amount.w - 2,
        y + 5.8,
        { align: 'right' }
      );
      y += 9;
    }

    y += 4.5;
  }

  // Terms & Official Footer Notes
  const disclaimerLines = doc.splitTextToSize(
    `3. ${CURTAIN_ESTIMATE_DISCLAIMER}`,
    contentWidth
  ) as string[];
  const footerNotesHeight = 20 + disclaimerLines.length * 4;
  if (y + footerNotesHeight > pageHeight - 14) {
    doc.addPage();
    y = 18;
  }
  doc.setDrawColor(...gold);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...charcoal);
  doc.text('IMPORTANT TERMS & NOTES', marginX, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...muted);
  doc.text(
    '1. We will confirm exact fabric availability, final yardage, and delivery timelines before any payment is requested.',
    marginX,
    y + 10.2
  );
  doc.text(
    '2. Swatches: up to 5 per project. Orders marked "Measurement needed" are held until final site measurements are recorded.',
    marginX,
    y + 14.5
  );
  doc.text(disclaimerLines, marginX, y + 18.8);

  // Page numbers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...muted);
    doc.text(
      `ALFY HOMES  |  Customer Selection Sheet  |  Page ${p} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  doc.save(filename);
}
