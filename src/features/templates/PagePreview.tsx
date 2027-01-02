import * as stylex from '@stylexjs/stylex';
import type { ElementProps, OrnamentKind } from '@/domain/template';
import { safeMediaUrl } from '@/domain/safety';
import { FONT_STACKS } from '@/export/fonts';
import { templateStyles } from '@/styles/templates';

export interface PreviewElement {
  id?: string;
  kind: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  layer: number;
  rotation?: number;
  props: ElementProps;
}

/** Ornamen geometris sederhana yang digambar sendiri di kode (lihat src/templates/ASET.md). */
function OrnamentSvg({ kind, color }: { kind: OrnamentKind; color: string }) {
  if (kind === 'bunga') {
    const petals = Array.from({ length: 8 }, (_, i) => i * 45);
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        {petals.map((angle) => (
          <ellipse
            key={angle}
            cx="50" cy="26" rx="11" ry="22"
            fill="none" stroke={color} strokeWidth="2.4"
            transform={`rotate(${angle} 50 50)`}
          />
        ))}
        <circle cx="50" cy="50" r="8" fill={color} />
      </svg>
    );
  }
  if (kind === 'daun') {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <path d="M50 92 C50 60 50 34 50 12" fill="none" stroke={color} strokeWidth="2.6" />
        {[24, 42, 60].map((y) => (
          <g key={y}>
            <path
              d={`M50 ${y + 14} C34 ${y + 12} 24 ${y + 2} 20 ${y - 12} C36 ${y - 10} 47 ${y} 50 ${y + 14} Z`}
              fill="none" stroke={color} strokeWidth="2.4"
            />
            <path
              d={`M50 ${y + 14} C66 ${y + 12} 76 ${y + 2} 80 ${y - 12} C64 ${y - 10} 53 ${y} 50 ${y + 14} Z`}
              fill="none" stroke={color} strokeWidth="2.4"
            />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === 'bintang') {
    const points: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      const radius = i % 2 === 0 ? 46 : 19;
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      points.push(`${50 + radius * Math.cos(angle)},${50 + radius * Math.sin(angle)}`);
    }
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <polygon points={points.join(' ')} fill="none" stroke={color} strokeWidth="2.6" />
        <circle cx="50" cy="50" r="7" fill={color} />
      </svg>
    );
  }
  if (kind === 'kubah') {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <path
          d="M18 92 L18 58 C18 40 34 34 42 24 C46 19 48 14 50 6 C52 14 54 19 58 24 C66 34 82 40 82 58 L82 92"
          fill="none" stroke={color} strokeWidth="2.8"
        />
        <path
          d="M30 92 L30 60 C30 47 41 42 47 34 C49 31 50 28 50 24 C50 28 51 31 53 34 C59 42 70 47 70 60 L70 92"
          fill="none" stroke={color} strokeWidth="2"
        />
        <line x1="12" y1="92" x2="88" y2="92" stroke={color} strokeWidth="2.8" />
        <circle cx="50" cy="4" r="2.6" fill={color} />
      </svg>
    );
  }
  if (kind === 'cincin') {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <circle cx="38" cy="56" r="26" fill="none" stroke={color} strokeWidth="3" />
        <circle cx="62" cy="56" r="26" fill="none" stroke={color} strokeWidth="3" />
        <path d="M62 18 L72 30 L62 40 L52 30 Z" fill="none" stroke={color} strokeWidth="2.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      <path d="M6 94 L6 30 C6 16 16 6 30 6 L94 6" fill="none" stroke={color} strokeWidth="3" />
      <path d="M18 94 L18 38 C18 26 26 18 38 18 L94 18" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="30" cy="30" r="4" fill={color} />
    </svg>
  );
}

