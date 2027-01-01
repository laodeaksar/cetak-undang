import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  LABEL_PRESETS,
  defaultLabelSettings,
  presetGeometry,
  validateGeometry,
} from '@/domain/label';
import {
  labelPosition,
  labelsPerSheet,
  mmToPt,
  paginateLabels,
  sheetCount,
} from '@/label/geometry';
import { layoutLabelText, type MeasureText } from '@/label/layout';
import { generateCalibrationPdf, generateLabelPdf } from '@/label/pdf';
import { exportBackup, importBackup, parseBackup } from '@/storage/backup';
import { CetakUndangDb } from '@/storage/db';
import { addGuests, listGuests, markGuestsPrinted } from '@/storage/guests';
import {
  getLabelSettings,
  listPrinterProfiles,
  saveLabelSettings,
  savePrinterProfile,
} from '@/storage/labels';
import { createProject } from '@/storage/projects';
import { PAPER_PRESETS } from '@/domain/project';
import type { Guest } from '@/domain/project';

// Pengukur sederhana yang sebanding dengan ukuran huruf untuk uji logika.
const measure: MeasureText = (text, fontSizePt, bold) =>
  text.length * fontSizePt * (bold ? 0.19 : 0.17);

function guest(name: string, address = ''): Guest {
  return {
    id: name,
    projectId: 'p1',
    name,
    greeting: '',
    address,
    order: 0,
    printed: false,
    linkCode: name,
  };
}

describe('geometri label', () => {
  it('preset sesuai ukuran dan isi per lembar', () => {
    const expected: Record<string, [number, number, number]> = {
      '103': [64, 32, 12],
      '121': [75, 38, 10],
      '127': [70, 35, 10],
      '104': [75, 24, 16],
    };
    for (const preset of LABEL_PRESETS) {
      const [width, height, perSheet] = expected[preset.presetId]!;
      expect(preset.geometry.labelWidthMm).toBe(width);
      expect(preset.geometry.labelHeightMm).toBe(height);
      expect(labelsPerSheet(preset.geometry)).toBe(perSheet);
      expect(validateGeometry(preset.geometry)).toBeNull();
    }
  });

  it('posisi label dihitung dari margin, kolom/baris, dan jarak', () => {
    const geometry = presetGeometry('103');
    const first = labelPosition(geometry, 0);
    expect(first.xMm).toBe(16);
    expect(first.yMm).toBe(6);
    const second = labelPosition(geometry, 1);
    expect(second.column).toBe(1);
    expect(second.xMm).toBe(16 + 64 + 5);
    const third = labelPosition(geometry, 2);
    expect(third.row).toBe(1);
    expect(third.yMm).toBeCloseTo(6 + 32 + 1.2);
  });

  it('koreksi kalibrasi menggeser semua posisi', () => {
    const geometry = presetGeometry('121');
    const plain = labelPosition(geometry, 3);
    const shifted = labelPosition(geometry, 3, {
      correctionXMm: -1.5,
      correctionYMm: 2,
    });
    expect(shifted.xMm).toBeCloseTo(plain.xMm - 1.5);
    expect(shifted.yMm).toBeCloseTo(plain.yMm + 2);
  });

  it('ukuran bebas yang tidak muat ditolak', () => {
    const geometry = { ...presetGeometry('103'), columns: 4 };
    expect(validateGeometry(geometry)).toContain('tidak muat');
  });

  it('posisi mulai menggeser label pertama dan menambah lembar', () => {
    const geometry = presetGeometry('103'); // 12 per lembar
    const items = Array.from({ length: 12 }, (_, index) => index);
    const sheets = paginateLabels(items, geometry, 5);
    expect(sheets).toHaveLength(2);
    expect(sheets[0]!.labels[0]!.position.index).toBe(5);
    expect(sheets[0]!.labels).toHaveLength(7);
    expect(sheets[1]!.labels).toHaveLength(5);
    expect(sheets[1]!.labels[0]!.item).toBe(7);
    expect(sheetCount(12, geometry, 5)).toBe(2);
    expect(sheetCount(0, geometry)).toBe(0);
  });

  it('urutan daftar adalah urutan cetak', () => {
    const geometry = presetGeometry('121');
    const names = ['Citra', 'Andi', 'Budi'];
    const sheets = paginateLabels(names, geometry);
    expect(sheets[0]!.labels.map((placed) => placed.item)).toEqual(names);
  });
});

