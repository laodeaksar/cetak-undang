/** Membaca daftar tamu dari tempel teks, CSV, dan Excel. */

export interface ImportedGuest {
  name: string;
  greeting: string;
  address: string;
}

export interface GuestTable {
  headers: string[];
  rows: string[][];
}

export function normalizeGuestName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id');
}

/** Tempel daftar: satu baris satu tamu, alamat dipisah tanda |. */
export function parsePastedGuests(text: string): ImportedGuest[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [namePart, ...rest] = line.split('|');
      return {
        name: (namePart ?? '').trim(),
        greeting: '',
        address: rest.join('|').trim(),
      };
    })
    .filter((guest) => guest.name);
}

/** Parser CSV sederhana yang menghormati tanda kutip dan koma di dalam kutip. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',' || char === ';') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((item) => item.some((value) => value.trim() !== ''));
}

export function tableFromRows(rows: string[][]): GuestTable {
  if (rows.length === 0) return { headers: [], rows: [] };
  const width = Math.max(...rows.map((row) => row.length));
  const headers = Array.from({ length: width }, (_, index) => {
    const header = (rows[0]?.[index] ?? '').trim();
    return header || `Kolom ${index + 1}`;
  });
  return { headers, rows: rows.slice(1) };
}

export function parseCsvTable(text: string): GuestTable {
  return tableFromRows(parseCsv(text));
}

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export function validateImportFileSize(byteLength: number): void {
  if (byteLength > MAX_IMPORT_BYTES) {
    throw new Error(
      'Ukuran file tamu terlalu besar (maksimal 5 MB). Bagi daftar tamu menjadi beberapa file yang lebih kecil.',
    );
  }
}

/** Baca file Excel .xlsx (lembar pertama) menjadi tabel untuk pemetaan kolom. */
export async function parseExcelTable(data: ArrayBuffer): Promise<GuestTable> {
  validateImportFileSize(data.byteLength);
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(data, {
    type: 'array',
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
  });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { headers: [], rows: [] };
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return { headers: [], rows: [] };
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  return tableFromRows(
    rows.map((row) => row.map((cell) => String(cell ?? '').trim())),
  );
}

export interface ColumnMapping {
  nameColumn: number;
  addressColumn: number | null;
  greetingColumn: number | null;
}

/** Tebak pemetaan kolom dari nama header; pengguna tetap bisa mengubahnya. */
export function guessColumnMapping(headers: string[]): ColumnMapping {
  const find = (keywords: string[]) =>
    headers.findIndex((header) =>
      keywords.some((keyword) => header.toLocaleLowerCase('id').includes(keyword)),
    );
  const nameColumn = find(['nama', 'tamu', 'name']);
  const addressColumn = find(['alamat', 'keterangan', 'address', 'tempat']);
  const greetingColumn = find(['sapaan', 'gelar', 'panggilan']);
  return {
    nameColumn: nameColumn >= 0 ? nameColumn : 0,
    addressColumn: addressColumn >= 0 ? addressColumn : null,
    greetingColumn: greetingColumn >= 0 ? greetingColumn : null,
  };
}

export function guestsFromTable(table: GuestTable, mapping: ColumnMapping): ImportedGuest[] {
  return table.rows
    .map((row) => ({
      name: (row[mapping.nameColumn] ?? '').trim(),
      greeting:
        mapping.greetingColumn === null ? '' : (row[mapping.greetingColumn] ?? '').trim(),
      address:
        mapping.addressColumn === null ? '' : (row[mapping.addressColumn] ?? '').trim(),
    }))
    .filter((guest) => guest.name);
}

export interface ImportPreview {
  guests: ImportedGuest[];
  totalRows: number;
  emptyRows: number;
  /** Nama yang sudah ada di daftar atau ganda di dalam impor itu sendiri. */
  duplicateNames: string[];
}

export function previewImport(
  guests: ImportedGuest[],
  existingNames: string[],
  totalRows?: number,
): ImportPreview {
  const seen = new Set(existingNames.map(normalizeGuestName));
  const duplicateNames: string[] = [];
  for (const guest of guests) {
    const key = normalizeGuestName(guest.name);
    if (seen.has(key)) {
      if (!duplicateNames.some((name) => normalizeGuestName(name) === key)) {
        duplicateNames.push(guest.name);
      }
    } else {
      seen.add(key);
    }
  }
  return {
    guests,
    totalRows: totalRows ?? guests.length,
    emptyRows: Math.max(0, (totalRows ?? guests.length) - guests.length),
    duplicateNames,
  };
}

/** Nama ganda di dalam daftar tamu yang ada, untuk peringatan sebelum cetak. */
export function findDuplicateNames(names: string[]): string[] {
  const seen = new Map<string, string>();
  const duplicates: string[] = [];
  for (const name of names) {
    const key = normalizeGuestName(name);
    if (!key) continue;
    if (seen.has(key)) {
      if (!duplicates.some((item) => normalizeGuestName(item) === key)) {
        duplicates.push(seen.get(key) ?? name);
      }
    } else {
      seen.set(key, name);
    }
  }
  return duplicates;
}
