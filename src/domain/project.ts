export type EventType = 'pernikahan' | 'khitanan' | 'aqiqah';

export const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: 'pernikahan', label: 'Pernikahan' },
  { value: 'khitanan', label: 'Khitanan' },
  { value: 'aqiqah', label: 'Aqiqah' },
];

export function eventTypeLabel(value: EventType): string {
  return EVENT_TYPES.find((item) => item.value === value)?.label ?? value;
}

export interface PaperSize {
  presetId: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const PAPER_PRESETS: PaperSize[] = [
  { presetId: '12x18', label: '12 × 18 cm', widthMm: 120, heightMm: 180 },
  { presetId: '13x19', label: '13 × 19 cm', widthMm: 130, heightMm: 190 },
  { presetId: 'a5', label: 'A5 (14,8 × 21 cm)', widthMm: 148, heightMm: 210 },
  { presetId: 'a4-lipat-dua', label: 'A4 lipat dua (21 × 29,7 cm)', widthMm: 210, heightMm: 297 },
];

export interface Project {
  id: string;
  name: string;
  eventType: EventType;
  paper: PaperSize;
  /** Isian formulir data acara; diisi pada tahap template/formulir. */
  eventData: Record<string, unknown>;
  theme: { primaryColor: string; fontFamily: string };
  /** Template terakhir yang dipakai; null/belum ada berarti belum memilih. */
  templateId?: string | null;
  publish: {
    slug: string | null;
    publishedAt: string | null;
    /** Id undangan terbit di server; hanya terisi sesudah menerbitkan. */
    invitationId?: string | null;
    /** True bila terbitan sedang ditarik (tidak bisa dibuka tamu). */
    withdrawn?: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

/** Tabel terkait yang disiapkan sejak Tahap 1; fiturnya dibangun tahap berikutnya. */
export interface ProjectPage {
  id: string;
  projectId: string;
  order: number;
  name: string;
  backgroundColor?: string;
}

export interface PageElement {
  id: string;
  pageId: string;
  kind: 'teks' | 'gambar' | 'bentuk' | 'ornamen' | 'qr';
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation: number;
  layer: number;
  locked: boolean;
  props: Record<string, unknown>;
}

export interface Guest {
  id: string;
  projectId: string;
  name: string;
  greeting: string;
  address: string;
  order: number;
  printed: boolean;
  linkCode: string;
}

export interface LabelSettings {
  id: string;
  projectId: string;
  settings: Record<string, unknown>;
}

export interface PrinterProfile {
  id: string;
  name: string;
  correctionXMm: number;
  correctionYMm: number;
  lastPresetId: string | null;
}

export interface ProjectAsset {
  id: string;
  projectId: string;
  kind: string;
  /** Data gambar hasil perkecil (data URL); diisi pada tahap editor. */
  dataUrl: string;
  originalFileName: string;
}

export interface MetaEntry {
  key: string;
  value: string;
}

export function isEventType(value: unknown): value is EventType {
  return value === 'pernikahan' || value === 'khitanan' || value === 'aqiqah';
}

export function validateProjectInput(name: string, paper: PaperSize): string | null {
  if (!name.trim()) return 'Nama proyek wajib diisi.';
  if (!(paper.widthMm > 0) || !(paper.heightMm > 0)) {
    return 'Lebar dan tinggi kertas harus lebih dari 0 mm.';
  }
  if (paper.widthMm > 1000 || paper.heightMm > 1000) {
    return 'Ukuran kertas terlalu besar (maksimal 1000 mm).';
  }
  return null;
}
