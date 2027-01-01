import Dexie, { type EntityTable } from 'dexie';
import type { DigitalResponse, DigitalSettingsRow } from '@/domain/digital';
import type {
  Guest,
  LabelSettings,
  MetaEntry,
  PageElement,
  PrinterProfile,
  Project,
  ProjectAsset,
  ProjectPage,
} from '@/domain/project';

export class CetakUndangDb extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  pages!: EntityTable<ProjectPage, 'id'>;
  elements!: EntityTable<PageElement, 'id'>;
  guests!: EntityTable<Guest, 'id'>;
  labelSettings!: EntityTable<LabelSettings, 'id'>;
  printerProfiles!: EntityTable<PrinterProfile, 'id'>;
  assets!: EntityTable<ProjectAsset, 'id'>;
  digitalSettings!: EntityTable<DigitalSettingsRow, 'id'>;
  digitalResponses!: EntityTable<DigitalResponse, 'id'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor(name = 'cetak-undang') {
    super(name);
    // Skema berversi. Perubahan berikutnya menambah version() baru
    // beserta migrasinya; jangan mengubah versi yang sudah rilis.
    this.version(1).stores({
      projects: 'id, name, eventType, updatedAt',
      pages: 'id, projectId, [projectId+order]',
      elements: 'id, pageId',
      guests: 'id, projectId, [projectId+order]',
      labelSettings: 'id, projectId',
      printerProfiles: 'id, name',
      assets: 'id, projectId',
      meta: 'key',
    });
    // Tahap 6: pengaturan undangan digital + RSVP/ucapan contoh lokal.
    this.version(2).stores({
      projects: 'id, name, eventType, updatedAt',
      pages: 'id, projectId, [projectId+order]',
      elements: 'id, pageId',
      guests: 'id, projectId, [projectId+order]',
      labelSettings: 'id, projectId',
      printerProfiles: 'id, name',
      assets: 'id, projectId',
      meta: 'key',
      digitalSettings: 'id, projectId',
      digitalResponses: 'id, projectId, [projectId+createdAt]',
    });
  }
}

export const db = new CetakUndangDb();

export async function getMeta(database: CetakUndangDb, key: string): Promise<string | null> {
  const row = await database.meta.get(key);
  return row?.value ?? null;
}

export async function setMeta(
  database: CetakUndangDb,
  key: string,
  value: string,
): Promise<void> {
  await database.meta.put({ key, value });
}