export function PagePreview({
  paperWidthMm,
  paperHeightMm,
  backgroundColor,
  elements,
  assetsById,
  widthPx,
  onTextClick,
  activeTextId,
}: {
  paperWidthMm: number;
  paperHeightMm: number;
  backgroundColor: string;
  elements: PreviewElement[];
  /** Foto hasil editor: id aset -> data URL. */
  assetsById?: Map<string, string>;
  widthPx: number;
  /** Bila diisi, elemen teks di pratinjau bisa diketuk langsung untuk diubah. */
  onTextClick?: (element: PreviewElement) => void;
  /** ID elemen teks yang sedang dipilih/diedit agar sorotan tetap terlihat. */
  activeTextId?: string | null;
}) {
  const scale = widthPx / paperWidthMm;
  const sorted = [...elements].sort((a, b) => a.layer - b.layer);
  const interactive = Boolean(onTextClick);
  return (
    <div
      {...stylex.props(templateStyles.previewPage)}
      style={{
        width: widthPx,
        height: paperHeightMm * scale,
        backgroundColor,
      }}
    >
      {sorted.map((element, index) => {
        const key = element.id ?? index;
        const props = element.props;
        const base = {
          left: element.xMm * scale,
          top: element.yMm * scale,
          width: element.widthMm * scale,
          height: element.heightMm * scale,
          transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        };
        if (element.kind === 'gambar' || element.kind === 'qr') {
          const rawSrc =
            element.kind === 'qr'
              ? props.qrDataUrl
              : props.assetId
                ? assetsById?.get(props.assetId)
                : undefined;
          const src = safeMediaUrl(rawSrc, 'image');
          const frame = props.frame ?? 'kotak';
          return (
            <div
              key={key}
              {...stylex.props(
                templateStyles.previewElement,
                interactive ? templateStyles.previewNonInteractive : null,
              )}
              style={{
                ...base,
                overflow: 'hidden',
                backgroundColor: element.kind === 'qr' ? '#ffffff' : '#e8ded2',
                borderRadius:
                  element.kind === 'gambar' && frame === 'lingkaran'
                    ? '50%'
                    : element.kind === 'gambar' && frame === 'lengkung'
                      ? '18%'
                      : undefined,
              }}
            >
              {src ? (
                <img
                  src={src}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform:
                      element.kind === 'gambar' && (props.cropZoom ?? 1) > 1
                        ? `scale(${props.cropZoom}) translate(${-(props.cropOffsetX ?? 0) / 2}%, ${-(props.cropOffsetY ?? 0) / 2}%)`
                        : undefined,
                  }}
                />
              ) : null}
            </div>
          );
        }
        if (element.kind === 'teks') {
          const textStyle = {
            ...base,
            fontFamily: FONT_STACKS[props.fontFamily ?? 'serif'],
            fontSize: (props.fontSizeMm ?? 3.6) * scale,
            color: props.color ?? '#1c1c19',
            textAlign: props.align ?? 'center',
            fontWeight: props.bold ? 700 : 400,
            fontStyle: props.italic ? 'italic' : 'normal',
            letterSpacing: (props.letterSpacingMm ?? 0) * scale,
            lineHeight: props.lineHeight ?? 1.35,
          };
          const rawText = props.text ?? '';
          if (onTextClick) {
            const labelPreview = rawText.trim().replace(/\s+/g, ' ').slice(0, 60);
            const isSelected = Boolean(activeTextId && element.id === activeTextId);
            return (
              <button
                key={key}
                type="button"
                onClick={() => onTextClick(element)}
                title="Ketuk untuk mengubah teks"
                aria-label={labelPreview ? `Ubah teks: ${labelPreview}` : 'Ubah teks kosong'}
                {...stylex.props(
                  templateStyles.previewElement,
                  templateStyles.previewText,
                  templateStyles.previewTextButton,
                  isSelected ? templateStyles.previewTextButtonActive : null,
                )}
                style={textStyle}
              >
                {rawText.trim() ? (
                  rawText
                ) : (
                  <span {...stylex.props(templateStyles.previewTextEmpty)}>(kosong)</span>
                )}
              </button>
            );
          }
          return (
            <div
              key={key}
              {...stylex.props(templateStyles.previewElement, templateStyles.previewText)}
              style={textStyle}
            >
              {rawText}
            </div>
          );
        }
        if (element.kind === 'ornamen' && props.ornament) {
          return (
            <div
              key={key}
              {...stylex.props(
                templateStyles.previewElement,
                interactive ? templateStyles.previewNonInteractive : null,
              )}
              style={base}
            >
              <OrnamentSvg kind={props.ornament} color={props.color ?? '#7f3015'} />
            </div>
          );
        }
        const shape = props.shape ?? 'kotak';
        return (
          <div
            key={key}
            {...stylex.props(
              templateStyles.previewElement,
              interactive ? templateStyles.previewNonInteractive : null,
            )}
            style={{
              ...base,
              backgroundColor:
                shape === 'garis' || shape === 'belah-ketupat'
                  ? (props.fill ?? 'transparent')
                  : props.fill && props.fill !== 'none'
                    ? props.fill
                    : 'transparent',
              border:
                shape === 'kotak' || shape === 'lingkaran'
                  ? `${Math.max(1, (props.strokeWidthMm ?? 0.3) * scale)}px solid ${props.stroke ?? 'transparent'}`
                  : undefined,
              borderRadius: shape === 'lingkaran' ? '50%' : undefined,
              transform:
                shape === 'belah-ketupat'
                  ? `rotate(${45 + (element.rotation ?? 0)}deg)`
                  : base.transform,
            }}
          />
        );
      })}
    </div>
  );
}
