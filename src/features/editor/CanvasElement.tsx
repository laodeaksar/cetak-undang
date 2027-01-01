import { useEffect, useState } from 'react';
import {
  Circle,
  Ellipse,
  Group,
  Image as KonvaImage,
  Line,
  Path,
  Rect,
  RegularPolygon,
  Text,
} from 'react-konva';
import type Konva from 'konva';
import type { PageElement } from '@/domain/project';
import type { ElementProps, OrnamentKind } from '@/domain/template';
import { photoCropRect } from '@/editor/logic';

export const FONT_STACKS: Record<string, string> = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  script: "'Segoe Script', 'Brush Script MT', 'Apple Chancery', cursive",
};

function useHtmlImage(src: string | undefined): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) {
      setImage(null);
      return;
    }
    const img = new window.Image();
    img.onload = () => setImage(img);
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src]);
  return image;
}

/** Ornamen geometris Tahap 3 digambar ulang sebagai bentuk Konva (koordinat 0..100). */
function OrnamentShapes({ kind, color }: { kind: OrnamentKind; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2.6, fillEnabled: false } as const;
  if (kind === 'bunga') {
    return (
      <>
        {Array.from({ length: 8 }, (_, i) => i * 45).map((angle) => (
          <Ellipse
            key={angle}
            x={50}
            y={26}
            radiusX={11}
            radiusY={22}
            rotation={angle}
            offsetY={-24}
            {...stroke}
          />
        ))}
        <Circle x={50} y={50} radius={8} fill={color} />
      </>
    );
  }
  if (kind === 'daun') {
    return (
      <>
        <Path data="M50 92 C50 60 50 34 50 12" {...stroke} />
        {[24, 42, 60].map((y) => (
          <Group key={y}>
            <Path
              data={`M50 ${y + 14} C34 ${y + 12} 24 ${y + 2} 20 ${y - 12} C36 ${y - 10} 47 ${y} 50 ${y + 14} Z`}
              {...stroke}
            />
            <Path
              data={`M50 ${y + 14} C66 ${y + 12} 76 ${y + 2} 80 ${y - 12} C64 ${y - 10} 53 ${y} 50 ${y + 14} Z`}
              {...stroke}
            />
          </Group>
        ))}
      </>
    );
  }
  if (kind === 'bintang') {
    const points: number[] = [];
    for (let i = 0; i < 16; i += 1) {
      const radius = i % 2 === 0 ? 46 : 19;
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      points.push(50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle));
    }
    return (
      <>
        <Line points={points} closed {...stroke} />
        <Circle x={50} y={50} radius={7} fill={color} />
      </>
    );
  }
  if (kind === 'kubah') {
    return (
      <>
        <Path
          data="M18 92 L18 58 C18 40 34 34 42 24 C46 19 48 14 50 6 C52 14 54 19 58 24 C66 34 82 40 82 58 L82 92"
          {...stroke}
        />
        <Path
          data="M30 92 L30 60 C30 47 41 42 47 34 C49 31 50 28 50 24 C50 28 51 31 53 34 C59 42 70 47 70 60 L70 92"
          stroke={color}
          strokeWidth={2}
          fillEnabled={false}
        />
        <Line points={[12, 92, 88, 92]} stroke={color} strokeWidth={2.8} />
        <Circle x={50} y={4} radius={2.6} fill={color} />
      </>
    );
  }
  if (kind === 'cincin') {
    return (
      <>
        <Circle x={38} y={56} radius={26} stroke={color} strokeWidth={3} fillEnabled={false} />
        <Circle x={62} y={56} radius={26} stroke={color} strokeWidth={3} fillEnabled={false} />
        <Path data="M62 18 L72 30 L62 40 L52 30 Z" {...stroke} />
      </>
    );
  }
  return (
    <>
      <Path data="M6 94 L6 30 C6 16 16 6 30 6 L94 6" stroke={color} strokeWidth={3} fillEnabled={false} />
      <Path data="M18 94 L18 38 C18 26 26 18 38 18 L94 18" stroke={color} strokeWidth={2} fillEnabled={false} />
      <Circle x={30} y={30} radius={4} fill={color} />
    </>
  );
}

export interface CanvasElementProps {
  element: PageElement;
  scale: number;
  assetDataUrl?: string;
  onSelect: (id: string) => void;
  onDragMove: (element: PageElement, node: Konva.Node) => void;
  onDragEnd: (element: PageElement, node: Konva.Node) => void;
  onTransformEnd: (element: PageElement, node: Konva.Node) => void;
  registerNode: (id: string, node: Konva.Node | null) => void;
}