describe('tata letak teks label', () => {
  it('nama pendek muat pada ukuran penuh', () => {
    const settings = defaultLabelSettings();
    const layout = layoutLabelText(guest('Bapak Andi'), settings.appearance, settings.geometry, measure);
    expect(layout.fits).toBe(true);
    expect(layout.scale).toBe(1);
    expect(layout.lines.map((line) => line.text)).toContain('di Tempat');
  });

  it('nama panjang mengecil sampai muat', () => {
    const settings = defaultLabelSettings();
    const layout = layoutLabelText(
      guest('Bapak Haji Muhammad Syarifuddin Al Banjari Beserta Keluarga'),
      settings.appearance,
      settings.geometry,
      measure,
    );
    expect(layout.fits).toBe(true);
    expect(layout.scale).toBeLessThan(1);
  });

  it('teks yang tetap tidak muat ditandai tidak muat', () => {
    const settings = defaultLabelSettings();
    settings.geometry = { ...settings.geometry, labelWidthMm: 30, labelHeightMm: 18 };
    const layout = layoutLabelText(
      guest(
        'Bapak Haji Muhammad Syarifuddin Al Banjari Beserta Seluruh Keluarga Besar',
        'Jalan Pangeran Antasari Nomor 123 RT 05 RW 02 Kelurahan Antasan Besar Banjarmasin',
      ),
      settings.appearance,
      settings.geometry,
      measure,
    );
    expect(layout.fits).toBe(false);
  });
});

describe('PDF label', () => {
  it('ukuran halaman persis lembar dan jumlah lembar benar', async () => {
    const settings = defaultLabelSettings();
    const guests = Array.from({ length: 13 }, (_, index) => guest(`Tamu ${index + 1}`));
    const bytes = await generateLabelPdf(guests, settings);
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(2); // 12 + 1 pada preset 103
    const page = document.getPage(0);
    expect(page.getWidth()).toBeCloseTo(mmToPt(165), 1);
    expect(page.getHeight()).toBeCloseTo(mmToPt(210), 1);
  });

  it('pilihan lembar tertentu hanya membuat lembar itu', async () => {
    const settings = defaultLabelSettings();
    const guests = Array.from({ length: 25 }, (_, index) => guest(`Tamu ${index + 1}`));
    const bytes = await generateLabelPdf(guests, settings, { sheetIndexes: [2] });
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
  });

  it('lembar uji kalibrasi satu halaman seukuran lembar', async () => {
    const settings = defaultLabelSettings();
    settings.geometry = presetGeometry('121');
    const bytes = await generateCalibrationPdf(settings, {
      correctionXMm: 1,
      correctionYMm: -1,
    });
    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(1);
    expect(document.getPage(0).getWidth()).toBeCloseTo(mmToPt(165), 1);
  });
});

describe('tamu, pengaturan label, profil, dan cadangan', () => {
  let database: CetakUndangDb;
  let restored: CetakUndangDb;

  beforeEach(() => {
    database = new CetakUndangDb(`uji-label-${crypto.randomUUID()}`);
    restored = new CetakUndangDb(`uji-label-pulih-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    await database.delete();
    await restored.delete();
  });

  it('tamu tersimpan berurutan dan bisa ditandai dicetak', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    await addGuests(database, project.id, [
      { name: 'Citra', greeting: '', address: '' },
      { name: 'Andi', greeting: '', address: 'Jalan Melati 12' },
    ]);
    const guests = await listGuests(database, project.id);
    expect(guests.map((item) => item.name)).toEqual(['Citra', 'Andi']);
    await markGuestsPrinted(database, [guests[0]!.id]);
    const after = await listGuests(database, project.id);
    expect(after[0]!.printed).toBe(true);
    expect(after[1]!.printed).toBe(false);
  });

  it('cadangan memuat tamu, pengaturan label, dan profil printer', async () => {
    const project = await createProject(database, {
      name: 'Khitanan Budi',
      eventType: 'khitanan',
      paper: PAPER_PRESETS[0]!,
    });
    await addGuests(database, project.id, [
      { name: 'Bapak Andi', greeting: '', address: 'Jalan Melati 12' },
    ]);
    const settings = defaultLabelSettings();
    settings.geometry = presetGeometry('121');
    settings.appearance.openingText = 'Kepada Yang Terhormat';
    await saveLabelSettings(database, project.id, settings);
    await savePrinterProfile(database, {
      name: 'Epson ruang kerja',
      correctionXMm: -1.2,
      correctionYMm: 0.8,
      lastPresetId: '121',
    });

    const backup = await exportBackup(database);
    await importBackup(restored, parseBackup(JSON.stringify(backup)));

    const guests = await listGuests(restored, project.id);
    expect(guests).toHaveLength(1);
    expect(guests[0]!.address).toBe('Jalan Melati 12');
    const restoredSettings = await getLabelSettings(restored, project.id);
    expect(restoredSettings.geometry.presetId).toBe('121');
    expect(restoredSettings.appearance.openingText).toBe('Kepada Yang Terhormat');
    const profiles = await listPrinterProfiles(restored);
    expect(profiles).toHaveLength(1);
    expect(profiles[0]!.correctionXMm).toBe(-1.2);
  });
});
