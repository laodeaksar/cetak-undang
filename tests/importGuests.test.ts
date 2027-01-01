import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  findDuplicateNames,
  guestsFromTable,
  guessColumnMapping,
  parseCsvTable,
  parseExcelTable,
  parsePastedGuests,
  previewImport,
} from '@/label/importGuests';

describe('impor tamu', () => {
  it('tempel daftar: satu baris satu tamu, alamat dipisah |', () => {
    const guests = parsePastedGuests(
      'Bapak Andi Saputra | Jalan Melati 12\n\nIbu Sari Wulandari\nKeluarga Besar H. Ahmad |  ',
    );
    expect(guests).toEqual([
      { name: 'Bapak Andi Saputra', greeting: '', address: 'Jalan Melati 12' },
      { name: 'Ibu Sari Wulandari', greeting: '', address: '' },
      { name: 'Keluarga Besar H. Ahmad', greeting: '', address: '' },
    ]);
  });

  it('CSV dengan koma di dalam tanda kutip dan pemetaan kolom', () => {
    const table = parseCsvTable(
      'Nama Tamu,Alamat,Sapaan\n"Bapak Andi, S.T.","Jalan Melati 12, Banjarmasin",Bapak\nIbu Sari,,Ibu\n',
    );
    expect(table.headers).toEqual(['Nama Tamu', 'Alamat', 'Sapaan']);
    const mapping = guessColumnMapping(table.headers);
    expect(mapping).toEqual({ nameColumn: 0, addressColumn: 1, greetingColumn: 2 });
    const guests = guestsFromTable(table, mapping);
    expect(guests[0]!.name).toBe('Bapak Andi, S.T.');
    expect(guests[0]!.address).toBe('Jalan Melati 12, Banjarmasin');
    expect(guests[1]!.greeting).toBe('Ibu');
  });

  it('CSV titik koma juga terbaca', () => {
    const table = parseCsvTable('Nama;Keterangan\nBapak Andi;Di tempat\n');
    expect(table.rows).toEqual([['Bapak Andi', 'Di tempat']]);
  });

  it('Excel .xlsx terbaca dan terpetakan', async () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Nama', 'Alamat'],
      ['Bapak Andi Saputra', 'Jalan Melati 12'],
      ['Ibu Sari Wulandari', ''],
      ['', 'Baris tanpa nama dibuang'],
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Tamu');
    const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const table = await parseExcelTable(data);
    const guests = guestsFromTable(table, guessColumnMapping(table.headers));
    expect(guests.map((guest) => guest.name)).toEqual([
      'Bapak Andi Saputra',
      'Ibu Sari Wulandari',
    ]);
    expect(guests[0]!.address).toBe('Jalan Melati 12');
  });

  it('pratinjau menghitung baris kosong dan nama ganda', () => {
    const imported = parsePastedGuests('Bapak Andi\nIbu Sari\nbapak andi\nBapak Budi');
    const preview = previewImport(imported, ['Bapak Budi'], 5);
    expect(preview.guests).toHaveLength(4);
    expect(preview.emptyRows).toBe(1);
    expect(preview.duplicateNames).toEqual(['bapak andi', 'Bapak Budi']);
  });

  it('nama ganda di daftar yang ada terdeteksi tanpa peduli huruf besar', () => {
    expect(findDuplicateNames(['Bapak Andi', 'Ibu Sari', 'bapak  andi'])).toEqual([
      'Bapak Andi',
    ]);
    expect(findDuplicateNames(['Bapak Andi', 'Ibu Sari'])).toEqual([]);
  });
});
