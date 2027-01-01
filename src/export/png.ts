import type { PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { photoCropRect } from '@/editor/logic';
import { ensureFontsReady, fontDef } from './fonts';
import { pngPixelSize, wrapTextLines } from './geometry';
import { ornamentPrimitives } from './ornaments';
import { TEXT_BASELINE_RATIO, type ExportPageData } from './pdf';

/**
 * Render halaman undangan ke kanvas dari data elemen yang sama.
 * Dipakai PNG 300 DPI dan gambar pratinjau sebelum unduh.
 */

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawOrnament(
  ctx: CanvasRenderingContext2D,
  element: PageElement,
  props: ElementProps,
  scale: number,
) {
  if (!props.ornament) return;
  const color = props.color ?? '#7c4a2d';
  const scaleX = (element.widthMm / 100) * scale;
  const scaleY = (element.heightMm / 100) * scale;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const primitive of ornamentPrimitives(props.ornament)) {
    ctx.lineWidth = Math.max(0.5, primitive.strokeWidth * Math.min(scaleX, scaleY));
    if (primitive.type === 'path') {
      ctx.save();
      ctx.scale(scaleX, scaleY);
      ctx.lineWidth = primitive.strokeWidth;
      ctx.stroke(new Path2D(primitive.d));
      ctx.restore();
    } else if (primitive.type === 'line') {
      ctx.beginPath();
      ctx.moveTo(primitive.x1 * scaleX, primitive.y1 * scaleY);
      ctx.lineTo(primitive.x2 * scaleX, primitive.y2 * scaleY);
      ctx.stroke();
    } else if (primitive.type === 'polygon') {
      ctx.beginPath();
      primitive.points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x * scaleX, y * scaleY);
        else ctx.lineTo(x * scaleX, y * scaleY);
      });
      ctx.closePath();
      ctx.stroke();
    } else if (primitive.type === 'ellipse') {
      ctx.save();
      if (primitive.rotateAround) {
        ctx.translate(primitive.rotateAround[0] * scaleX, primitive.rotateAround[1] * scaleY);
        ctx.rotate((primitive.rotationDeg * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(
          (primitive.cx - primitive.rotateAround[0]) * scaleX,
          (primitive.cy - primitive.rotateAround[1]) * scaleY,
          primitive.rx * scaleX,
          primitive.ry * scaleY,
          0,
          0,
          Math.PI * 2,
        );
      } else {
        ctx.beginPath();
        ctx.ellipse(
          primitive.cx * scaleX,
          primitive.cy * scaleY,
          primitive.rx * scaleX,
          primitive.ry * scaleY,
          (primitive.rotationDeg * Math.PI) / 180,
          0,
          Math.PI * 2,
        );
      }
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.ellipse(
        primitive.cx * scaleX,
        primitive.cy * scaleY,
        primitive.r * scaleX,
        primitive.r * scaleY,
        0,
        0,
        Math.PI * 2,
      );
      if (primitive.filled) ctx.fill();
      else ctx.stroke();
    }
  }
}

function framePath(
  ctx: CanvasRenderingContext2D,
  widthPx: number,
  heightPx: number,
  frame: 'kotak' | 'lingkaran' | 'lengkung',
) {
  ctx.beginPath();
  if (frame === 'lingkaran') {
    ctx.ellipse(widthPx / 2, heightPx / 2, widthPx / 2, heightPx / 2, 0, 0, Math.PI * 2);
  } else if (frame === 'lengkung') {
    ctx.roundRect(0, 0, widthPx, heightPx, Math.min(widthPx, heightPx) * 0.18);
  } else {
    ctx.rect(0, 0, widthPx, heightPx);
  }
}

