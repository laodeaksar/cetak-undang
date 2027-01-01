import {
  PDFDocument,
  appendBezierCurve,
  clip,
  closePath,
  degrees,
  endPath,
  fill,
  fillAndStroke,
  lineTo,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setFillingRgbColor,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
  type PDFImage,
  type PDFFont,
  type PDFOperator,
  type PDFPage,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { photoCropRect } from '@/editor/logic';
import { mmToPt, ptToMm } from '@/label/geometry';
import { fontVariantKey } from './fonts';
import {
  cropMarkSegments,
  exportPageSizeMm,
  impositionCutSegments,
  impositionLayout,
  wrapTextLines,
  type Segment,
  type SheetSize,
} from './geometry';
import { ornamentPrimitives } from './ornaments';
import { sanitizeTextForFont } from './textSanitize';

/**
 * PDF undangan digambar vektor dari data elemen yang sama dengan editor:
 * teks dengan font tersemat, bentuk, ornamen, foto, dan QR. Posisi mm
 * elemen di PDF sama dengan di editor (putaran searah jarum jam dari
 * sudut kiri atas elemen, seperti Konva).
 */

export interface ExportPageData {
  name: string;
  backgroundColor: string;
  elements: PageElement[];
}

export interface InvitationPdfOptions {
  paperWidthMm: number;
  paperHeightMm: number;
  bleed: boolean;
  cropMarks: boolean;
  /** Indeks halaman yang dibuat; kosong berarti semua halaman. */
  pageIndexes?: number[];
  /** Berkas font per kunci varian (lihat fonts.ts). */
  fontBytes: Map<string, Uint8Array>;
  /** Foto: id aset -> data URL. */
  assetsById: Map<string, string>;
}

export interface ImpositionPdfOptions {
  paperWidthMm: number;
  paperHeightMm: number;
  sheet: SheetSize;
  /** Salinan per lembar; kosong berarti sebanyak yang muat. */
  copies?: number;
  fontBytes: Map<string, Uint8Array>;
  assetsById: Map<string, string>;
}

/** Jarak garis dasar teks dari atas barisnya, dalam kelipatan ukuran huruf. */
export const TEXT_BASELINE_RATIO = 0.9;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseColor(value: string | undefined, fallback: Rgb): Rgb | null {
  if (!value || value === 'none' || value === 'transparent') return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const raw = hex[1]!;
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
    const num = parseInt(full, 16);
    return { r: ((num >> 16) & 255) / 255, g: ((num >> 8) & 255) / 255, b: (num & 255) / 255 };
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(value.trim());
  if (rgba) {
    const parts = rgba[1]!.split(',').map((part) => Number(part.trim()));
    if (parts.length >= 3 && parts.every((part) => Number.isFinite(part))) {
      if (parts.length >= 4 && parts[3] === 0) return null;
      return { r: parts[0]! / 255, g: parts[1]! / 255, b: parts[2]! / 255 };
    }
  }
  return fallback;
}

const FALLBACK_COLOR: Rgb = { r: 0.16, g: 0.13, b: 0.1 };

/**
 * Pemetaan koordinat halaman undangan (mm, y dari atas) ke lembar PDF
 * (mm, y dari atas). Untuk imposisi yang diputar, halaman diputar
 * 90 derajat searah jarum jam.
 */
interface DrawTransform {
  mapPoint: (xMm: number, yMm: number) => [number, number];
  extraRotationDeg: number;
  sheetHeightMm: number;
}

function offsetTransform(
  offsetXMm: number,
  offsetYMm: number,
  sheetHeightMm: number,
): DrawTransform {
  return {
    mapPoint: (xMm, yMm) => [offsetXMm + xMm, offsetYMm + yMm],
    extraRotationDeg: 0,
    sheetHeightMm,
  };
}

function rotatedCopyTransform(
  copyXMm: number,
  copyYMm: number,
  paperHeightMm: number,
  sheetHeightMm: number,
): DrawTransform {
  return {
    mapPoint: (xMm, yMm) => [copyXMm + (paperHeightMm - yMm), copyYMm + xMm],
    extraRotationDeg: 90,
    sheetHeightMm,
  };
}

/** Titik lokal elemen (relatif sudut kiri atas, sebelum putaran elemen) ke titik PDF. */
function elementPoint(
  transform: DrawTransform,
  element: PageElement,
  localXMm: number,
  localYMm: number,
): [number, number] {
  const rad = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const xMm = element.xMm + localXMm * cos - localYMm * sin;
  const yMm = element.yMm + localXMm * sin + localYMm * cos;
  const [sheetXMm, sheetYMm] = transform.mapPoint(xMm, yMm);
  return [mmToPt(sheetXMm), mmToPt(transform.sheetHeightMm - sheetYMm)];
}

function pathOperators(points: [number, number][], close = true): PDFOperator[] {
  const operators: PDFOperator[] = [];
  points.forEach(([x, y], index) => {
    operators.push(index === 0 ? moveTo(x, y) : lineTo(x, y));
  });
  if (close) operators.push(closePath());
  return operators;
}

function paintOperators(fillColor: Rgb | null, strokeColor: Rgb | null, strokeWidthMm: number): PDFOperator[] {
  const operators: PDFOperator[] = [];
  if (fillColor) operators.push(setFillingRgbColor(fillColor.r, fillColor.g, fillColor.b));
  if (strokeColor) {
    operators.push(setStrokingRgbColor(strokeColor.r, strokeColor.g, strokeColor.b));
    operators.push(setLineWidth(Math.max(0.2, mmToPt(strokeWidthMm))));
  }
  if (fillColor && strokeColor) operators.push(fillAndStroke());
  else if (fillColor) operators.push(fill());
  else if (strokeColor) operators.push(stroke());
  else operators.push(endPath());
  return operators;
}

function drawPolygon(
  page: PDFPage,
  points: [number, number][],
  fillColor: Rgb | null,
  strokeColor: Rgb | null,
  strokeWidthMm: number,
) {
  page.pushOperators(...pathOperators(points), ...paintOperators(fillColor, strokeColor, strokeWidthMm));
}

function ellipsePoints(
  transform: DrawTransform,
  element: PageElement,
  cxMm: number,
  cyMm: number,
  rxMm: number,
  ryMm: number,
  rotationDeg = 0,
  rotateAroundMm?: [number, number],
): [number, number][] {
  const points: [number, number][] = [];
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (let i = 0; i < 48; i += 1) {
    const angle = (i / 48) * Math.PI * 2;
    let x = cxMm + rxMm * Math.cos(angle);
    let y = cyMm + ryMm * Math.sin(angle);
    if (rotationDeg !== 0) {
      const [ox, oy] = rotateAroundMm ?? [cxMm, cyMm];
      const dx = x - ox;
      const dy = y - oy;
      x = ox + dx * cos - dy * sin;
      y = oy + dx * sin + dy * cos;
    }
    points.push(elementPoint(transform, element, x, y));
  }
  return points;
}

/** Uraikan path SVG sederhana (M/L/C/Z) milik ornamen kita sendiri. */
function drawSvgPathSubset(
  page: PDFPage,
  d: string,
  toPoint: (x: number, y: number) => [number, number],
  strokeColor: Rgb,
  strokeWidthMm: number,
) {
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+/g) ?? [];
  const operators: PDFOperator[] = [
    setStrokingRgbColor(strokeColor.r, strokeColor.g, strokeColor.b),
    setLineWidth(Math.max(0.2, mmToPt(strokeWidthMm))),
  ];
  let index = 0;
  let command = '';
  const nextNumber = () => Number(tokens[index++]);
  while (index < tokens.length) {
    const token = tokens[index]!;
    if (/[MLCZ]/.test(token)) {
      command = token;
      index += 1;
      if (command === 'Z') {
        operators.push(closePath());
        continue;
      }
    }
    if (command === 'M' || command === 'L') {
      const [x, y] = toPoint(nextNumber(), nextNumber());
      operators.push(command === 'M' ? moveTo(x, y) : lineTo(x, y));
      command = 'L';
    } else if (command === 'C') {
      const [x1, y1] = toPoint(nextNumber(), nextNumber());
      const [x2, y2] = toPoint(nextNumber(), nextNumber());
      const [x3, y3] = toPoint(nextNumber(), nextNumber());
      operators.push(appendBezierCurve(x1, y1, x2, y2, x3, y3));
    } else {
      break;
    }
  }
  operators.push(stroke());
  page.pushOperators(...operators);
}

