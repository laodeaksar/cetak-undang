import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFArray, PDFDocument, decodePDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import type { PageElement } from '@/domain/project';
import {
  SHEET_SIZES,
  cropMarkSegments,
  exportPageSizeMm,
  exportWarnings,
  impositionLayout,
  pngPixelSize,
  wrapTextLines,
} from '@/export/geometry';
import {
  generateImpositionPdf,
  generateInvitationPdf,
  type ExportPageData,
} from '@/export/pdf';
import { ptToMm } from '@/label/geometry';

const FONT_FILES: Record<string, string> = {
  'serif-0-0': 'src/assets/fonts/playfair-display-latin-400-normal.ttf',
  'serif-1-0': 'src/assets/fonts/playfair-display-latin-700-normal.ttf',
  'serif-0-1': 'src/assets/fonts/playfair-display-latin-400-italic.ttf',
  'serif-1-1': 'src/assets/fonts/playfair-display-latin-700-italic.ttf',
  'sans-0-0': 'src/assets/fonts/inter-latin-400-normal.ttf',
  'sans-1-0': 'src/assets/fonts/inter-latin-700-normal.ttf',
  'sans-0-1': 'src/assets/fonts/inter-latin-400-italic.ttf',
  'sans-1-1': 'src/assets/fonts/inter-latin-700-italic.ttf',
  'script-0-0': 'src/assets/fonts/great-vibes-latin-400-normal.ttf',
  'allura-0-0': 'src/assets/fonts/allura-latin-400-normal.ttf',
  'alex-brush-0-0': 'src/assets/fonts/alex-brush-latin-400-normal.ttf',
  'dancing-script-0-0': 'src/assets/fonts/dancing-script-latin-400-normal.ttf',
  'dancing-script-1-0': 'src/assets/fonts/dancing-script-latin-700-normal.ttf',
  'pinyon-script-0-0': 'src/assets/fonts/pinyon-script-latin-400-normal.ttf',
  'parisienne-0-0': 'src/assets/fonts/parisienne-latin-400-normal.ttf',
};

function fontBytes(): Map<string, Uint8Array> {
  return new Map(
    Object.entries(FONT_FILES).map(([key, file]) => [
      key,
      new Uint8Array(readFileSync(path.join(process.cwd(), file))),
    ]),
  );
}

let counter = 0;
function element(partial: Partial<PageElement>): PageElement {
  counter += 1;
  return {
    id: `el-${counter}`,
    pageId: 'halaman-1',
    kind: 'teks',
    xMm: 12,
    yMm: 20,
    widthMm: 96,
    heightMm: 12,
    rotation: 0,
    layer: counter,
    locked: false,
    props: {},
    ...partial,
  };
}

// PNG 1x1 transparan untuk foto/QR contoh uji.
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function samplePages(): ExportPageData[] {
  return [
    {
      name: 'Sampul',
      backgroundColor: '#fdf8f0',
      elements: [
        element({
          kind: 'bentuk',
          xMm: 6, yMm: 6, widthMm: 108, heightMm: 168,
          props: { shape: 'kotak', fill: 'none', stroke: '#7c4a2d', strokeWidthMm: 0.45 },
        }),
        element({
          kind: 'ornamen',
          xMm: 45, yMm: 24, widthMm: 30, heightMm: 30,
          props: { ornament: 'bunga', color: '#7c4a2d' },
        }),
        element({
          yMm: 62,
          props: {
            text: 'UNDANGAN PERNIKAHAN',
            fontFamily: 'sans',
            fontSizeMm: 3.4,
            color: '#7c4a2d',
            align: 'center',
            letterSpacingMm: 0.8,
            lineHeight: 1.35,
          },
        }),
        element({
          yMm: 78, heightMm: 18,
          props: {
            text: 'Andi & Sari',
            fontFamily: 'script',
            fontSizeMm: 13,
            color: '#5d3a1e',
            align: 'center',
            lineHeight: 1.35,
          },
        }),
        element({
          yMm: 108,
          props: {
            text: 'Minggu, 14 Februari 2027',
            fontFamily: 'serif',
            fontSizeMm: 4.2,
            bold: true,
            color: '#292019',
            align: 'center',
            lineHeight: 1.35,
          },
        }),
        element({
          kind: 'qr',
          xMm: 50, yMm: 132, widthMm: 20, heightMm: 20,
          props: { qrValue: 'https://maps.example.com/tempat', qrDataUrl: TINY_PNG },
        }),
      ],
    },
    {
      name: 'Isi',
      backgroundColor: '#fdf8f0',
      elements: [
        element({
          yMm: 30, heightMm: 30,
          props: {
            text: 'Assalamu alaikum warahmatullahi wabarakatuh. Dengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami.',
            fontFamily: 'serif',
            fontSizeMm: 3.6,
            italic: true,
            color: '#292019',
            align: 'center',
            lineHeight: 1.5,
          },
        }),
        element({
          kind: 'gambar',
          xMm: 35, yMm: 80, widthMm: 50, heightMm: 50,
          props: { assetId: 'foto-1', frame: 'lingkaran', cropZoom: 1 },
        }),
      ],
    },
  ];
}

