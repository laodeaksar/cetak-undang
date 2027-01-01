import type { EventType } from './project';

export type TemplateStyle = 'islami' | 'floral' | 'minimalis' | 'adat' | 'modern';

export const TEMPLATE_STYLES: { value: TemplateStyle; label: string }[] = [
  { value: 'islami', label: 'Islami' },
  { value: 'floral', label: 'Floral' },
  { value: 'minimalis', label: 'Minimalis' },
  { value: 'adat', label: 'Adat' },
  { value: 'modern', label: 'Modern' },
];

export function templateStyleLabel(value: TemplateStyle): string {
  return TEMPLATE_STYLES.find((item) => item.value === value)?.label ?? value;
}

export type OrnamentKind = 'bunga' | 'daun' | 'bintang' | 'kubah' | 'cincin' | 'sudut';
export type ShapeKind = 'garis' | 'kotak' | 'lingkaran' | 'belah-ketupat';
export type TextFont =
  | 'serif'
  | 'sans'
  | 'script'
  | 'allura'
  | 'alex-brush'
  | 'dancing-script'
  | 'pinyon-script'
  | 'parisienne';

export interface ElementProps {
  /** Teks tampil; untuk isian otomatis diperbarui dari formulir. */
  text?: string;
  /** Kunci field formulir; ada berarti teks isian otomatis. */
  fieldKey?: string;
  /** True bila pengguna menimpa teks manual; isian otomatis berhenti memperbaruinya. */
  manualOverride?: boolean;
  fontFamily?: TextFont;
  fontSizeMm?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  letterSpacingMm?: number;
  lineHeight?: number;
  shape?: ShapeKind;
  ornament?: OrnamentKind;
  fill?: string;
  stroke?: string;
  strokeWidthMm?: number;
  /** Foto: id aset di tabel assets. */
  assetId?: string;
  /** Foto: bentuk bingkai. */
  frame?: 'kotak' | 'lingkaran' | 'lengkung';
  /** Foto: potong sederhana; zoom >= 1, geser -50..50 persen. */
  cropZoom?: number;
  cropOffsetX?: number;
  cropOffsetY?: number;
  /** QR: isi kode (tautan peta) dan gambar hasil buatnya. */
  qrValue?: string;
  qrDataUrl?: string;
}

export interface TemplateElementDef {
  kind: 'teks' | 'bentuk' | 'ornamen';
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  layer: number;
  props: ElementProps;
}

export interface TemplatePageDef {
  name: string;
  backgroundColor: string;
  elements: TemplateElementDef[];
}

export interface TemplateDef {
  id: string;
  name: string;
  eventType: EventType;
  style: TemplateStyle;
  colorName: string;
  colorHex: string;
  description: string;
  /** Ukuran kertas acuan desain; elemen diskalakan ke kertas proyek saat disalin. */
  baseWidthMm: number;
  baseHeightMm: number;
  pages: TemplatePageDef[];
}