interface EmbeddedAssets {
  fonts: Map<string, PDFFont>;
  images: Map<string, PDFImage>;
}

function dataUrlBytes(dataUrl: string): { bytes: Uint8Array; mime: string } | null {
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) return null;
  const mime = match[1]!;
  if (match[2]) {
    const binary = atob(match[3]!);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return { bytes, mime };
  }
  return { bytes: new TextEncoder().encode(decodeURIComponent(match[3]!)), mime };
}

async function embedImage(
  document: PDFDocument,
  cache: Map<string, PDFImage>,
  key: string,
  dataUrl: string,
): Promise<PDFImage | null> {
  const cached = cache.get(key);
  if (cached) return cached;
  const parsed = dataUrlBytes(dataUrl);
  if (!parsed) return null;
  try {
    const image =
      parsed.mime === 'image/png'
        ? await document.embedPng(parsed.bytes)
        : parsed.mime === 'image/jpeg' || parsed.mime === 'image/jpg'
          ? await document.embedJpg(parsed.bytes)
          : null;
    if (image) cache.set(key, image);
    return image;
  } catch {
    return null;
  }
}

async function embedFontVariant(
  document: PDFDocument,
  cache: Map<string, PDFFont>,
  fontBytes: Map<string, Uint8Array>,
  key: string,
): Promise<PDFFont> {
  const cached = cache.get(key);
  if (cached) return cached;
  const bytes = fontBytes.get(key);
  if (!bytes) throw new Error(`Berkas font ${key} tidak tersedia untuk PDF.`);
  // Tanpa subset: subset Playfair Display gagal di fontkit; font TTF
  // utuh juga memastikan nama font terbaca di PDF.
  const font = await document.embedFont(bytes, { subset: false });
  cache.set(key, font);
  return font;
}

