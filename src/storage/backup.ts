import { isEventType, type Project } from '@/domain/project';
import { setMeta, type CetakUndangDb } from './db';

export const BACKUP_FORMAT_VERSION = 1;
export const LAST_BACKUP_META_KEY = 'lastBackupAt';
export const BACKUP_REMINDER_DISMISSED_META_KEY = 'backupReminderDismissedAt';

const TABLE_NAMES = [
  'projects',
  'pages',
  'elements',
  'guests',
  'labelSettings',
  'printerProfiles',
  'assets',
  'digitalSettings',
  'digitalResponses',
  'meta',
] as const;

export type BackupTableName = (typeof TABLE_NAMES)[number];

export interface BackupFile {
  app: 'cetakundang';
  formatVersion: number;
  exportedAt: string;
  data: Record<BackupTableName, unknown[]>;
}

export interface BackupSummary {
  exportedAt: string;
  projectCount: number;
  guestCount: number;
}

export async function exportBackup(
  database: CetakUndangDb,
  now = new Date(),
): Promise<BackupFile> {
  const data = {} as Record<BackupTableName, unknown[]>;
  for (const table of TABLE_NAMES) {
    data[table] = await database.table(table).toArray();
  }
  const backup: BackupFile = {
    app: 'cetakundang',
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    data,
  };
  await setMeta(database, LAST_BACKUP_META_KEY, backup.exportedAt);
  return backup;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateProjectRow(row: unknown, index: number): asserts row is Project {
  const where = `Proyek ke-${index + 1}`;
  if (!isRecord(row)) throw new Error(`${where} pada file cadangan tidak valid.`);
  if (typeof row.id !== 'string' || !row.id) throw new Error(`${where} tidak punya id.`);
  if (typeof row.name !== 'string' || !row.name.trim()) {
    throw new Error(`${where} tidak punya nama.`);
  }
  if (!isEventType(row.eventType)) {
    throw new Error(`${where} jenis acaranya tidak dikenal.`);
  }
  if (!isRecord(row.paper)) throw new Error(`${where} ukuran kertasnya tidak valid.`);
  if (
    typeof row.paper.widthMm !== 'number' ||
    typeof row.paper.heightMm !== 'number' ||
    !(row.paper.widthMm > 0) ||
    !(row.paper.heightMm > 0)
  ) {
    throw new Error(`${where} ukuran kertasnya tidak valid.`);
  }
  if (typeof row.createdAt !== 'string' || typeof row.updatedAt !== 'string') {
    throw new Error(`${where} tanggal buat/ubahnya tidak valid.`);
  }
}

/** Validasi isi file cadangan. Melempar Error berbahasa sederhana bila rusak. */
export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('File ini bukan file cadangan CetakUndang yang valid (bukan JSON).');
  }
  if (!isRecord(parsed)) throw new Error('File cadangan tidak valid.');
  if (parsed.app !== 'cetakundang') {
    throw new Error('File ini bukan file cadangan CetakUndang.');
  }
  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error(
      `Versi format cadangan (${String(parsed.formatVersion)}) tidak didukung aplikasi ini.`,
    );
  }
  if (typeof parsed.exportedAt !== 'string') {
    throw new Error('File cadangan tidak punya tanggal ekspor.');
  }
  if (!isRecord(parsed.data)) throw new Error('File cadangan tidak punya data.');

  const data = {} as Record<BackupTableName, unknown[]>;
  for (const table of TABLE_NAMES) {
    const rows = parsed.data[table];
    if (rows === undefined) {
      data[table] = [];
      continue;
    }
    if (!Array.isArray(rows)) {
      throw new Error(`Data "${table}" pada file cadangan tidak valid.`);
    }
    data[table] = rows;
  }

  const seenIds = new Set<string>();
  data.projects.forEach((row, index) => {
    validateProjectRow(row, index);
    if (seenIds.has(row.id)) throw new Error('File cadangan punya proyek dengan id ganda.');
    seenIds.add(row.id);
  });

  return {
    app: 'cetakundang',
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: parsed.exportedAt,
    data,
  };
}

export function summarizeBackup(backup: BackupFile): BackupSummary {
  return {
    exportedAt: backup.exportedAt,
    projectCount: backup.data.projects.length,
    guestCount: backup.data.guests.length,
  };
}

/**
 * Pulihkan cadangan: seluruh data lokal diganti isi file.
 * Pemanggil wajib memperingatkan pengguna soal penimpaan sebelum memanggil ini.
 */
export async function importBackup(
  database: CetakUndangDb,
  backup: BackupFile,
): Promise<void> {
  const tables = TABLE_NAMES.map((name) => database.table(name));
  await database.transaction('rw', tables, async () => {
    for (const table of TABLE_NAMES) {
      await database.table(table).clear();
    }
    for (const table of TABLE_NAMES) {
      const rows = backup.data[table];
      if (rows.length > 0) {
        await database.table(table).bulkAdd(rows as never[]);
      }
    }
  });
}

/** Perlu pengingat cadangan? Belum pernah cadangan / lebih dari 7 hari, dan belum ditutup baru-baru ini. */
export function shouldRemindBackup(input: {
  projectCount: number;
  lastBackupAt: string | null;
  reminderDismissedAt: string | null;
  now?: Date;
}): boolean {
  if (input.projectCount === 0) return false;
  const now = input.now ?? new Date();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const dismissedRecently =
    input.reminderDismissedAt !== null &&
    now.getTime() - new Date(input.reminderDismissedAt).getTime() < weekMs;
  if (dismissedRecently) return false;
  if (input.lastBackupAt === null) return true;
  return now.getTime() - new Date(input.lastBackupAt).getTime() >= weekMs;
}
