/** Geometri dan tampilan label tamu. Semua ukuran dalam milimeter. */

import { safeHexColor } from './safety';

export interface LabelGeometry {
  presetId: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  labelWidthMm: number;
  labelHeightMm: number;
  columns: number;
  rows: number;
  marginLeftMm: number;
  marginTopMm: number;
  gapXMm: number;
  gapYMm: number;
}

export interface LabelPreset {
  presetId: string;
  label: string;
  geometry: LabelGeometry;
}

/**
 * Preset stiker label yang umum di Indonesia. Ukuran lembar, margin, dan
 * jarak adalah titik awal yang bisa diubah pengguna karena antar merek
 * bisa berbeda beberapa mm.
 */
export const LABEL_PRESETS: LabelPreset[] = [
  {
    presetId: '103',
    label: 'No. 103 — 64 × 32 mm, 12 per lembar',
    geometry: {
      presetId: '103',
      sheetWidthMm: 165,
      sheetHeightMm: 210,
      labelWidthMm: 64,
      labelHeightMm: 32,
      columns: 2,
      rows: 6,
      marginLeftMm: 16,
      marginTopMm: 6,
      gapXMm: 5,
      gapYMm: 1.2,
    },
  },
  {
    presetId: '121',
    label: 'No. 121 — 75 × 38 mm, 10 per lembar',
    geometry: {
      presetId: '121',
      sheetWidthMm: 165,
      sheetHeightMm: 210,
      labelWidthMm: 75,
      labelHeightMm: 38,
      columns: 2,
      rows: 5,
      marginLeftMm: 5,
      marginTopMm: 8,
      gapXMm: 5,
      gapYMm: 0.75,
    },
  },
  {
    presetId: '127',
    label: 'No. 127 — 70 × 35 mm, 10 per lembar',
    geometry: {
      presetId: '127',
      sheetWidthMm: 165,
      sheetHeightMm: 210,
      labelWidthMm: 70,
      labelHeightMm: 35,
      columns: 2,
      rows: 5,
      marginLeftMm: 10,
      marginTopMm: 12.5,
      gapXMm: 5,
      gapYMm: 2.5,
    },
  },
  {
    presetId: '104',
    label: 'No. 104 — 75 × 24 mm, 16 per lembar',
    geometry: {
      presetId: '104',
      sheetWidthMm: 165,
      sheetHeightMm: 210,
      labelWidthMm: 75,
      labelHeightMm: 24,
      columns: 2,
      rows: 8,
      marginLeftMm: 5,
      marginTopMm: 6,
      gapXMm: 5,
      gapYMm: 0.85,
    },
  },
];

export function presetGeometry(presetId: string): LabelGeometry {
  const preset = LABEL_PRESETS.find((item) => item.presetId === presetId);
  const fallback = LABEL_PRESETS[0];
  if (!preset && !fallback) throw new Error('Preset label tidak ditemukan.');
  return { ...(preset ?? fallback)!.geometry };
}

export type LabelFontId = 'sans' | 'serif' | 'mono';
export type LabelFrame = 'none' | 'simple' | 'double' | 'ornament';

export const LABEL_FONTS: { value: LabelFontId; label: string; cssFamily: string }[] = [
  { value: 'sans', label: 'Sans modern', cssFamily: "Arial, Helvetica, sans-serif" },
  { value: 'serif', label: 'Serif klasik', cssFamily: "'Times New Roman', Times, serif" },
  { value: 'mono', label: 'Monospace', cssFamily: "'Courier New', Courier, monospace" },
];

export type LabelBlockKind = 'opening' | 'greeting' | 'name' | 'address' | 'custom';
export type LabelBlockAlign = 'inherit' | 'left' | 'center' | 'right';
export type LabelVerticalAlign = 'top' | 'middle' | 'bottom';

export const LABEL_BLOCK_LABELS: Record<LabelBlockKind, string> = {
  opening: 'Teks pembuka',
  greeting: 'Sapaan',
  name: 'Nama tamu',
  address: 'Alamat / keterangan',
  custom: 'Teks tambahan',
};

export interface LabelLayoutBlock {
  id: string;
  kind: LabelBlockKind;
  /** Teks khusus untuk blok tambahan, atau teks pengganti opsional (alamat). */
  text: string;
  visible: boolean;
  /** Proporsi ukuran huruf terhadap ukuran huruf nama (baseFontSizePt). */
  sizeRatio: number;
  bold: boolean;
  align: LabelBlockAlign;
  maxLines: number;
}