function drawTextElement(
  page: PDFPage,
  transform: DrawTransform,
  element: PageElement,
  props: ElementProps,
  font: PDFFont,
) {
  const text = sanitizeTextForFont(props.text ?? '', font);
  if (text.trim() === '') return;
  const fontSizeMm = props.fontSizeMm ?? 3.6;
  const fontSizePt = mmToPt(fontSizeMm);
  const letterSpacingMm = props.letterSpacingMm ?? 0;
  const lineHeight = props.lineHeight ?? 1.35;
  const color = parseColor(props.color, FALLBACK_COLOR) ?? FALLBACK_COLOR;
  const measureMm = (value: string) =>
    ptToMm(font.widthOfTextAtSize(value, fontSizePt)) +
    letterSpacingMm * Math.max(0, value.length - 1);
  const lines = wrapTextLines(text, element.widthMm, measureMm);
  const rotationDeg = element.rotation + transform.extraRotationDeg;

  lines.forEach((line, lineIndex) => {
    if (line === '') return;
    const lineWidthMm = measureMm(line);
    const align = props.align ?? 'center';
    const startXMm =
      align === 'left'
        ? 0
        : align === 'right'
          ? element.widthMm - lineWidthMm
          : (element.widthMm - lineWidthMm) / 2;
    const baselineYMm =
      lineIndex * lineHeight * fontSizeMm + fontSizeMm * TEXT_BASELINE_RATIO;
    if (letterSpacingMm === 0) {
      const [x, y] = elementPoint(transform, element, startXMm, baselineYMm);
      page.drawText(line, {
        x,
        y,
        size: fontSizePt,
        font,
        color: rgb(color.r, color.g, color.b),
        rotate: degrees(-rotationDeg),
      });
      return;
    }
    // Jarak huruf: gambar per huruf agar jaraknya persis seperti editor.
    let cursorXMm = startXMm;
    for (const char of line) {
      if (char !== ' ') {
        const [x, y] = elementPoint(transform, element, cursorXMm, baselineYMm);
        page.drawText(char, {
          x,
          y,
          size: fontSizePt,
          font,
          color: rgb(color.r, color.g, color.b),
          rotate: degrees(-rotationDeg),
        });
      }
      cursorXMm += ptToMm(font.widthOfTextAtSize(char, fontSizePt)) + letterSpacingMm;
    }
  });
}