export function CanvasElement({
  element,
  scale,
  assetDataUrl,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  registerNode,
}: CanvasElementProps) {
  const props = element.props as ElementProps;
  const photo = useHtmlImage(element.kind === 'gambar' ? assetDataUrl : undefined);
  const qrImage = useHtmlImage(element.kind === 'qr' ? props.qrDataUrl : undefined);

  const widthPx = element.widthMm * scale;
  const heightPx = element.heightMm * scale;
  const common = {
    x: element.xMm * scale,
    y: element.yMm * scale,
    rotation: element.rotation,
    draggable: !element.locked,
    onClick: () => onSelect(element.id),
    onTap: () => onSelect(element.id),
    onDragStart: () => onSelect(element.id),
    onDragMove: (event: Konva.KonvaEventObject<DragEvent>) =>
      onDragMove(element, event.target),
    onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) =>
      onDragEnd(element, event.target),
    onTransformEnd: (event: Konva.KonvaEventObject<Event>) =>
      onTransformEnd(element, event.target),
    ref: (node: Konva.Node | null) => registerNode(element.id, node),
  };

  if (element.kind === 'teks') {
    const fontStyle = [props.italic ? 'italic' : '', props.bold ? 'bold' : '']
      .filter(Boolean)
      .join(' ') || 'normal';
    return (
      <Text
        {...common}
        width={widthPx}
        height={heightPx}
        text={props.text ?? ''}
        fontFamily={FONT_STACKS[props.fontFamily ?? 'serif']}
        fontSize={(props.fontSizeMm ?? 3.6) * scale}
        fontStyle={fontStyle}
        fill={props.color ?? '#292019'}
        align={props.align ?? 'center'}
        lineHeight={props.lineHeight ?? 1.35}
        letterSpacing={(props.letterSpacingMm ?? 0) * scale}
        wrap="word"
      />
    );
  }

  if (element.kind === 'ornamen' && props.ornament) {
    return (
      <Group {...common} width={widthPx} height={heightPx}>
        <Group scaleX={widthPx / 100} scaleY={heightPx / 100}>
          {/* Area sentuh/klik selebar kotak elemen */}
          <Rect x={0} y={0} width={100} height={100} fill="rgba(0,0,0,0)" />
          <OrnamentShapes kind={props.ornament} color={props.color ?? '#7c4a2d'} />
        </Group>
      </Group>
    );
  }

  if (element.kind === 'gambar') {
    const frame = props.frame ?? 'kotak';
    const radius = Math.min(widthPx, heightPx) * 0.18;
    return (
      <Group
        {...common}
        width={widthPx}
        height={heightPx}
        clipFunc={(ctx: Konva.Context) => {
          ctx.beginPath();
          if (frame === 'lingkaran') {
            ctx.ellipse(widthPx / 2, heightPx / 2, widthPx / 2, heightPx / 2, 0, 0, Math.PI * 2);
          } else if (frame === 'lengkung') {
            ctx.roundRect(0, 0, widthPx, heightPx, radius);
          } else {
            ctx.rect(0, 0, widthPx, heightPx);
          }
          ctx.closePath();
        }}
      >
        <Rect x={0} y={0} width={widthPx} height={heightPx} fill="#e8ded2" />
        {photo ? (
          <KonvaImage
            image={photo}
            x={0}
            y={0}
            width={widthPx}
            height={heightPx}
            crop={photoCropRect(
              photo.naturalWidth,
              photo.naturalHeight,
              props.cropZoom ?? 1,
              props.cropOffsetX ?? 0,
              props.cropOffsetY ?? 0,
            )}
          />
        ) : (
          <Text
            x={0}
            y={heightPx / 2 - 8}
            width={widthPx}
            align="center"
            text="Foto"
            fontSize={14}
            fill="#6f6259"
          />
        )}
      </Group>
    );
  }

  if (element.kind === 'qr') {
    return (
      <Group {...common} width={widthPx} height={heightPx}>
        <Rect x={0} y={0} width={widthPx} height={heightPx} fill="#ffffff" />
        {qrImage ? (
          <KonvaImage image={qrImage} x={0} y={0} width={widthPx} height={heightPx} />
        ) : (
          <Text
            x={0}
            y={heightPx / 2 - 8}
            width={widthPx}
            align="center"
            text="QR"
            fontSize={14}
            fill="#6f6259"
          />
        )}
      </Group>
    );
  }

  const shape = props.shape ?? 'kotak';
  const fill = props.fill && props.fill !== 'none' ? props.fill : 'rgba(0,0,0,0)';
  const strokeWidth = Math.max(0.5, (props.strokeWidthMm ?? 0.3) * scale);
  if (shape === 'lingkaran') {
    return (
      <Ellipse
        {...common}
        offsetX={-widthPx / 2}
        offsetY={-heightPx / 2}
        radiusX={widthPx / 2}
        radiusY={heightPx / 2}
        fill={fill}
        stroke={props.stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (shape === 'belah-ketupat') {
    return (
      <Group {...common} width={widthPx} height={heightPx}>
        <Rect x={0} y={0} width={widthPx} height={heightPx} fill="rgba(0,0,0,0)" />
        <RegularPolygon
          x={widthPx / 2}
          y={heightPx / 2}
          sides={4}
          radius={Math.min(widthPx, heightPx) / 2}
          scaleX={widthPx / Math.max(1, Math.min(widthPx, heightPx))}
          scaleY={heightPx / Math.max(1, Math.min(widthPx, heightPx))}
          fill={props.fill ?? '#7c4a2d'}
          stroke={props.stroke}
          strokeWidth={strokeWidth}
        />
      </Group>
    );
  }
  return (
    <Rect
      {...common}
      width={widthPx}
      height={heightPx}
      fill={shape === 'garis' ? (props.fill ?? '#7c4a2d') : fill}
      stroke={shape === 'garis' ? undefined : props.stroke}
      strokeWidth={strokeWidth}
    />
  );
}