async function drawElement(
  ctx: CanvasRenderingContext2D,
  element: PageElement,
  scale: number,
  assetsById: Map<string, string>,
) {
  const props = element.props as ElementProps;
  const widthPx = element.widthMm * scale;
  const heightPx = element.heightMm * scale;
  ctx.save();
  ctx.translate(element.xMm * scale, element.yMm * scale);
  ctx.rotate((element.rotation * Math.PI) / 180);

  if (element.kind === 'teks') {
    const text = props.text ?? '';
    if (text.trim() !== '') {
      const fontSizeMm = props.fontSizeMm ?? 3.6;
      const fontSizePx = fontSizeMm * scale;
      const letterSpacingMm = props.letterSpacingMm ?? 0;
      ctx.font = `${props.italic ? 'italic ' : ''}${props.bold ? '700 ' : '400 '}${fontSizePx}px ${fontDef(props.fontFamily).cssStack}`;
      ctx.fillStyle = props.color ?? '#292019';
      ctx.textBaseline = 'alphabetic';
      const measureMm = (value: string) =>
        ctx.measureText(value).width / scale +
        letterSpacingMm * Math.max(0, value.length - 1);
      const lines = wrapTextLines(text, element.widthMm, measureMm);
      const lineHeight = props.lineHeight ?? 1.35;
      const canvasCtx = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
      if ('letterSpacing' in canvasCtx) {
        canvasCtx.letterSpacing = `${letterSpacingMm * scale}px`;
      }
      lines.forEach((line, lineIndex) => {
        if (line === '') return;
        const lineWidthPx = measureMm(line) * scale;
        const align = props.align ?? 'center';
        const xPx =
          align === 'left' ? 0 : align === 'right' ? widthPx - lineWidthPx : (widthPx - lineWidthPx) / 2;
        const baselinePx =
          (lineIndex * lineHeight * fontSizeMm + fontSizeMm * TEXT_BASELINE_RATIO) * scale;
        ctx.fillText(line, xPx, baselinePx);
      });
      if ('letterSpacing' in canvasCtx) canvasCtx.letterSpacing = '0px';
    }
  } else if (element.kind === 'ornamen') {
    drawOrnament(ctx, element, props, scale);
  } else if (element.kind === 'gambar' || element.kind === 'qr') {
    const src =
      element.kind === 'qr'
        ? props.qrDataUrl
        : props.assetId
          ? assetsById.get(props.assetId)
          : undefined;
    const frame = element.kind === 'gambar' ? (props.frame ?? 'kotak') : 'kotak';
    ctx.save();
    framePath(ctx, widthPx, heightPx, frame);
    ctx.clip();
    ctx.fillStyle = element.kind === 'qr' ? '#ffffff' : '#e8ded2';
    ctx.fillRect(0, 0, widthPx, heightPx);
    if (src) {
      const image = await loadImage(src);
      if (image) {
        if (element.kind === 'gambar') {
          const crop = photoCropRect(
            image.naturalWidth,
            image.naturalHeight,
            props.cropZoom ?? 1,
            props.cropOffsetX ?? 0,
            props.cropOffsetY ?? 0,
          );
          ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, widthPx, heightPx);
        } else {
          ctx.drawImage(image, 0, 0, widthPx, heightPx);
        }
      }
    }
    ctx.restore();
  } else {
    const shape = props.shape ?? 'kotak';
    const fill = props.fill && props.fill !== 'none' ? props.fill : null;
    ctx.lineWidth = Math.max(0.5, (props.strokeWidthMm ?? 0.3) * scale);
    if (shape === 'garis') {
      ctx.fillStyle = props.fill ?? '#7c4a2d';
      ctx.fillRect(0, 0, widthPx, heightPx);
    } else if (shape === 'lingkaran') {
      ctx.beginPath();
      ctx.ellipse(widthPx / 2, heightPx / 2, widthPx / 2, heightPx / 2, 0, 0, Math.PI * 2);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (props.stroke) {
        ctx.strokeStyle = props.stroke;
        ctx.stroke();
      }
    } else if (shape === 'belah-ketupat') {
      ctx.beginPath();
      ctx.moveTo(widthPx / 2, 0);
      ctx.lineTo(widthPx, heightPx / 2);
      ctx.lineTo(widthPx / 2, heightPx);
      ctx.lineTo(0, heightPx / 2);
      ctx.closePath();
      ctx.fillStyle = fill ?? '#7c4a2d';
      ctx.fill();
      if (props.stroke) {
        ctx.strokeStyle = props.stroke;
        ctx.stroke();
      }
    } else {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, widthPx, heightPx);
      }
      if (props.stroke) {
        ctx.strokeStyle = props.stroke;
        ctx.strokeRect(0, 0, widthPx, heightPx);
      }
    }
  }
  ctx.restore();
}

/** Gambar satu halaman undangan ke kanvas selebar widthPx piksel. */
export async function renderPageCanvas(
  pageData: ExportPageData,
  paperWidthMm: number,
  paperHeightMm: number,
  assetsById: Map<string, string>,
  widthPx: number,
): Promise<HTMLCanvasElement> {
  await ensureFontsReady();
  const scale = widthPx / paperWidthMm;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPx);
  canvas.height = Math.round(paperHeightMm * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak tersedia di browser ini.');
  ctx.fillStyle = pageData.backgroundColor || '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sorted = [...pageData.elements].sort((a, b) => a.layer - b.layer);
  for (const element of sorted) {
    await drawElement(ctx, element, scale, assetsById);
  }
  return canvas;
}

/** PNG satu halaman pada 300 DPI, siap dibagikan atau dicetak. */
export async function renderPagePngBlob(
  pageData: ExportPageData,
  paperWidthMm: number,
  paperHeightMm: number,
  assetsById: Map<string, string>,
  dpi = 300,
): Promise<Blob> {
  const size = pngPixelSize(paperWidthMm, paperHeightMm, dpi);
  const canvas = await renderPageCanvas(pageData, paperWidthMm, paperHeightMm, assetsById, size.width);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('PNG gagal dibuat.'));
    }, 'image/png');
  });
}