function drawShapeElement(
  page: PDFPage,
  transform: DrawTransform,
  element: PageElement,
  props: ElementProps,
) {
  const shape = props.shape ?? 'kotak';
  const w = element.widthMm;
  const h = element.heightMm;
  const strokeWidthMm = props.strokeWidthMm ?? 0.3;
  if (shape === 'garis') {
    const fillColor = parseColor(props.fill ?? '#7c4a2d', FALLBACK_COLOR);
    drawPolygon(
      page,
      [
        elementPoint(transform, element, 0, 0),
        elementPoint(transform, element, w, 0),
        elementPoint(transform, element, w, h),
        elementPoint(transform, element, 0, h),
      ],
      fillColor,
      null,
      strokeWidthMm,
    );
    return;
  }
  const fillColor = parseColor(props.fill, FALLBACK_COLOR);
  const strokeColor = parseColor(props.stroke, FALLBACK_COLOR);
  if (shape === 'lingkaran') {
    drawPolygon(
      page,
      ellipsePoints(transform, element, w / 2, h / 2, w / 2, h / 2),
      fillColor,
      strokeColor,
      strokeWidthMm,
    );
    return;
  }
  if (shape === 'belah-ketupat') {
    drawPolygon(
      page,
      [
        elementPoint(transform, element, w / 2, 0),
        elementPoint(transform, element, w, h / 2),
        elementPoint(transform, element, w / 2, h),
        elementPoint(transform, element, 0, h / 2),
      ],
      fillColor ?? parseColor('#7c4a2d', FALLBACK_COLOR),
      strokeColor,
      strokeWidthMm,
    );
    return;
  }
  drawPolygon(
    page,
    [
      elementPoint(transform, element, 0, 0),
      elementPoint(transform, element, w, 0),
      elementPoint(transform, element, w, h),
      elementPoint(transform, element, 0, h),
    ],
    fillColor,
    strokeColor,
    strokeWidthMm,
  );
}

