import type { PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';

/**
 * Geometri ekspor undangan. Semua milimeter; konversi ke titik PDF dan
 * piksel PNG hanya di tepi. Fungsi di sini murni agar mudah diuji.
 */

export const BLEED_MM = 3;
export const CROP_MARK_MARGIN_MM = 5;
export const SAFE_AREA_MM = 5;
/** Di bawah ini foto dianggap resolusi rendah untuk ukuran cetaknya. */
export const MIN_PHOTO_DPI = 150;

export interface ExportPageSize {
  widthMm: number;
  heightMm: number;
  /** Jarak tepi halaman PDF ke tepi potong undangan, per sisi. */
  marginMm: number;
}

/**
 * Ukuran halaman PDF undangan. Tanpa bleed dan tanpa tanda potong,
 * ukurannya persis kertas proyek. Bleed menambah 3 mm tiap sisi;
 * tanda potong butuh ruang tambahan 5 mm tiap sisi di luar bleed.
 */
export function exportPageSizeMm(
  paperWidthMm: number,
  paperHeightMm: number,
  options: { bleed: boolean; cropMarks: boolean },
): ExportPageSize {
  const marginMm =
    (options.bleed ? BLEED_MM : 0) + (options.cropMarks ? CROP_MARK_MARGIN_MM : 0);
  return {
    widthMm: paperWidthMm + marginMm * 2,
    heightMm: paperHeightMm + marginMm * 2,
    marginMm,
  };
}

export interface Segment {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
}

/**
 * Delapan garis tanda potong di empat sudut tepi potong undangan.
 * Koordinat dalam halaman PDF (y dari atas), undangan mulai di
 * (marginMm, marginMm). Garis berhenti 2 mm sebelum sudut agar tidak
 * menyentuh desain.
 */
export function cropMarkSegments(
  paperWidthMm: number,
  paperHeightMm: number,
  marginMm: number,
): Segment[] {
  const offset = 2;
  const length = Math.max(2, marginMm - offset - 1);
  const left = marginMm;
  const top = marginMm;
  const right = marginMm + paperWidthMm;
  const bottom = marginMm + paperHeightMm;
  const segments: Segment[] = [];
  for (const x of [left, right]) {
    const dir = x === left ? -1 : 1;
    segments.push({
      x1Mm: x + dir * offset,
      y1Mm: top,
      x2Mm: x + dir * (offset + length),
      y2Mm: top,
    });
    segments.push({
      x1Mm: x + dir * offset,
      y1Mm: bottom,
      x2Mm: x + dir * (offset + length),
      y2Mm: bottom,
    });
  }
  for (const y of [top, bottom]) {
    const dir = y === top ? -1 : 1;
    segments.push({
      x1Mm: left,
      y1Mm: y + dir * offset,
      x2Mm: left,
      y2Mm: y + dir * (offset + length),
    });
    segments.push({
      x1Mm: right,
      y1Mm: y + dir * offset,
      x2Mm: right,
      y2Mm: y + dir * (offset + length),
    });
  }
  return segments;
}

/* ---------------- Susun hemat kertas (imposisi) ---------------- */

export interface SheetSize {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const SHEET_SIZES: SheetSize[] = [
  { id: 'a4', label: 'A4 (21 × 29,7 cm)', widthMm: 210, heightMm: 297 },
  { id: 'f4', label: 'F4 / Folio (21,5 × 33 cm)', widthMm: 215, heightMm: 330 },
  { id: 'a3', label: 'A3 (29,7 × 42 cm)', widthMm: 297, heightMm: 420 },
];

/** Jarak aman tepi lembar untuk printer dan jarak antar undangan untuk potong. */
export const SHEET_MARGIN_MM = 5;
export const IMPOSITION_GAP_MM = 4;

export interface ImpositionLayout {
  sheet: SheetSize;
  /** True bila undangan diputar 90 derajat agar muat lebih banyak. */
  rotated: boolean;
  columns: number;
  rows: number;
  /** Jumlah undangan terbanyak yang muat dalam satu lembar. */
  capacity: number;
  copyWidthMm: number;
  copyHeightMm: number;
  /** Posisi tiap salinan (sudut kiri atas) dalam lembar, urut baris. */
  positions: { xMm: number; yMm: number }[];
}

function fitCount(
  sheetWidthMm: number,
  sheetHeightMm: number,
  copyWidthMm: number,
  copyHeightMm: number,
): { columns: number; rows: number } {
  const usableW = sheetWidthMm - SHEET_MARGIN_MM * 2;
  const usableH = sheetHeightMm - SHEET_MARGIN_MM * 2;
  const columns = Math.floor((usableW + IMPOSITION_GAP_MM) / (copyWidthMm + IMPOSITION_GAP_MM));
  const rows = Math.floor((usableH + IMPOSITION_GAP_MM) / (copyHeightMm + IMPOSITION_GAP_MM));
  return { columns: Math.max(0, columns), rows: Math.max(0, rows) };
}

/**
 * Hitung susunan undangan dalam satu lembar besar. Orientasi tegak dan
 * diputar 90 derajat dicoba, yang muat terbanyak dipakai. `copies`
 * membatasi jumlah salinan per lembar (tidak melebihi kapasitas).
 */
export function impositionLayout(
  paperWidthMm: number,
  paperHeightMm: number,
  sheet: SheetSize,
  copies?: number,
): ImpositionLayout {
  const upright = fitCount(sheet.widthMm, sheet.heightMm, paperWidthMm, paperHeightMm);
  const turned = fitCount(sheet.widthMm, sheet.heightMm, paperHeightMm, paperWidthMm);
  const uprightCapacity = upright.columns * upright.rows;
  const turnedCapacity = turned.columns * turned.rows;
  const rotated = turnedCapacity > uprightCapacity;
  const grid = rotated ? turned : upright;
  const capacity = Math.max(rotated ? turnedCapacity : uprightCapacity, 0);
  const copyWidthMm = rotated ? paperHeightMm : paperWidthMm;
  const copyHeightMm = rotated ? paperWidthMm : paperHeightMm;

  const wanted = Math.min(Math.max(1, Math.floor(copies ?? capacity)), Math.max(capacity, 1));
  const columns = Math.max(1, Math.min(grid.columns || 1, wanted));
  const rows = Math.max(1, Math.ceil(wanted / columns));
  const gridWidthMm = columns * copyWidthMm + (columns - 1) * IMPOSITION_GAP_MM;
  const gridHeightMm = rows * copyHeightMm + (rows - 1) * IMPOSITION_GAP_MM;
  const startXMm = (sheet.widthMm - gridWidthMm) / 2;
  const startYMm = (sheet.heightMm - gridHeightMm) / 2;
  const positions: { xMm: number; yMm: number }[] = [];
  for (let index = 0; index < wanted; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    positions.push({
      xMm: startXMm + column * (copyWidthMm + IMPOSITION_GAP_MM),
      yMm: startYMm + row * (copyHeightMm + IMPOSITION_GAP_MM),
    });
  }
  return {
    sheet,
    rotated,
    columns: grid.columns,
    rows: grid.rows,
    capacity,
    copyWidthMm,
    copyHeightMm,
    positions,
  };
}

/** Garis potong mengelilingi tiap salinan pada lembar imposisi. */
export function impositionCutSegments(layout: ImpositionLayout): Segment[] {
  const segments: Segment[] = [];
  for (const pos of layout.positions) {
    const x1 = pos.xMm;
    const y1 = pos.yMm;
    const x2 = pos.xMm + layout.copyWidthMm;
    const y2 = pos.yMm + layout.copyHeightMm;
    segments.push(
      { x1Mm: x1, y1Mm: y1, x2Mm: x2, y2Mm: y1 },
      { x1Mm: x2, y1Mm: y1, x2Mm: x2, y2Mm: y2 },
      { x1Mm: x2, y1Mm: y2, x2Mm: x1, y2Mm: y2 },
      { x1Mm: x1, y1Mm: y2, x2Mm: x1, y2Mm: y1 },
    );
  }
  return segments;
}

/* ---------------- PNG ---------------- */

export function pngPixelSize(
  widthMm: number,
  heightMm: number,
  dpi = 300,
): { width: number; height: number } {
  return {
    width: Math.round((widthMm / 25.4) * dpi),
    height: Math.round((heightMm / 25.4) * dpi),
  };
}

/* ---------------- Bungkus teks ---------------- */

/**
 * Pecah teks menjadi baris yang muat dalam lebar elemen, memakai
 * pengukuran lebar nyata (font PDF atau kanvas). Baris kosong dari
 * Enter dipertahankan; kata yang lebih panjang dari lebar elemen
 * dipecah per huruf.
 */
export function wrapTextLines(
  text: string,
  maxWidthMm: number,
  measureMm: (value: string) => number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (paragraph.trim() === '') {
      lines.push('');
      continue;
    }
    let current = '';
    const pushWord = (word: string) => {
      if (measureMm(word) <= maxWidthMm) {
        current = word;
        return;
      }
      let chunk = '';
      for (const char of word) {
        if (chunk && measureMm(chunk + char) > maxWidthMm) {
          lines.push(chunk);
          chunk = char;
        } else {
          chunk += char;
        }
      }
      current = chunk;
    };
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (!current) {
        pushWord(word);
      } else if (measureMm(`${current} ${word}`) <= maxWidthMm) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = '';
        pushWord(word);
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

/* ---------------- Peringatan sebelum ekspor ---------------- */

export interface ExportWarning {
  pageName: string;
  message: string;
}

export interface AssetDimensions {
  width: number;
  height: number;
}

/** DPI efektif foto pada ukuran cetaknya di elemen. */
export function photoEffectiveDpi(
  dimensions: AssetDimensions,
  elementWidthMm: number,
  elementHeightMm: number,
): number {
  const dpiX = dimensions.width / (elementWidthMm / 25.4);
  const dpiY = dimensions.height / (elementHeightMm / 25.4);
  return Math.min(dpiX, dpiY);
}

/**
 * Peringatan yang perlu dilihat sebelum unduh/cetak: teks keluar area
 * aman 5 mm (berisiko terpotong) dan foto resolusi rendah.
 */
export function exportWarnings(
  pages: { name: string; elements: PageElement[] }[],
  paperWidthMm: number,
  paperHeightMm: number,
  assetDimensions: Map<string, AssetDimensions>,
): ExportWarning[] {
  const warnings: ExportWarning[] = [];
  for (const page of pages) {
    for (const element of page.elements) {
      const props = element.props as ElementProps;
      if (element.kind === 'teks' && (props.text ?? '').trim() !== '') {
        const outsideSafe =
          element.xMm < SAFE_AREA_MM ||
          element.yMm < SAFE_AREA_MM ||
          element.xMm + element.widthMm > paperWidthMm - SAFE_AREA_MM ||
          element.yMm + element.heightMm > paperHeightMm - SAFE_AREA_MM;
        if (outsideSafe) {
          const snippet = (props.text ?? '').trim().split('\n')[0]!.slice(0, 32);
          warnings.push({
            pageName: page.name,
            message: `Teks "${snippet}" berada di luar area aman ${SAFE_AREA_MM} mm dan berisiko terpotong saat dicetak.`,
          });
        }
      }
      if (element.kind === 'gambar' && props.assetId) {
        const dimensions = assetDimensions.get(props.assetId);
        if (!dimensions) {
          warnings.push({
            pageName: page.name,
            message: 'Ada foto yang berkasnya tidak ditemukan; foto itu tidak akan ikut tercetak.',
          });
        } else {
          const dpi = photoEffectiveDpi(dimensions, element.widthMm, element.heightMm);
          if (dpi < MIN_PHOTO_DPI) {
            warnings.push({
              pageName: page.name,
              message: `Foto resolusinya rendah untuk ukuran cetaknya (sekitar ${Math.round(dpi)} DPI, idealnya 300 DPI) dan mungkin terlihat buram.`,
            });
          }
        }
      }
    }
  }
  return warnings;
}
