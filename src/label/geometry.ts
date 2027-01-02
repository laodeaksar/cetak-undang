import type { LabelGeometry } from '@/domain/label';

/**
 * Satu sumber perhitungan posisi label. Pratinjau layar, cetak browser,
 * dan PDF memakai fungsi-fungsi di modul ini persis sama. Semua mm.
 */

export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;

export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * PT_PER_INCH;
}

export function ptToMm(pt: number): number {
  return (pt / PT_PER_INCH) * MM_PER_INCH;
}

export interface LabelPosition {
  /** Indeks label dalam lembar, 0-based, urut baris. */
  index: number;
  column: number;
  row: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export interface Calibration {
  correctionXMm: number;
  correctionYMm: number;
}

export const NO_CALIBRATION: Calibration = { correctionXMm: 0, correctionYMm: 0 };

function safeCount(value: number): number {
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1;
}

export function labelsPerSheet(geometry: LabelGeometry): number {
  return safeCount(geometry.columns) * safeCount(geometry.rows);
}

/** Posisi satu label pada lembar, termasuk koreksi kalibrasi printer. */
export function labelPosition(
  geometry: LabelGeometry,
  index: number,
  calibration: Calibration = NO_CALIBRATION,
): LabelPosition {
  const columns = safeCount(geometry.columns);
  const column = index % columns;
  const row = Math.floor(index / columns);
  return {
    index,
    column,
    row,
    xMm:
      geometry.marginLeftMm +
      column * (geometry.labelWidthMm + geometry.gapXMm) +
      calibration.correctionXMm,
    yMm:
      geometry.marginTopMm +
      row * (geometry.labelHeightMm + geometry.gapYMm) +
      calibration.correctionYMm,
    widthMm: geometry.labelWidthMm,
    heightMm: geometry.labelHeightMm,
  };
}

export interface PlacedLabel<T> {
  item: T;
  /** Urutan item dalam daftar yang dicetak, 0-based. */
  order: number;
  position: LabelPosition;
}

export interface LabelSheet<T> {
  /** Nomor lembar, 0-based. */
  sheetIndex: number;
  labels: PlacedLabel<T>[];
}

/**
 * Susun item ke lembar-lembar label mengikuti urutan daftar.
 * startPosition menggeser label pertama pada lembar pertama
 * (untuk memakai sisa lembar yang sebagian sudah terpakai).
 */
export function paginateLabels<T>(
  items: T[],
  geometry: LabelGeometry,
  startPosition = 0,
  calibration: Calibration = NO_CALIBRATION,
): LabelSheet<T>[] {
  const perSheet = labelsPerSheet(geometry);
  const start = Math.min(Math.max(0, Math.floor(startPosition)), perSheet - 1);
  const sheets: LabelSheet<T>[] = [];
  items.forEach((item, order) => {
    const slot = start + order;
    const sheetIndex = Math.floor(slot / perSheet);
    const indexInSheet = slot % perSheet;
    while (sheets.length <= sheetIndex) {
      sheets.push({ sheetIndex: sheets.length, labels: [] });
    }
    sheets[sheetIndex]!.labels.push({
      item,
      order,
      position: labelPosition(geometry, indexInSheet, calibration),
    });
  });
  return sheets;
}

export function sheetCount(
  itemCount: number,
  geometry: LabelGeometry,
  startPosition = 0,
): number {
  if (itemCount === 0) return 0;
  const perSheet = labelsPerSheet(geometry);
  const start = Math.min(Math.max(0, Math.floor(startPosition)), perSheet - 1);
  return Math.ceil((start + itemCount) / perSheet);
}

/**
 * Hitung faktor skala (px/mm) pratinjau agar lebar objek tetap muat
 * di dalam lebar ruang wadah yang tersedia tanpa scroll horizontal.
 */
export function fitPreviewScale(
  itemWidthMm: number,
  availableWidthPx: number,
  maxScale: number,
  minScale = 0.2,
): number {
  const safeWidthMm = Number.isFinite(itemWidthMm) && itemWidthMm > 0 ? itemWidthMm : 1;
  const safeAvailPx =
    Number.isFinite(availableWidthPx) && availableWidthPx > 0 ? availableWidthPx : 180;
  const fitted = safeAvailPx / safeWidthMm;
  if (fitted < minScale) return Math.max(0.05, fitted);
  return Math.min(maxScale, fitted);
}