async function pageSizesMm(bytes: Uint8Array): Promise<{ widthMm: number; heightMm: number }[]> {
  const document = await PDFDocument.load(bytes);
  return document.getPages().map((page) => {
    const size = page.getSize();
    return { widthMm: ptToMm(size.width), heightMm: ptToMm(size.height) };
  });
}

async function contentText(bytes: Uint8Array): Promise<string> {
  const document = await PDFDocument.load(bytes);
  let text = '';
  for (const page of document.getPages()) {
    const contents = page.node.Contents();
    if (!contents) continue;
    const streams =
      contents instanceof PDFArray
        ? contents.asArray().map((ref) => document.context.lookup(ref))
        : [document.context.lookup(contents)];
    for (const stream of streams) {
      const decoded = decodePDFRawStream(stream as never).decode();
      text += Buffer.from(decoded).toString('latin1');
    }
  }
  return text;
}

const baseOptions = {
  paperWidthMm: 120,
  paperHeightMm: 180,
  bleed: false,
  cropMarks: false,
  assetsById: new Map([['foto-1', TINY_PNG]]),
};

describe('geometri ekspor', () => {
  it('ukuran halaman persis kertas tanpa bleed/tanda potong', () => {
    expect(exportPageSizeMm(120, 180, { bleed: false, cropMarks: false })).toEqual({
      widthMm: 120,
      heightMm: 180,
      marginMm: 0,
    });
  });

  it('bleed menambah 3 mm tiap sisi', () => {
    const size = exportPageSizeMm(120, 180, { bleed: true, cropMarks: false });
    expect(size.widthMm).toBe(126);
    expect(size.heightMm).toBe(186);
    expect(size.marginMm).toBe(3);
  });

  it('tanda potong: delapan garis di sudut tepi potong', () => {
    const size = exportPageSizeMm(120, 180, { bleed: true, cropMarks: true });
    expect(size.marginMm).toBe(8);
    const segments = cropMarkSegments(120, 180, size.marginMm);
    expect(segments).toHaveLength(8);
    // Garis mendatar atas sejajar tepi potong atas (y = margin).
    expect(segments.some((s) => s.y1Mm === 8 && s.y2Mm === 8)).toBe(true);
    // Semua garis berada di luar daerah undangan.
    for (const segment of segments) {
      const insideX = segment.x1Mm > 8 && segment.x1Mm < 128 && segment.x2Mm > 8 && segment.x2Mm < 128;
      const insideY = segment.y1Mm > 8 && segment.y1Mm < 188 && segment.y2Mm > 8 && segment.y2Mm < 188;
      expect(insideX && insideY).toBe(false);
    }
  });

  it('PNG 300 DPI: 120x180 mm menjadi 1417x2126 piksel', () => {
    expect(pngPixelSize(120, 180, 300)).toEqual({ width: 1417, height: 2126 });
    expect(pngPixelSize(148, 210, 300)).toEqual({ width: 1748, height: 2480 });
  });

  it('bungkus teks mengikuti lebar elemen dan Enter', () => {
    const measure = (value: string) => value.length * 2;
    expect(wrapTextLines('satu dua tiga', 18, measure)).toEqual(['satu dua', 'tiga']);
    expect(wrapTextLines('baris satu\n\nbaris tiga', 100, measure)).toEqual([
      'baris satu',
      '',
      'baris tiga',
    ]);
  });
});

