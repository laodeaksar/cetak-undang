import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { defaultLabelSettings } from '@/domain/label';
import type { Guest, PageElement } from '@/domain/project';
import {
  formatDateTimeSafe,
  hasDangerousKeys,
  isSafeStorageId,
  safeHexColor,
  safeHttpUrl,
  safeMediaUrl,
  safePositiveMm,
} from '@/domain/safety';
import { generateInvitationPdf, type ExportPageData } from '@/export/pdf';
import { normalizeTextForPdf } from '@/export/textSanitize';
import { labelsPerSheet, paginateLabels, sheetCount } from '@/label/geometry';
import {
  MAX_IMPORT_BYTES,
  parseExcelTable,
  validateImportFileSize,
} from '@/label/importGuests';
import { generateLabelPdf } from '@/label/pdf';
import { parseBackup } from '@/storage/backup';

function sampleFontBytes(): Map<string, Uint8Array> {
  return new Map([
    [
      'serif-0-0',
      new Uint8Array(
        readFileSync(
          path.join(process.cwd(), 'src/assets/fonts/playfair-display-latin-400-normal.ttf'),
        ),
      ),
    ],
    [
      'sans-0-0',
      new Uint8Array(
        readFileSync(path.join(process.cwd(), 'src/assets/fonts/inter-latin-400-normal.ttf')),
      ),
    ],
  ]);
}

describe('keamanan tautan, media, warna, dan identitas berkas', () => {
  it('hanya mengizinkan tautan http dan https untuk peta', () => {
    expect(safeHttpUrl('https://maps.google.com/?q=-6.2,106.8')).toBe(
      'https://maps.google.com/?q=-6.2,106.8',
    );
    expect(safeHttpUrl('http://contoh.id/peta')).toBe('http://contoh.id/peta');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('  JaVaScRiPt:alert(1)  ')).toBeNull();
    expect(safeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHttpUrl('vbscript:msgbox(1)')).toBeNull();
    expect(safeHttpUrl('bukan tautan')).toBeNull();
  });

  it('menyaring sumber gambar dan audio dari SVG, HTML, dan skrip', () => {
    expect(safeMediaUrl('https://contoh.id/foto.jpg', 'image')).toBe(
      'https://contoh.id/foto.jpg',
    );
    expect(safeMediaUrl('data:image/png;base64,iVBORw0KGgo=', 'image')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    );
    expect(safeMediaUrl('data:image/svg+xml,<svg onload=alert(1)>', 'image')).toBeNull();
    expect(safeMediaUrl('data:text/html,<h1>x</h1>', 'image')).toBeNull();
    expect(safeMediaUrl('javascript:alert(1)', 'image')).toBeNull();

    expect(safeMediaUrl('data:audio/mpeg;base64,SUQz', 'audio')).toBe(
      'data:audio/mpeg;base64,SUQz',
    );
    expect(safeMediaUrl('data:image/png;base64,iVBORw0KGgo=', 'audio')).toBeNull();
    expect(safeMediaUrl('data:text/html,<script>1</script>', 'audio')).toBeNull();
  });

  it('memvalidasi warna hex, id berkas penyimpanan, tanggal, dan angka mm', () => {
    expect(safeHexColor('#7c4a2d')).toBe('#7c4a2d');
    expect(safeHexColor('#fff')).toBe('#fff');
    expect(safeHexColor('red; background:url(x)', '#7c4a2d')).toBe('#7c4a2d');

    expect(isSafeStorageId('aset_01-ab')).toBe(true);
    expect(isSafeStorageId('../rahasia')).toBe(false);
    expect(isSafeStorageId('a/b')).toBe(false);
    expect(isSafeStorageId('')).toBe(false);

    expect(formatDateTimeSafe('tanggal-rusak', 'tidak diketahui')).toBe('tidak diketahui');
    expect(formatDateTimeSafe('2027-02-14T08:00:00.000Z')).toContain('2027');

    expect(safePositiveMm(165, 100)).toBe(165);
    expect(safePositiveMm(0, 100)).toBe(100);
    expect(safePositiveMm(-5, 100)).toBe(100);
    expect(safePositiveMm(Number.NaN, 100)).toBe(100);
  });

  it('mendeteksi kunci objek berbahaya pada JSON', () => {
    const malicious = JSON.parse('{"a":{"__proto__":{"polluted":true}}}') as unknown;
    expect(hasDangerousKeys(malicious)).toBe(true);
    expect(hasDangerousKeys({ normal: [1, 2, { nama: 'Andi' }] })).toBe(false);
  });
});