export function defaultLabelBlocks(): LabelLayoutBlock[] {
  return [
    {
      id: 'opening',
      kind: 'opening',
      text: '',
      visible: true,
      sizeRatio: 0.72,
      bold: false,
      align: 'inherit',
      maxLines: 1,
    },
    {
      id: 'greeting',
      kind: 'greeting',
      text: '',
      visible: true,
      sizeRatio: 0.72,
      bold: false,
      align: 'inherit',
      maxLines: 1,
    },
    {
      id: 'name',
      kind: 'name',
      text: '',
      visible: true,
      sizeRatio: 1,
      bold: true,
      align: 'inherit',
      maxLines: 2,
    },
    {
      id: 'address',
      kind: 'address',
      text: '',
      visible: true,
      sizeRatio: 0.8,
      bold: false,
      align: 'inherit',
      maxLines: 2,
    },
  ];
}

export interface LabelAppearance {
  openingText: string;
  greetingText: string;
  fontId: LabelFontId;
  /** Ukuran huruf nama dalam pt; baris lain mengikuti proporsinya. */
  baseFontSizePt: number;
  align: 'center' | 'left' | 'right';
  frame: LabelFrame;
  textColor: string;
  /** Susunan blok teks di dalam satu label (opsional demi kompatibilitas data lama). */
  blocks?: LabelLayoutBlock[];
  /** Jarak tepi samping dalam label (mm). */
  paddingXMm?: number;
  /** Jarak tepi atas dan bawah dalam label (mm). */
  paddingYMm?: number;
  /** Rasio tinggi antarbaris. */
  lineHeight?: number;
  /** Posisi vertikal blok teks di dalam label. */
  verticalAlign?: LabelVerticalAlign;
}

export interface LabelProjectSettings {
  geometry: LabelGeometry;
  appearance: LabelAppearance;
  /** Posisi label pertama yang dipakai pada lembar pertama (0-based). */
  startPosition: number;
  printerProfileId: string | null;
}

