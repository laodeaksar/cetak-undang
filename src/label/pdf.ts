import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { LabelFontId, LabelProjectSettings } from '@/domain/label';
import type { Guest } from '@/domain/project';
import {
  labelPosition,
  labelsPerSheet,
  mmToPt,
  paginateLabels,
  ptToMm,
  type Calibration,
  NO_CALIBRATION,
} from './geometry';
import { sanitizeTextForFont } from '@/export/textSanitize';
import { layoutLabelText, type MeasureText } from './layout';

const FONT_PAIRS: Record<LabelFontId, { regular: StandardFonts; bold: StandardFonts }> = {
  sans: { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold },
  serif: { regular: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold },
  mono: { regular: StandardFonts.Courier, bold: StandardFonts.CourierBold },
};

function hexToRgb(hex: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return rgb(0.16, 0.13, 0.1);
  const value = parseInt(match[1] ?? '0', 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

interface EmbeddedFonts {
  regular: PDFFont;
  bold: PDFFont;
  measure: MeasureText;
}

async function embedFonts(
  document: PDFDocument,
  fontId: LabelFontId,
): Promise<EmbeddedFonts> {
  const pair = FONT_PAIRS[fontId];
  const regular = await document.embedFont(pair.regular);
  const bold = await document.embedFont(pair.bold);
  const measure: MeasureText = (text, fontSizePt, isBold) => {
    const font = isBold ? bold : regular;
    const safe = sanitizeTextForFont(text, font);
    return ptToMm(font.widthOfTextAtSize(safe, fontSizePt));
  };
  return { regular, bold, measure };
}

function drawFrame(
  page: PDFPage,
  settings: LabelProjectSettings,
  xMm: number,
  yMm: number,
  color: ReturnType<typeof rgb>,
) {
  const { geometry, appearance } = settings;
  if (appearance.frame === 'none') return;
  const sheetHeightPt = mmToPt(geometry.sheetHeightMm);
  const drawRect = (insetMm: number, thicknessPt: number) => {
    page.drawRectangle({
      x: mmToPt(xMm + insetMm),
      y: sheetHeightPt - mmToPt(yMm + geometry.labelHeightMm - insetMm),
      width: mmToPt(geometry.labelWidthMm - insetMm * 2),
      height: mmToPt(geometry.labelHeightMm - insetMm * 2),
      borderColor: color,
      borderWidth: thicknessPt,
    });
  };
  drawRect(1, 0.6);
  if (appearance.frame === 'double') drawRect(1.8, 0.4);
  if (appearance.frame === 'ornament') {
    // Titik kecil di empat sudut dalam bingkai.
    const corners: [number, number][] = [
      [xMm + 2.6, yMm + 2.6],
      [xMm + geometry.labelWidthMm - 2.6, yMm + 2.6],
      [xMm + 2.6, yMm + geometry.labelHeightMm - 2.6],
      [xMm + geometry.labelWidthMm - 2.6, yMm + geometry.labelHeightMm - 2.6],
    ];
    for (const [cx, cy] of corners) {
      page.drawCircle({
        x: mmToPt(cx),
        y: sheetHeightPt - mmToPt(cy),
        size: mmToPt(0.55),
        color,
      });
    }
  }
}

export interface LabelPdfOptions {
  /** Indeks lembar yang dibuat; kosong berarti semua lembar. */
  sheetIndexes?: number[];
  calibration?: Calibration;
}

/**
 * Buat PDF label berukuran halaman persis lembar stiker.
 * Posisi memakai perhitungan yang sama dengan pratinjau dan cetak browser.
 */
export async function generateLabelPdf(
  guests: Guest[],
  settings: LabelProjectSettings,
  options: LabelPdfOptions = {},
): Promise<Uint8Array> {
  const { geometry, appearance } = settings;
  const calibration = options.calibration ?? NO_CALIBRATION;
  const document = await PDFDocument.create();
  const fonts = await embedFonts(document, appearance.fontId);
  const color = hexToRgb(appearance.textColor);
  const sheets = paginateLabels(guests, geometry, settings.startPosition, calibration);
  const selected =
    options.sheetIndexes && options.sheetIndexes.length > 0
      ? sheets.filter((sheet) => options.sheetIndexes?.includes(sheet.sheetIndex))
      : sheets;

  for (const sheet of selected) {
    const page = document.addPage([
      mmToPt(geometry.sheetWidthMm),
      mmToPt(geometry.sheetHeightMm),
    ]);
    for (const placed of sheet.labels) {
      const { position } = placed;
      drawFrame(page, settings, position.xMm, position.yMm, color);
      const layout = layoutLabelText(placed.item, appearance, geometry, fonts.measure);
      for (const line of layout.lines) {
        const font = line.bold ? fonts.bold : fonts.regular;
        const safeText = sanitizeTextForFont(line.text, font);
        if (!safeText) continue;
        const textWidthMm = fonts.measure(safeText, line.fontSizePt, line.bold);
        const lineAlign = line.align ?? appearance.align;
        const xMm =
          lineAlign === 'center'
            ? position.xMm + (geometry.labelWidthMm - textWidthMm) / 2
            : lineAlign === 'right'
              ? position.xMm + geometry.labelWidthMm - layout.paddingXMm - textWidthMm
              : position.xMm + layout.paddingXMm;
        const baselineYMm =
          position.yMm + line.yOffsetMm + ptToMm(line.fontSizePt) * 0.95;
        page.drawText(safeText, {
          x: mmToPt(xMm),
          y: mmToPt(geometry.sheetHeightMm - baselineYMm),
          size: line.fontSizePt,
          font,
          color,
        });
      }
    }
  }
  if (document.getPageCount() === 0) {
    document.addPage([mmToPt(geometry.sheetWidthMm), mmToPt(geometry.sheetHeightMm)]);
  }
  return document.save();
}

/**
 * Lembar uji kalibrasi: kotak persis posisi tiap label plus tanda tengah,
 * dicetak di kertas biasa lalu ditumpuk/dibandingkan dengan lembar stiker.
 */
export async function generateCalibrationPdf(
  settings: LabelProjectSettings,
  calibration: Calibration = NO_CALIBRATION,
): Promise<Uint8Array> {
  const { geometry } = settings;
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const page = document.addPage([
    mmToPt(geometry.sheetWidthMm),
    mmToPt(geometry.sheetHeightMm),
  ]);
  const sheetHeightPt = mmToPt(geometry.sheetHeightMm);
  const gray = rgb(0.35, 0.35, 0.35);
  for (let index = 0; index < labelsPerSheet(geometry); index += 1) {
    const position = labelPosition(geometry, index, calibration);
    page.drawRectangle({
      x: mmToPt(position.xMm),
      y: sheetHeightPt - mmToPt(position.yMm + position.heightMm),
      width: mmToPt(position.widthMm),
      height: mmToPt(position.heightMm),
      borderColor: gray,
      borderWidth: 0.6,
    });
    const centerX = mmToPt(position.xMm + position.widthMm / 2);
    const centerY = sheetHeightPt - mmToPt(position.yMm + position.heightMm / 2);
    page.drawLine({
      start: { x: centerX - mmToPt(3), y: centerY },
      end: { x: centerX + mmToPt(3), y: centerY },
      thickness: 0.5,
      color: gray,
    });
    page.drawLine({
      start: { x: centerX, y: centerY - mmToPt(3) },
      end: { x: centerX, y: centerY + mmToPt(3) },
      thickness: 0.5,
      color: gray,
    });
    const label = `${index + 1}`;
    page.drawText(label, {
      x: centerX - font.widthOfTextAtSize(label, 8) / 2,
      y: centerY + mmToPt(4),
      size: 8,
      font,
      color: gray,
    });
  }
  return document.save();
}
