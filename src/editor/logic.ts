import type { PageElement } from '@/domain/project';

/**
 * Logika murni editor desain. Semua geometri dalam milimeter;
 * piksel panggung hanya hasil konversi skala tampilan (zoom).
 */

export function mmToPx(mm: number, scalePxPerMm: number): number {
  return mm * scalePxPerMm;
}

export function pxToMm(px: number, scalePxPerMm: number): number {
  return px / scalePxPerMm;
}

/** Skala agar kertas pas di lebar wadah (dengan ruang garis bantu bleed). */
export function fitScale(
  paperWidthMm: number,
  containerWidthPx: number,
  paddingMm = 12,
): number {
  if (containerWidthPx <= 0) return 2;
  return Math.max(0.2, containerWidthPx / (paperWidthMm + paddingMm));
}

export interface SnapResult {
  xMm: number;
  yMm: number;
  /** Garis bantu vertikal yang aktif (posisi x mm), null bila tidak snap. */
  guideXMm: number | null;
  guideYMm: number | null;
}

/**
 * Snap posisi elemen ke garis tengah dan tepi halaman.
 * Yang dibandingkan: tepi kiri, tengah, dan tepi kanan elemen terhadap
 * tepi kiri (0), tengah, dan tepi kanan halaman; begitu pula vertikal.
 */
export function snapPosition(input: {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  paperWidthMm: number;
  paperHeightMm: number;
  thresholdMm?: number;
}): SnapResult {
  const threshold = input.thresholdMm ?? 1.5;
  const snapAxis = (
    pos: number,
    size: number,
    paper: number,
  ): { pos: number; guide: number | null } => {
    const targets = [0, paper / 2, paper];
    const anchors = [pos, pos + size / 2, pos + size];
    let best: { pos: number; guide: number; distance: number } | null = null;
    for (const target of targets) {
      for (const anchor of anchors) {
        const distance = Math.abs(anchor - target);
        if (distance <= threshold && (!best || distance < best.distance)) {
          best = { pos: pos + (target - anchor), guide: target, distance };
        }
      }
    }
    return best ? { pos: best.pos, guide: best.guide } : { pos, guide: null };
  };
  const x = snapAxis(input.xMm, input.widthMm, input.paperWidthMm);
  const y = snapAxis(input.yMm, input.heightMm, input.paperHeightMm);
  return { xMm: x.pos, yMm: y.pos, guideXMm: x.guide, guideYMm: y.guide };
}

export function alignCenter(
  element: PageElement,
  paperWidthMm: number,
  paperHeightMm: number,
): PageElement {
  return {
    ...element,
    xMm: (paperWidthMm - element.widthMm) / 2,
    yMm: (paperHeightMm - element.heightMm) / 2,
  };
}

export function canDrag(element: PageElement): boolean {
  return !element.locked;
}

/** Urutkan elemen per lapisan; lapisan sama diurutkan stabil oleh id. */
export function sortByLayer(elements: PageElement[]): PageElement[] {
  return [...elements].sort((a, b) => a.layer - b.layer || a.id.localeCompare(b.id));
}

/**
 * Pindahkan elemen satu langkah ke depan ('depan') atau ke belakang
 * ('belakang') dengan menukar lapisan dengan tetangganya, lalu
 * menormalkan lapisan menjadi 1..n agar tidak menumpuk.
 */
export function moveLayer(
  elements: PageElement[],
  elementId: string,
  direction: 'depan' | 'belakang',
): PageElement[] {
  const sorted = sortByLayer(elements);
  const index = sorted.findIndex((element) => element.id === elementId);
  if (index < 0) return elements;
  const swapWith = direction === 'depan' ? index + 1 : index - 1;
  if (swapWith < 0 || swapWith >= sorted.length) {
    return sorted.map((element, i) => ({ ...element, layer: i + 1 }));
  }
  const next = [...sorted];
  const [moved] = next.splice(index, 1);
  next.splice(swapWith, 0, moved!);
  return next.map((element, i) => ({ ...element, layer: i + 1 }));
}

export function duplicateElement(
  element: PageElement,
  newId: string,
  layer: number,
): PageElement {
  return {
    ...structuredClone(element),
    id: newId,
    xMm: element.xMm + 4,
    yMm: element.yMm + 4,
    layer,
    locked: false,
  };
}

export const MIN_ELEMENT_MM = 2;

export function clampElementSize(widthMm: number, heightMm: number) {
  return {
    widthMm: Math.max(MIN_ELEMENT_MM, widthMm),
    heightMm: Math.max(MIN_ELEMENT_MM, heightMm),
  };
}

/* ---------------- Riwayat undo/redo per halaman ---------------- */

export interface PageHistory {
  past: PageElement[][];
  future: PageElement[][];
}

export const emptyHistory = (): PageHistory => ({ past: [], future: [] });

const HISTORY_LIMIT = 60;

export function pushHistory(history: PageHistory, previous: PageElement[]): PageHistory {
  return {
    past: [...history.past.slice(-(HISTORY_LIMIT - 1)), structuredClone(previous)],
    future: [],
  };
}

export function undoHistory(
  history: PageHistory,
  current: PageElement[],
): { history: PageHistory; elements: PageElement[] } | null {
  const previous = history.past[history.past.length - 1];
  if (!previous) return null;
  return {
    history: {
      past: history.past.slice(0, -1),
      future: [structuredClone(current), ...history.future],
    },
    elements: structuredClone(previous),
  };
}

export function redoHistory(
  history: PageHistory,
  current: PageElement[],
): { history: PageHistory; elements: PageElement[] } | null {
  const next = history.future[0];
  if (!next) return null;
  return {
    history: {
      past: [...history.past, structuredClone(current)],
      future: history.future.slice(1),
    },
    elements: structuredClone(next),
  };
}

/* ---------------- Foto ---------------- */

/**
 * Ukuran simpan foto: sisi terpanjang cukup untuk cetak 300 DPI
 * selebar kertas proyek, dibatasi 3000 piksel, tidak pernah diperbesar.
 */
export function photoTargetSize(
  originalWidth: number,
  originalHeight: number,
  paperWidthMm: number,
  paperHeightMm: number,
): { width: number; height: number } {
  const maxLong = Math.min(
    3000,
    Math.round((Math.max(paperWidthMm, paperHeightMm) / 25.4) * 300),
  );
  const long = Math.max(originalWidth, originalHeight);
  if (long <= maxLong) return { width: originalWidth, height: originalHeight };
  const ratio = maxLong / long;
  return {
    width: Math.max(1, Math.round(originalWidth * ratio)),
    height: Math.max(1, Math.round(originalHeight * ratio)),
  };
}

/** Kotak potong foto dalam piksel asli dari zoom + geser persen. */
export function photoCropRect(
  naturalWidth: number,
  naturalHeight: number,
  cropZoom = 1,
  cropOffsetX = 0,
  cropOffsetY = 0,
): { x: number; y: number; width: number; height: number } {
  const zoom = Math.max(1, cropZoom);
  const width = naturalWidth / zoom;
  const height = naturalHeight / zoom;
  const clampOffset = (value: number) => Math.max(-50, Math.min(50, value));
  const x = (naturalWidth - width) * (0.5 + clampOffset(cropOffsetX) / 100);
  const y = (naturalHeight - height) * (0.5 + clampOffset(cropOffsetY) / 100);
  return {
    x: Math.max(0, Math.min(naturalWidth - width, x)),
    y: Math.max(0, Math.min(naturalHeight - height, y)),
    width,
    height,
  };
}