export function defaultLabelSettings(): LabelProjectSettings {
  return {
    geometry: presetGeometry('103'),
    appearance: {
      openingText: 'Kepada Yth.',
      greetingText: 'Bapak/Ibu/Saudara/i',
      fontId: 'serif',
      baseFontSizePt: 11,
      align: 'center',
      frame: 'simple',
      textColor: '#292019',
      blocks: defaultLabelBlocks(),
      paddingXMm: 2.5,
      paddingYMm: 1.5,
      lineHeight: 1.25,
      verticalAlign: 'middle',
    },
    startPosition: 0,
    printerProfileId: null,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeBlockKind(value: unknown): LabelBlockKind | null {
  if (
    value === 'opening' ||
    value === 'greeting' ||
    value === 'name' ||
    value === 'address' ||
    value === 'custom'
  ) {
    return value;
  }
  return null;
}

function normalizeBlockAlign(value: unknown): LabelBlockAlign {
  if (value === 'left' || value === 'center' || value === 'right') return value;
  return 'inherit';
}

function normalizeVerticalAlign(value: unknown): LabelVerticalAlign {
  if (value === 'top' || value === 'bottom') return value;
  return 'middle';
}

function normalizeBlocks(rawBlocks: unknown): LabelLayoutBlock[] {
  if (!Array.isArray(rawBlocks) || rawBlocks.length === 0) return defaultLabelBlocks();
  const normalized: LabelLayoutBlock[] = [];
  const usedIds = new Set<string>();
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const entry = rawBlocks[i];
    if (!isRecord(entry)) continue;
    const kind = normalizeBlockKind(entry.kind);
    if (!kind) continue;
    const baseId =
      typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : `${kind}-${i}`;
    let id = baseId;
    let suffix = 1;
    while (usedIds.has(id)) {
      suffix += 1;
      id = `${baseId}-${suffix}`;
    }
    usedIds.add(id);
    const defaultRatio = kind === 'name' ? 1 : kind === 'address' ? 0.8 : 0.72;
    const defaultMaxLines = kind === 'name' || kind === 'address' || kind === 'custom' ? 2 : 1;
    normalized.push({
      id,
      kind,
      text: typeof entry.text === 'string' ? entry.text : '',
      visible: typeof entry.visible === 'boolean' ? entry.visible : true,
      sizeRatio: clamp(num(entry.sizeRatio, defaultRatio), 0.4, 2.5),
      bold: typeof entry.bold === 'boolean' ? entry.bold : kind === 'name',
      align: normalizeBlockAlign(entry.align),
      maxLines: Math.round(clamp(num(entry.maxLines, defaultMaxLines), 1, 4)),
    });
  }
  return normalized.length > 0 ? normalized : defaultLabelBlocks();
}

/** Baca pengaturan label dari data tersimpan; field yang rusak/lama jatuh ke bawaan. */
export function normalizeLabelSettings(raw: unknown): LabelProjectSettings {
  const fallback = defaultLabelSettings();
  if (!isRecord(raw)) return fallback;
  const g = isRecord(raw.geometry) ? raw.geometry : {};
  const a = isRecord(raw.appearance) ? raw.appearance : {};
  const fg = fallback.geometry;
  const fa = fallback.appearance;
  return {
    geometry: {
      presetId: typeof g.presetId === 'string' ? g.presetId : fg.presetId,
      sheetWidthMm: num(g.sheetWidthMm, fg.sheetWidthMm),
      sheetHeightMm: num(g.sheetHeightMm, fg.sheetHeightMm),
      labelWidthMm: num(g.labelWidthMm, fg.labelWidthMm),
      labelHeightMm: num(g.labelHeightMm, fg.labelHeightMm),
      columns: Math.max(1, Math.round(num(g.columns, fg.columns))),
      rows: Math.max(1, Math.round(num(g.rows, fg.rows))),
      marginLeftMm: num(g.marginLeftMm, fg.marginLeftMm),
      marginTopMm: num(g.marginTopMm, fg.marginTopMm),
      gapXMm: num(g.gapXMm, fg.gapXMm),
      gapYMm: num(g.gapYMm, fg.gapYMm),
    },
    appearance: {
      openingText: typeof a.openingText === 'string' ? a.openingText : fa.openingText,
      greetingText: typeof a.greetingText === 'string' ? a.greetingText : fa.greetingText,
      fontId: a.fontId === 'sans' || a.fontId === 'mono' ? a.fontId : 'serif',
      baseFontSizePt: num(a.baseFontSizePt, fa.baseFontSizePt),
      align: a.align === 'left' ? 'left' : a.align === 'right' ? 'right' : 'center',
      frame:
        a.frame === 'none' || a.frame === 'double' || a.frame === 'ornament'
          ? a.frame
          : 'simple',
      textColor: safeHexColor(
        typeof a.textColor === 'string' ? a.textColor : undefined,
        fa.textColor,
      ),
      blocks: normalizeBlocks(a.blocks),
      paddingXMm: clamp(num(a.paddingXMm, fa.paddingXMm ?? 2.5), 0, 20),
      paddingYMm: clamp(num(a.paddingYMm, fa.paddingYMm ?? 1.5), 0, 20),
      lineHeight: clamp(num(a.lineHeight, fa.lineHeight ?? 1.25), 0.9, 2.5),
      verticalAlign: normalizeVerticalAlign(a.verticalAlign),
    },
    startPosition: Math.max(0, Math.round(num(raw.startPosition, 0))),
    printerProfileId:
      typeof raw.printerProfileId === 'string' ? raw.printerProfileId : null,
  };
}

export function validateGeometry(geometry: LabelGeometry): string | null {
  if (!(geometry.sheetWidthMm > 0) || !(geometry.sheetHeightMm > 0)) {
    return 'Ukuran lembar harus lebih dari 0 mm.';
  }
  if (!(geometry.labelWidthMm > 0) || !(geometry.labelHeightMm > 0)) {
    return 'Ukuran label harus lebih dari 0 mm.';
  }
  if (geometry.columns < 1 || geometry.rows < 1) {
    return 'Jumlah kolom dan baris minimal 1.';
  }
  if (geometry.marginLeftMm < 0 || geometry.marginTopMm < 0) {
    return 'Margin tidak boleh negatif.';
  }
  if (geometry.gapXMm < 0 || geometry.gapYMm < 0) {
    return 'Jarak antarlabel tidak boleh negatif.';
  }
  const neededWidth =
    geometry.marginLeftMm +
    geometry.columns * geometry.labelWidthMm +
    (geometry.columns - 1) * geometry.gapXMm;
  if (neededWidth > geometry.sheetWidthMm) {
    return `Label tidak muat di lembar: butuh lebar ${neededWidth.toFixed(1)} mm, lembar hanya ${geometry.sheetWidthMm} mm.`;
  }
  const neededHeight =
    geometry.marginTopMm +
    geometry.rows * geometry.labelHeightMm +
    (geometry.rows - 1) * geometry.gapYMm;
  if (neededHeight > geometry.sheetHeightMm) {
    return `Label tidak muat di lembar: butuh tinggi ${neededHeight.toFixed(1)} mm, lembar hanya ${geometry.sheetHeightMm} mm.`;
  }
  return null;
}
