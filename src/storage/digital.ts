import {
  defaultDigitalSettings,
  normalizeDigitalSettings,
  validateRsvp,
  validateWish,
  type Attendance,
  type DigitalResponse,
  type DigitalSettings,
} from '@/domain/digital';
import type { ProjectAsset } from '@/domain/project';
import type { CetakUndangDb } from './db';

/** Penyimpanan lokal undangan digital: pengaturan, aset, RSVP/ucapan contoh. */

export async function getDigitalSettings(
  database: CetakUndangDb,
  projectId: string,
): Promise<DigitalSettings> {
  const row = await database.digitalSettings.where('projectId').equals(projectId).first();
  const project = await database.projects.get(projectId);
  const fallbackSlug = project?.publish.slug ?? '';
  if (!row) return defaultDigitalSettings(fallbackSlug);
  return normalizeDigitalSettings(row.settings, fallbackSlug);
}

export async function saveDigitalSettings(
  database: CetakUndangDb,
  projectId: string,
  settings: DigitalSettings,
  now = new Date(),
): Promise<void> {
  const normalized = normalizeDigitalSettings(settings);
  await database.transaction('rw', [database.digitalSettings, database.projects], async () => {
    const row = await database.digitalSettings.where('projectId').equals(projectId).first();
    if (row) {
      await database.digitalSettings.update(row.id, { settings: normalized });
    } else {
      await database.digitalSettings.add({
        id: crypto.randomUUID(),
        projectId,
        settings: normalized,
      });
    }
    await database.projects.update(projectId, { updatedAt: now.toISOString() });
  });
}

export type DigitalAssetKind = 'galeri' | 'qris' | 'musik';

export async function saveDigitalAsset(
  database: CetakUndangDb,
  projectId: string,
  kind: DigitalAssetKind,
  dataUrl: string,
  originalFileName: string,
): Promise<ProjectAsset> {
  const asset: ProjectAsset = {
    id: crypto.randomUUID(),
    projectId,
    kind,
    dataUrl,
    originalFileName,
  };
  await database.assets.add(asset);
  return asset;
}

export async function deleteDigitalAsset(
  database: CetakUndangDb,
  assetId: string,
): Promise<void> {
  await database.assets.delete(assetId);
}

/* RSVP/ucapan pratinjau lokal: contoh di perangkat ini, belum terkirim. */

export async function listLocalResponses(
  database: CetakUndangDb,
  projectId: string,
): Promise<DigitalResponse[]> {
  const rows = await database.digitalResponses.where('projectId').equals(projectId).toArray();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addLocalRsvp(
  database: CetakUndangDb,
  projectId: string,
  input: { name: string; attendance: Attendance; guestCount: number; message: string },
  now = new Date(),
): Promise<DigitalResponse> {
  const error = validateRsvp(input);
  if (error) throw new Error(error);
  const row: DigitalResponse = {
    id: crypto.randomUUID(),
    projectId,
    kind: 'rsvp',
    name: input.name.trim(),
    attendance: input.attendance,
    guestCount: input.attendance === 'tidak' ? 0 : input.guestCount,
    message: input.message.trim(),
    localOnly: true,
    createdAt: now.toISOString(),
  };
  await database.digitalResponses.add(row);
  return row;
}

export async function addLocalWish(
  database: CetakUndangDb,
  projectId: string,
  input: { name: string; message: string },
  now = new Date(),
): Promise<DigitalResponse> {
  const error = validateWish(input.name, input.message);
  if (error) throw new Error(error);
  const row: DigitalResponse = {
    id: crypto.randomUUID(),
    projectId,
    kind: 'ucapan',
    name: input.name.trim(),
    attendance: null,
    guestCount: 0,
    message: input.message.trim(),
    localOnly: true,
    createdAt: now.toISOString(),
  };
  await database.digitalResponses.add(row);
  return row;
}

export async function deleteLocalResponse(
  database: CetakUndangDb,
  id: string,
): Promise<void> {
  await database.digitalResponses.delete(id);
}