describe('susun hemat kertas', () => {
  const sheet = (id: string) => SHEET_SIZES.find((item) => item.id === id)!;

  it('undangan 12x18 muat 4 di A3, 2 di A4 (diputar), 2 di F4 (diputar)', () => {
    const a3 = impositionLayout(120, 180, sheet('a3'));
    expect(a3.capacity).toBe(4);
    expect(a3.rotated).toBe(false);
    expect(a3.positions).toHaveLength(4);

    const a4 = impositionLayout(120, 180, sheet('a4'));
    expect(a4.capacity).toBe(2);
    expect(a4.rotated).toBe(true);

    const f4 = impositionLayout(120, 180, sheet('f4'));
    expect(f4.capacity).toBe(2);
    expect(f4.rotated).toBe(true);
  });

  it('semua salinan berada di dalam lembar dan jumlah bisa dibatasi', () => {
    const layout = impositionLayout(120, 180, sheet('a3'), 2);
    expect(layout.positions).toHaveLength(2);
    for (const pos of layout.positions) {
      expect(pos.xMm).toBeGreaterThanOrEqual(0);
      expect(pos.yMm).toBeGreaterThanOrEqual(0);
      expect(pos.xMm + layout.copyWidthMm).toBeLessThanOrEqual(297);
      expect(pos.yMm + layout.copyHeightMm).toBeLessThanOrEqual(420);
    }
    const over = impositionLayout(120, 180, sheet('a3'), 99);
    expect(over.positions).toHaveLength(4);
  });
});

describe('peringatan ekspor', () => {
  it('teks di luar area aman dan foto resolusi rendah diperingatkan', () => {
    const pages: ExportPageData[] = [
      {
        name: 'Sampul',
        backgroundColor: '#ffffff',
        elements: [
          element({
            xMm: 1, yMm: 10, widthMm: 60, heightMm: 10,
            props: { text: 'Terlalu ke tepi', fontFamily: 'serif', fontSizeMm: 4 },
          }),
          element({
            xMm: 12, yMm: 40, widthMm: 96, heightMm: 10,
            props: { text: 'Aman di tengah', fontFamily: 'serif', fontSizeMm: 4 },
          }),
          element({
            kind: 'gambar', xMm: 35, yMm: 80, widthMm: 50, heightMm: 50,
            props: { assetId: 'foto-kecil', frame: 'kotak' },
          }),
          element({
            kind: 'gambar', xMm: 35, yMm: 135, widthMm: 50, heightMm: 40,
            props: { assetId: 'foto-besar', frame: 'kotak' },
          }),
        ],
      },
    ];
    const warnings = exportWarnings(
      pages,
      120,
      180,
      new Map([
        ['foto-kecil', { width: 200, height: 200 }],
        ['foto-besar', { width: 2000, height: 1600 }],
      ]),
    );
    expect(warnings).toHaveLength(2);
    expect(warnings[0]!.message).toContain('area aman');
    expect(warnings[1]!.message).toContain('resolusinya rendah');
  });
});