function drawOrnamentElement(
  page: PDFPage,
  transform: DrawTransform,
  element: PageElement,
  props: ElementProps,
) {
  if (!props.ornament) return;
  const color = parseColor(props.color ?? '#7c4a2d', FALLBACK_COLOR) ?? FALLBACK_COLOR;
  const scaleX = element.widthMm / 100;
  const scaleY = element.heightMm / 100;
  const strokeScale = Math.min(scaleX, scaleY);
  const toLocal = (x: number, y: number): [number, number] => [x * scaleX, y * scaleY];
  for (const primitive of ornamentPrimitives(props.ornament)) {
    const strokeWidthMm = primitive.strokeWidth * strokeScale;
    if (primitive.type === 'path') {
      drawSvgPathSubset(
        page,
        primitive.d,
        (x, y) => {
          const [lx, ly] = toLocal(x, y);
          return elementPoint(transform, element, lx, ly);
        },
        color,
        strokeWidthMm,
      );
    } else if (primitive.type === 'line') {
      const [x1, y1] = toLocal(primitive.x1, primitive.y1);
      const [x2, y2] = toLocal(primitive.x2, primitive.y2);
      page.drawLine({
        start: { x: elementPoint(transform, element, x1, y1)[0], y: elementPoint(transform, element, x1, y1)[1] },
        end: { x: elementPoint(transform, element, x2, y2)[0], y: elementPoint(transform, element, x2, y2)[1] },
        thickness: Math.max(0.2, mmToPt(strokeWidthMm)),
        color: rgb(color.r, color.g, color.b),
      });
    } else if (primitive.type === 'polygon') {
      drawPolygon(
        page,
        primitive.points.map(([x, y]) => {
          const [lx, ly] = toLocal(x, y);
          return elementPoint(transform, element, lx, ly);
        }),
        null,
        color,
        strokeWidthMm,
      );
    } else if (primitive.type === 'ellipse') {
      drawPolygon(
        page,
        ellipsePoints(
          transform,
          element,
          primitive.cx * scaleX,
          primitive.cy * scaleY,
          primitive.rx * scaleX,
          primitive.ry * scaleY,
          primitive.rotationDeg,
          primitive.rotateAround
            ? [primitive.rotateAround[0] * scaleX, primitive.rotateAround[1] * scaleY]
            : undefined,
        ),
        null,
        color,
        strokeWidthMm,
      );
    } else {
      drawPolygon(
        page,
        ellipsePoints(
          transform,
          element,
          primitive.cx * scaleX,
          primitive.cy * scaleY,
          primitive.r * scaleX,
          primitive.r * scaleY,
        ),
        primitive.filled ? color : null,
        primitive.filled ? null : color,
        strokeWidthMm,
      );
    }
  }
}

function frameClipPoints(
  transform: DrawTransform,
  element: PageElement,
  frame: 'kotak' | 'lingkaran' | 'lengkung',
): [number, number][] {
  const w = element.widthMm;
  const h = element.heightMm;
  if (frame === 'lingkaran') {
    return ellipsePoints(transform, element, w / 2, h / 2, w / 2, h / 2);
  }
  if (frame === 'lengkung') {
    const r = Math.min(w, h) * 0.18;
    const points: [number, number][] = [];
    const corners: [number, number, number][] = [
      [w - r, r, -90],
      [w - r, h - r, 0],
      [r, h - r, 90],
      [r, r, 180],
    ];
    for (const [cx, cy, startDeg] of corners) {
      for (let i = 0; i <= 8; i += 1) {
        const angle = ((startDeg + (i / 8) * 90) * Math.PI) / 180;
        points.push(
          elementPoint(transform, element, cx + r * Math.cos(angle), cy + r * Math.sin(angle)),
        );
      }
    }
    return points;
  }
  return [
    elementPoint(transform, element, 0, 0),
    elementPoint(transform, element, w, 0),
    elementPoint(transform, element, w, h),
    elementPoint(transform, element, 0, h),
  ];
}