describe('validasi ketat berkas cadangan', () => {
  function validBackupBase() {
    return {
      app: 'cetakundang',
      formatVersion: 1,
      exportedAt: '2027-01-01T00:00:00.000Z',
      data: {
        projects: [
          {
            id: 'p1',
            name: 'Pernikahan Contoh',
            eventType: 'pernikahan',
            paper: { id: '12x18', label: '12x18', widthMm: 120, heightMm: 180 },
            theme: { primaryColor: '#7c4a2d', fontPair: 'klasik' },
            eventData: {},
            createdAt: '2027-01-01T00:00:00.000Z',
            updatedAt: '2027-01-01T00:00:00.000Z',
          },
        ],
        pages: [],
        elements: [],
        guests: [],
        labelSettings: [],
        printerProfiles: [],
        assets: [],
        meta: [],
      },
    };
  }

  it('tetap menerima cadangan lama v1 tanpa tabel digital', () => {
    const parsed = parseBackup(JSON.stringify(validBackupBase()));
    expect(parsed.data.projects).toHaveLength(1);
    expect(parsed.data.digitalSettings).toEqual([]);
    expect(parsed.data.digitalResponses).toEqual([]);
  });

  it('menolak cadangan dengan kunci berbahaya, ukuran elemen nol/negatif, dan aset berbahaya', () => {
    const withProto = '{"app":"cetakundang","formatVersion":1,"exportedAt":"2027-01-01T00:00:00.000Z","data":{"__proto__":{"x":1},"projects":[]}}';
    expect(() => parseBackup(withProto)).toThrow('struktur kunci yang tidak diizinkan');

    const badElement = validBackupBase();
    badElement.data.elements = [
      {
        id: 'e1',
        pageId: 'pg1',
        kind: 'teks',
        xMm: 10,
        yMm: 10,
        widthMm: 0,
        heightMm: 10,
        rotation: 0,
        layer: 1,
        locked: false,
        props: {},
      } as never,
    ];
    expect(() => parseBackup(JSON.stringify(badElement))).toThrow(
      'ukuran atau posisi milimeter elemen tidak valid',
    );

    const badAssetUrl = validBackupBase();
    badAssetUrl.data.assets = [
      {
        id: 'aset1',
        projectId: 'p1',
        name: 'jahat.svg',
        dataUrl: 'data:image/svg+xml,<svg onload=alert(1)>',
        createdAt: '2027-01-01T00:00:00.000Z',
      } as never,
    ];
    expect(() => parseBackup(JSON.stringify(badAssetUrl))).toThrow(
      'format berkas media yang tidak aman',
    );

    const badAssetId = validBackupBase();
    badAssetId.data.assets = [
      {
        id: '../escape',
        projectId: 'p1',
        name: 'foto.png',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        createdAt: '2027-01-01T00:00:00.000Z',
      } as never,
    ];
    expect(() => parseBackup(JSON.stringify(badAssetId))).toThrow(
      'identitas berkas yang tidak aman',
    );
  });
});

describe('ketahanan geometri label, PDF teks WhatsApp/emoji, dan batas impor Excel', () => {
  it('paginateLabels dan sheetCount tidak pernah macet walau kolom atau baris 0', () => {
    const brokenGeometry = {
      ...defaultLabelSettings().geometry,
      columns: 0,
      rows: 0,
    };
    expect(labelsPerSheet(brokenGeometry)).toBe(1);
    expect(sheetCount(5, brokenGeometry, 0)).toBe(5);
    const sheets = paginateLabels(['A', 'B', 'C'], brokenGeometry, 0);
    expect(sheets).toHaveLength(3);
  });

  it('PDF label dan PDF undangan aman untuk teks dengan emoji dan karakter tak terlihat dari WhatsApp', async () => {
    expect(normalizeTextForPdf('Bapak\u200B Andi — ‘Sari’')).toBe("Bapak Andi - 'Sari'");

    const settings = defaultLabelSettings();
    const guests: Guest[] = [
      {
        id: 'g1',
        projectId: 'p1',
        name: 'Bapak\u200B Budi ❤️ & Keluarga 🎉',
        greeting: 'Yth. Bapak/Ibu',
        address: 'Jl. Melati No. 5 — “Depan Masjid”',
        order: 1,
        printed: false,
        linkCode: 'budi-1',
      },
    ];
    const labelPdfBytes = await generateLabelPdf(guests, settings);
    const labelDoc = await PDFDocument.load(labelPdfBytes);
    expect(labelDoc.getPageCount()).toBe(1);

    const element: PageElement = {
      id: 'el-emoji',
      pageId: 'pg-1',
      kind: 'teks',
      xMm: 10,
      yMm: 20,
      widthMm: 100,
      heightMm: 20,
      rotation: 0,
      layer: 1,
      locked: false,
      props: {
        text: 'Andi ❤️ Sari\u200B — “Bahagia Selalu” 🎉',
        fontFamily: 'serif',
        fontSizeMm: 5,
        color: '#292019',
        align: 'center',
        lineHeight: 1.35,
      },
    };
    const pages: ExportPageData[] = [
      { name: 'Sampul', backgroundColor: '#ffffff', elements: [element] },
    ];
    const invitePdfBytes = await generateInvitationPdf(pages, {
      paperWidthMm: 120,
      paperHeightMm: 180,
      bleed: false,
      cropMarks: false,
      fontBytes: sampleFontBytes(),
      assetsById: new Map(),
    });
    const inviteDoc = await PDFDocument.load(invitePdfBytes);
    expect(inviteDoc.getPageCount()).toBe(1);
  });

  it('menolak file impor tamu yang melebihi batas 5 MB', async () => {
    expect(() => validateImportFileSize(MAX_IMPORT_BYTES + 1)).toThrow('maksimal 5 MB');
    const oversized = new ArrayBuffer(MAX_IMPORT_BYTES + 16);
    await expect(parseExcelTable(oversized)).rejects.toThrow('maksimal 5 MB');
  });
});
