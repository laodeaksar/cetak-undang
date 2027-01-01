import { defaultLabelBlocks, type LabelAppearance, type LabelGeometry } from '@/domain/label';
import type { Guest } from '@/domain/project';
import { ptToMm } from './geometry';

/** Pengukur lebar teks nyata: hasil dalam mm untuk ukuran huruf pt. */
export type MeasureText = (text: string, fontSizePt: number, bold: boolean) => number;

export interface LabelTextLine {
  text: string;
  fontSizePt: number;
  bold: boolean;
  align: 'left' | 'center' | 'right';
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
  paddingYMm: number;
}

const DEFAULT_PADDING_X_MM = 2.5;
const DEFAULT_PADDING_Y_MM = 1.5;
const DEFAULT_LINE_HEIGHT = 1.25;
const MIN_SCALE = 0.45;
const SCALE_STEP = 0.05;

interface RawLine {
  text: string;
  sizeRatio: number;
  bold: boolean;
  align: 'left' | 'center' | 'right';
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
  const blocks =
    appearance.blocks && appearance.blocks.length > 0
      ? appearance.blocks
      : defaultLabelBlocks();
  const lines: RawLine[] = [];

  for (const block of blocks) {
    if (!block.visible) continue;
    let text = '';
    switch (block.kind) {
      case 'opening':
        text = appearance.openingText.trim();
        break;
      case 'greeting':
        text = guest.greeting.trim() || appearance.greetingText.trim();
        break;
      case 'name':
        text = guest.name.trim();
        break;
      case 'address':
        text = guest.address.trim() || block.text.trim() || 'di Tempat';
        break;
      case 'custom':
        text = block.text.trim();
        break;
    }
    if (!text) continue;
    const align = block.align === 'inherit' ? appearance.align : block.align;
    lines.push({
      text,
      sizeRatio: block.sizeRatio,
      bold: block.bold,
      align,
      maxLines: block.maxLines,
    });
  }

  return lines;
}

function resolvePaddingX(appearance: LabelAppearance): number {
  const raw = appearance.paddingXMm;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0
    ? raw
    : DEFAULT_PADDING_X_MM;
}

function resolvePaddingY(appearance: LabelAppearance): number {
  const raw = appearance.paddingYMm;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0
    ? raw
    : DEFAULT_PADDING_Y_MM;
}

function resolveLineHeight(appearance: LabelAppearance): number {
  const raw = appearance.lineHeight;
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0
    ? raw
    : DEFAULT_LINE_HEIGHT;
}

function tryLayout(
  rawLines: RawLine[],
  appearance: LabelAppearance,
  geometry: LabelGeometry,
  measure: MeasureText,
  scale: number,
  paddingXMm: number,
  paddingYMm: number,
  lineHeight: number,
): { lines: LabelTextLine[]; fits: boolean } {
  const maxWidthMm = Math.max(1, geometry.labelWidthMm - paddingXMm * 2);
  const maxHeightMm = Math.max(1, geometry.labelHeightMm - paddingYMm * 2);
  const lines: LabelTextLine[] = [];
  let y = paddingYMm;
  let fits = true;

  for (const raw of rawLines) {
    const fontSizePt = appearance.baseFontSizePt * raw.sizeRatio * scale;
    const wrapped = wrapText(raw.text, maxWidthMm, fontSizePt, raw.bold, measure);
    if (wrapped.length > raw.maxLines) fits = false;
    for (const text of wrapped.slice(0, raw.maxLines)) {
      if (measure(text, fontSizePt, raw.bold) > maxWidthMm) fits = false;
      const heightMm = ptToMm(fontSizePt) * lineHeight;
      lines.push({
        text,
        fontSizePt,
        bold: raw.bold,
        align: raw.align,
        yOffsetMm: y,
        heightMm,
      });
      y += heightMm;
    }
  }
  if (y - paddingYMm > maxHeightMm) fits = false;

  const blockHeight = y - paddingYMm;
  const verticalAlign = appearance.verticalAlign ?? 'middle';
  let topOffset = paddingYMm;
  if (verticalAlign === 'middle') {
    topOffset = Math.max(paddingYMm, (geometry.labelHeightMm - blockHeight) / 2);
  } else if (verticalAlign === 'bottom') {
    topOffset = Math.max(paddingYMm, geometry.labelHeightMm - paddingYMm - blockHeight);
  }
  for (const line of lines) line.yOffsetMm += topOffset - paddingYMm;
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
  const paddingXMm = resolvePaddingX(appearance);
  const paddingYMm = resolvePaddingY(appearance);
  const lineHeight = resolveLineHeight(appearance);
  for (let scale = 1; scale >= MIN_SCALE - 1e-9; scale -= SCALE_STEP) {
    const rounded = Math.round(scale * 100) / 100;
    const result = tryLayout(
      rawLines,
      appearance,
      geometry,
      measure,
      rounded,
      paddingXMm,
      paddingYMm,
      lineHeight,
    );
    if (result.fits) {
      return {
        lines: result.lines,
        fits: true,
        scale: rounded,
        paddingXMm,
        paddingYMm,
      };
    }
  }
  const smallest = tryLayout(
    rawLines,
    appearance,
    geometry,
    measure,
    MIN_SCALE,
    paddingXMm,
    paddingYMm,
    lineHeight,
  );
  return {
    lines: smallest.lines,
    fits: false,
    scale: MIN_SCALE,
    paddingXMm,
    paddingYMm,
  };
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