function drawImageElement(
  page: PDFPage,
  transform: DrawTransform,
  element: PageElement,
  props: ElementProps,
  image: PDFImage,
) {
  const w = element.widthMm;
  const h = element.heightMm;
  const rotationDeg = element.rotation + transform.extraRotationDeg;
  // Kotak tampil gambar dalam koordinat lokal elemen. Foto mengikuti
  // potongan editor: daerah potong direntangkan memenuhi kotak elemen.
  let displayXMm = 0;
  let displayYMm = 0;
  let displayWMm = w;
  let displayHMm = h;
  if (element.kind === 'gambar') {
    const crop = photoCropRect(
      image.width,
      image.height,
      props.cropZoom ?? 1,
      props.cropOffsetX ?? 0,
      props.cropOffsetY ?? 0,
    );
    displayWMm = (w * image.width) / crop.width;
    displayHMm = (h * image.height) / crop.height;
    displayXMm = -(crop.x / image.width) * displayWMm;
    displayYMm = -(crop.y / image.height) * displayHMm;
  }
  const frame = element.kind === 'gambar' ? (props.frame ?? 'kotak') : 'kotak';
  page.pushOperators(
    pushGraphicsState(),
    ...pathOperators(frameClipPoints(transform, element, frame)),
    clip(),
    endPath(),
  );
  // Latar putih di belakang QR/foto transparan.
  drawPolygon(page, frameClipPoints(transform, element, frame), { r: 1, g: 1, b: 1 }, null, 0);
  const [blX, blY] = elementPoint(
    transform,
    element,
    displayXMm,
    displayYMm + displayHMm,
  );
  page.drawImage(image, {
    x: blX,
    y: blY,
    width: mmToPt(displayWMm),
    height: mmToPt(displayHMm),
    rotate: degrees(-rotationDeg),
  });
  page.pushOperators(popGraphicsState());
}

async function drawInvitationPage(
  document: PDFDocument,
  page: PDFPage,
  transform: DrawTransform,
  pageData: ExportPageData,
  paperWidthMm: number,
  paperHeightMm: number,
  fontBytes: Map<string, Uint8Array>,
  assetsById: Map<string, string>,
  embedded: EmbeddedAssets,
  backgroundRectMm?: { xMm: number; yMm: number; widthMm: number; heightMm: number },
) {
  const bg = parseColor(pageData.backgroundColor, { r: 1, g: 1, b: 1 }) ?? { r: 1, g: 1, b: 1 };
  if (backgroundRectMm) {
    // Latar memenuhi sampai tepi bleed agar tidak ada garis putih.
    const sheetHeightPt = mmToPt(transform.sheetHeightMm);
    page.drawRectangle({
      x: mmToPt(backgroundRectMm.xMm),
      y: sheetHeightPt - mmToPt(backgroundRectMm.yMm + backgroundRectMm.heightMm),
      width: mmToPt(backgroundRectMm.widthMm),
      height: mmToPt(backgroundRectMm.heightMm),
      color: rgb(bg.r, bg.g, bg.b),
    });
  } else {
    drawPolygon(
      page,
      [
        elementPoint(transform, { xMm: 0, yMm: 0, rotation: 0 } as PageElement, 0, 0),
        elementPoint(transform, { xMm: 0, yMm: 0, rotation: 0 } as PageElement, paperWidthMm, 0),
        elementPoint(transform, { xMm: 0, yMm: 0, rotation: 0 } as PageElement, paperWidthMm, paperHeightMm),
        elementPoint(transform, { xMm: 0, yMm: 0, rotation: 0 } as PageElement, 0, paperHeightMm),
      ],
      bg,
      null,
      0,
    );
  }

  const sorted = [...pageData.elements].sort((a, b) => a.layer - b.layer);
  for (const element of sorted) {
    const props = element.props as ElementProps;
    if (element.kind === 'teks') {
      const key = fontVariantKey(props.fontFamily, props.bold, props.italic);
      const font = await embedFontVariant(document, embedded.fonts, fontBytes, key);
      drawTextElement(page, transform, element, props, font);
    } else if (element.kind === 'bentuk') {
      drawShapeElement(page, transform, element, props);
    } else if (element.kind === 'ornamen') {
      drawOrnamentElement(page, transform, element, props);
    } else if (element.kind === 'gambar' || element.kind === 'qr') {
      const dataUrl =
        element.kind === 'qr'
          ? props.qrDataUrl
          : props.assetId
            ? assetsById.get(props.assetId)
            : undefined;
      if (!dataUrl) continue;
      const image = await embedImage(
        document,
        embedded.images,
        element.kind === 'qr' ? `qr:${element.id}` : `aset:${props.assetId}`,
        dataUrl,
      );
      if (image) drawImageElement(page, transform, element, props, image);
    }
  }
}

