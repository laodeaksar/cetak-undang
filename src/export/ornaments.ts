import type { OrnamentKind } from '@/domain/template';

/**
 * Ornamen geometris buatan sendiri (lihat src/templates/ASET.md) sebagai
 * data bentuk dalam kotak 0..100, dipakai bersama oleh PDF vektor dan
 * render PNG agar hasilnya sama dengan editor/pratinjau.
 */

export type OrnamentPrimitive =
  | { type: 'path'; d: string; strokeWidth: number }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; strokeWidth: number }
  | { type: 'polygon'; points: [number, number][]; strokeWidth: number }
  | {
      type: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      rotationDeg: number;
      /** Pusat putaran kelopak bunga (tengah kotak), bukan pusat elipsnya. */
      rotateAround?: [number, number];
      strokeWidth: number;
    }
  | { type: 'circle'; cx: number; cy: number; r: number; filled: boolean; strokeWidth: number };

export function ornamentPrimitives(kind: OrnamentKind): OrnamentPrimitive[] {
  if (kind === 'bunga') {
    const primitives: OrnamentPrimitive[] = Array.from({ length: 8 }, (_, i) => ({
      type: 'ellipse' as const,
      cx: 50,
      cy: 26,
      rx: 11,
      ry: 22,
      rotationDeg: i * 45,
      rotateAround: [50, 50] as [number, number],
      strokeWidth: 2.4,
    }));
    primitives.push({ type: 'circle', cx: 50, cy: 50, r: 8, filled: true, strokeWidth: 0 });
    return primitives;
  }
  if (kind === 'daun') {
    const primitives: OrnamentPrimitive[] = [
      { type: 'path', d: 'M50 92 C50 60 50 34 50 12', strokeWidth: 2.6 },
    ];
    for (const y of [24, 42, 60]) {
      primitives.push({
        type: 'path',
        d: `M50 ${y + 14} C34 ${y + 12} 24 ${y + 2} 20 ${y - 12} C36 ${y - 10} 47 ${y} 50 ${y + 14} Z`,
        strokeWidth: 2.4,
      });
      primitives.push({
        type: 'path',
        d: `M50 ${y + 14} C66 ${y + 12} 76 ${y + 2} 80 ${y - 12} C64 ${y - 10} 53 ${y} 50 ${y + 14} Z`,
        strokeWidth: 2.4,
      });
    }
    return primitives;
  }
  if (kind === 'bintang') {
    const points: [number, number][] = [];
    for (let i = 0; i < 16; i += 1) {
      const radius = i % 2 === 0 ? 46 : 19;
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      points.push([50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)]);
    }
    return [
      { type: 'polygon', points, strokeWidth: 2.6 },
      { type: 'circle', cx: 50, cy: 50, r: 7, filled: true, strokeWidth: 0 },
    ];
  }
  if (kind === 'kubah') {
    return [
      {
        type: 'path',
        d: 'M18 92 L18 58 C18 40 34 34 42 24 C46 19 48 14 50 6 C52 14 54 19 58 24 C66 34 82 40 82 58 L82 92',
        strokeWidth: 2.8,
      },
      {
        type: 'path',
        d: 'M30 92 L30 60 C30 47 41 42 47 34 C49 31 50 28 50 24 C50 28 51 31 53 34 C59 42 70 47 70 60 L70 92',
        strokeWidth: 2,
      },
      { type: 'line', x1: 12, y1: 92, x2: 88, y2: 92, strokeWidth: 2.8 },
      { type: 'circle', cx: 50, cy: 4, r: 2.6, filled: true, strokeWidth: 0 },
    ];
  }
  if (kind === 'cincin') {
    return [
      { type: 'circle', cx: 38, cy: 56, r: 26, filled: false, strokeWidth: 3 },
      { type: 'circle', cx: 62, cy: 56, r: 26, filled: false, strokeWidth: 3 },
      { type: 'path', d: 'M62 18 L72 30 L62 40 L52 30 Z', strokeWidth: 2.4 },
    ];
  }
  return [
    { type: 'path', d: 'M6 94 L6 30 C6 16 16 6 30 6 L94 6', strokeWidth: 3 },
    { type: 'path', d: 'M18 94 L18 38 C18 26 26 18 38 18 L94 18', strokeWidth: 2 },
    { type: 'circle', cx: 30, cy: 30, r: 4, filled: true, strokeWidth: 0 },
  ];
}
