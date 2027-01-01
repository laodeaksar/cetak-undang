import type { LabelAppearance, LabelGeometry } from '@/domain/label';
import type { Guest } from '@/domain/project';
import { ptToMm } from './geometry';

/** Pengukur lebar teks nyata: hasil dalam mm untuk ukuran huruf pt. */
export type MeasureText = (text: string, fontSizePt: number, bold: boolean) => number;

export interface LabelTextLine {
  text: string;
  fontSizePt: number;
  bold: boolean;
  /** Jarak tepi atas baris dari tepi atas label, mm. */
  yOffsetMm: number;
  heightMm: number;
}

export interface LabelTextLayout {
  lines: LabelTextLine[];
  /** false bila teks tetap tidak muat pada ukuran terkecil. */
  fits: boolean;
  scale: number;
  paddingXMm: number;
}

const PADDING_X_MM = 2.5;
const PADDING_Y_MM = 1.5;
const LINE_HEIGHT = 1.25;
const MIN_SCALE = 0.45;
const SCALE_STEP = 0.05;

interface RawLine {
  text: string;
  sizeRatio: number;
  bold: boolean;
  maxLines: number;
}

function wrapText(
  text: string,
  maxWidthMm: number,
  fontSizePt: number,
  bold: boolean,
  measure: MeasureText,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && measure(candidate, fontSizePt, bold) > maxWidthMm) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildLines(
  guest: Pick<Guest, 'name' | 'greeting' | 'address'>,
  appearance: LabelAppearance,
): RawLine[] {
  const lines: RawLine[] = [];
  if (appearance.openingText.trim()) {
    lines.push({ text: appearance.openingText.trim(), sizeRatio: 0.72, bold: false, maxLines: 1 });
  }
  const greeting = guest.greeting.trim() || appearance.greetingText.trim();
  if (greeting) {
    lines.push({ text: greeting, sizeRatio: 0.72, bold: false, maxLines: 1 });
  }
  lines.push({ text: guest.name.trim(), sizeRatio: 1, bold: true, maxLines: 2 });
  lines.push({
    text: guest.address.trim() || 'di Tempat',
    sizeRatio: 0.8,
    bold: false,
    maxLines: 2,
  });
  return lines;
}

function tryLayout(
  rawLines: RawLine[],
  appearance: LabelAppearance,
  geometry: LabelGeometry,
  measure: MeasureText,
  scale: number,
): { lines: LabelTextLine[]; fits: boolean } {
  const maxWidthMm = geometry.labelWidthMm - PADDING_X_MM * 2;
  const maxHeightMm = geometry.labelHeightMm - PADDING_Y_MM * 2;
  const lines: LabelTextLine[] = [];
  let y = PADDING_Y_MM;
  let fits = true;

  for (const raw of rawLines) {
    const fontSizePt = appearance.baseFontSizePt * raw.sizeRatio * scale;
    const wrapped = wrapText(raw.text, maxWidthMm, fontSizePt, raw.bold, measure);
    if (wrapped.length > raw.maxLines) fits = false;
    for (const text of wrapped.slice(0, raw.maxLines)) {
      if (measure(text, fontSizePt, raw.bold) > maxWidthMm) fits = false;
      const heightMm = ptToMm(fontSizePt) * LINE_HEIGHT;
      lines.push({ text, fontSizePt, bold: raw.bold, yOffsetMm: y, heightMm });
      y += heightMm;
    }
  }
  if (y - PADDING_Y_MM > maxHeightMm) fits = false;

  // Tengahkan blok teks secara vertikal di dalam label.
  const blockHeight = y - PADDING_Y_MM;
  const topOffset = Math.max(PADDING_Y_MM, (geometry.labelHeightMm - blockHeight) / 2);
  for (const line of lines) line.yOffsetMm += topOffset - PADDING_Y_MM;
  return { lines, fits };
}

/**
 * Susun teks satu label. Ukuran huruf mengecil bertahap berdasarkan
 * pengukuran teks nyata sampai muat; bila tetap tidak muat pada skala
 * terkecil, fits=false agar pratinjau menandainya merah.
 */
export function layoutLabelText(
  guest: Pick<Guest, 'name' | 'greeting' | 'address'>,
  appearance: LabelAppearance,
  geometry: LabelGeometry,
  measure: MeasureText,
): LabelTextLayout {
  const rawLines = buildLines(guest, appearance);
  for (let scale = 1; scale >= MIN_SCALE - 1e-9; scale -= SCALE_STEP) {
    const rounded = Math.round(scale * 100) / 100;
    const result = tryLayout(rawLines, appearance, geometry, measure, rounded);
    if (result.fits) {
      return { lines: result.lines, fits: true, scale: rounded, paddingXMm: PADDING_X_MM };
    }
  }
  const smallest = tryLayout(rawLines, appearance, geometry, measure, MIN_SCALE);
  return { lines: smallest.lines, fits: false, scale: MIN_SCALE, paddingXMm: PADDING_X_MM };
}

/** Pengukur teks memakai canvas browser dengan font yang sama seperti pratinjau. */
export function canvasMeasure(cssFamily: string): MeasureText {
  let context: CanvasRenderingContext2D | null = null;
  return (text, fontSizePt, bold) => {
    if (typeof document === 'undefined') return text.length * ptToMm(fontSizePt) * 0.5;
    if (!context) context = document.createElement('canvas').getContext('2d');
    if (!context) return text.length * ptToMm(fontSizePt) * 0.5;
    // Ukur pada 100pt lalu skala, agar presisi pengukuran lebih baik.
    context.font = `${bold ? 'bold ' : ''}100pt ${cssFamily}`;
    const widthAt100Pt = context.measureText(text).width;
    // Canvas memakai px CSS; 1pt = 96/72 px.
    const widthPt = (widthAt100Pt / (100 * (96 / 72))) * fontSizePt;
    return ptToMm(widthPt);
  };
}