function drawSegments(page: PDFPage, segments: Segment[], sheetHeightMm: number) {
  const gray = rgb(0.35, 0.35, 0.35);
  for (const segment of segments) {
    page.drawLine({
      start: { x: mmToPt(segment.x1Mm), y: mmToPt(sheetHeightMm - segment.y1Mm) },
      end: { x: mmToPt(segment.x2Mm), y: mmToPt(sheetHeightMm - segment.y2Mm) },
      thickness: 0.4,
      color: gray,
    });
  }
}

function selectedPages<T>(pages: T[], pageIndexes?: number[]): T[] {
  if (!pageIndexes || pageIndexes.length === 0) return pages;
  return pages.filter((_, index) => pageIndexes.includes(index));
}

/** PDF siap cetak: satu halaman PDF per halaman undangan, ukuran persis. */
export async function generateInvitationPdf(
  pages: ExportPageData[],
  options: InvitationPdfOptions,
): Promise<Uint8Array> {
  const size = exportPageSizeMm(options.paperWidthMm, options.paperHeightMm, options);
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const embedded: EmbeddedAssets = { fonts: new Map(), images: new Map() };
  const chosen = selectedPages(pages, options.pageIndexes);
  for (const pageData of chosen) {
    const page = document.addPage([mmToPt(size.widthMm), mmToPt(size.heightMm)]);
    const transform = offsetTransform(size.marginMm, size.marginMm, size.heightMm);
    await drawInvitationPage(
      document,
      page,
      transform,
      pageData,
      options.paperWidthMm,
      options.paperHeightMm,
      options.fontBytes,
      options.assetsById,
      embedded,
      { xMm: 0, yMm: 0, widthMm: size.widthMm, heightMm: size.heightMm },
    );
    if (options.cropMarks) {
      drawSegments(
        page,
        cropMarkSegments(options.paperWidthMm, options.paperHeightMm, size.marginMm),
        size.heightMm,
      );
    }
  }
  if (document.getPageCount() === 0) {
    document.addPage([mmToPt(size.widthMm), mmToPt(size.heightMm)]);
  }
  return document.save({ useObjectStreams: false });
}

/**
 * PDF susun hemat kertas: tiap lembar besar berisi salinan halaman
 * undangan yang sama (satu lembar per halaman desain) dengan garis
 * potong mengelilingi tiap salinan. Ukuran lembar persis A4/F4/A3.
 */
export async function generateImpositionPdf(
  pages: ExportPageData[],
  options: ImpositionPdfOptions,
): Promise<Uint8Array> {
  const layout = impositionLayout(
    options.paperWidthMm,
    options.paperHeightMm,
    options.sheet,
    options.copies,
  );
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const embedded: EmbeddedAssets = { fonts: new Map(), images: new Map() };
  for (const pageData of pages) {
    const page = document.addPage([
      mmToPt(options.sheet.widthMm),
      mmToPt(options.sheet.heightMm),
    ]);
    for (const position of layout.positions) {
      const transform = layout.rotated
        ? rotatedCopyTransform(
            position.xMm,
            position.yMm,
            options.paperHeightMm,
            options.sheet.heightMm,
          )
        : offsetTransform(position.xMm, position.yMm, options.sheet.heightMm);
      await drawInvitationPage(
        document,
        page,
        transform,
        pageData,
        options.paperWidthMm,
        options.paperHeightMm,
        options.fontBytes,
        options.assetsById,
        embedded,
      );
    }
    drawSegments(page, impositionCutSegments(layout), options.sheet.heightMm);
  }
  if (document.getPageCount() === 0) {
    document.addPage([mmToPt(options.sheet.widthMm), mmToPt(options.sheet.heightMm)]);
  }
  return document.save({ useObjectStreams: false });
}
