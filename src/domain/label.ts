/** Geometri dan tampilan label tamu. Semua ukuran dalam milimeter. */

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

export interface LabelAppearance {
  openingText: string;
  greetingText: string;
  fontId: LabelFontId;
  /** Ukuran huruf nama dalam pt; baris lain mengikuti proporsinya. */
  baseFontSizePt: number;
  align: 'center' | 'left';
  frame: LabelFrame;
  textColor: string;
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

/** Baca pengaturan label dari data tersimpan; field yang rusak jatuh ke bawaan. */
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
      align: a.align === 'left' ? 'left' : 'center',
      frame:
        a.frame === 'none' || a.frame === 'double' || a.frame === 'ornament'
          ? a.frame
          : 'simple',
      textColor: typeof a.textColor === 'string' ? a.textColor : fa.textColor,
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