describe('PDF undangan', () => {
  it('ukuran halaman PDF persis kertas, semua halaman dan halaman tertentu', async () => {
    const bytes = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      fontBytes: fontBytes(),
    });
    const sizes = await pageSizesMm(bytes);
    expect(sizes).toHaveLength(2);
    for (const size of sizes) {
      expect(size.widthMm).toBeCloseTo(120, 1);
      expect(size.heightMm).toBeCloseTo(180, 1);
    }

    const onePage = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      pageIndexes: [1],
      fontBytes: fontBytes(),
    });
    expect(await pageSizesMm(onePage)).toHaveLength(1);
  });

  it('bleed dan tanda potong memperbesar halaman sesuai hitungan', async () => {
    const bleedBytes = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      bleed: true,
      fontBytes: fontBytes(),
    });
    const bleedSize = (await pageSizesMm(bleedBytes))[0]!;
    expect(bleedSize.widthMm).toBeCloseTo(126, 1);
    expect(bleedSize.heightMm).toBeCloseTo(186, 1);

    const marksBytes = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      bleed: true,
      cropMarks: true,
      fontBytes: fontBytes(),
    });
    const marksSize = (await pageSizesMm(marksBytes))[0]!;
    expect(marksSize.widthMm).toBeCloseTo(136, 1);
    expect(marksSize.heightMm).toBeCloseTo(196, 1);
    // Garis tanda potong menambah operasi garis (l) di isi PDF.
    const withMarks = await contentText(marksBytes);
    const withoutMarks = await contentText(bleedBytes);
    const countLines = (text: string) => (text.match(/ l\n/g) ?? []).length;
    expect(countLines(withMarks)).toBeGreaterThan(countLines(withoutMarks));
  });

  it('font tersemat terbukti dari nama font di isi PDF', async () => {
    const bytes = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      fontBytes: fontBytes(),
    });
    const raw = Buffer.from(bytes).toString('latin1');
    expect(raw).toContain('PlayfairDisplay');
    expect(raw).toContain('GreatVibes');
    expect(raw).toContain('Inter');
    expect(raw).toContain('/FontFile2');
  });

  it('font script baru (Allura) tersemat di PDF', async () => {
    const pages: ExportPageData[] = [
      {
        name: 'Sampul',
        backgroundColor: '#fdf8f0',
        elements: [
          element({
            yMm: 78, heightMm: 18,
            props: {
              text: 'Andi & Sari',
              fontFamily: 'allura',
              fontSizeMm: 13,
              color: '#5d3a1e',
              align: 'center',
              lineHeight: 1.35,
            },
          }),
        ],
      },
    ];
    const bytes = await generateInvitationPdf(pages, {
      ...baseOptions,
      fontBytes: fontBytes(),
    });
    const raw = Buffer.from(bytes).toString('latin1');
    expect(raw).toContain('Allura');
    expect(raw).toContain('/FontFile2');
  });

  it('teks elemen digambar sebagai teks vektor (operator Tj), bukan gambar', async () => {
    const bytes = await generateInvitationPdf(samplePages(), {
      ...baseOptions,
      fontBytes: fontBytes(),
    });
    const content = await contentText(bytes);
    const textOps = content.match(/ Tj/g) ?? [];
    // Judul berjarak huruf digambar per huruf + nama + tanggal + isi.
    expect(textOps.length).toBeGreaterThan(10);
    expect(content).toMatch(/(^|\n)BT\n/);
  });
});

describe('PDF susun hemat kertas', () => {
  it('ukuran lembar persis A3 dan A4, satu lembar per halaman desain', async () => {
    const a3 = SHEET_SIZES.find((item) => item.id === 'a3')!;
    const bytes = await generateImpositionPdf(samplePages(), {
      paperWidthMm: 120,
      paperHeightMm: 180,
      sheet: a3,
      fontBytes: fontBytes(),
      assetsById: baseOptions.assetsById,
    });
    const sizes = await pageSizesMm(bytes);
    expect(sizes).toHaveLength(2);
    for (const size of sizes) {
      expect(size.widthMm).toBeCloseTo(297, 1);
      expect(size.heightMm).toBeCloseTo(420, 1);
    }
    // Garis potong mengelilingi 4 salinan: banyak operasi garis.
    const content = await contentText(bytes);
    expect((content.match(/ l\n/g) ?? []).length).toBeGreaterThan(16);

    const a4 = SHEET_SIZES.find((item) => item.id === 'a4')!;
    const a4Bytes = await generateImpositionPdf(samplePages().slice(0, 1), {
      paperWidthMm: 120,
      paperHeightMm: 180,
      sheet: a4,
      copies: 2,
      fontBytes: fontBytes(),
      assetsById: baseOptions.assetsById,
    });
    const a4Sizes = await pageSizesMm(a4Bytes);
    expect(a4Sizes).toHaveLength(1);
    expect(a4Sizes[0]!.widthMm).toBeCloseTo(210, 1);
    expect(a4Sizes[0]!.heightMm).toBeCloseTo(297, 1);
  });
});
