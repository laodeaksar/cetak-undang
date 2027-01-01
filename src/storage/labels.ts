import {
  normalizeLabelSettings,
  type LabelProjectSettings,
} from '@/domain/label';
import type { PrinterProfile } from '@/domain/project';
import type { CetakUndangDb } from './db';

function newId(): string {
  return crypto.randomUUID();
}

export async function getLabelSettings(
  database: CetakUndangDb,
  projectId: string,
): Promise<LabelProjectSettings> {
  const row = await database.labelSettings.where('projectId').equals(projectId).first();
  return normalizeLabelSettings(row?.settings);
}

export async function saveLabelSettings(
  database: CetakUndangDb,
  projectId: string,
  settings: LabelProjectSettings,
): Promise<void> {
  const existing = await database.labelSettings
    .where('projectId')
    .equals(projectId)
    .first();
  const record = {
    id: existing?.id ?? newId(),
    projectId,
    settings: settings as unknown as Record<string, unknown>,
  };
  await database.labelSettings.put(record);
}

export async function listPrinterProfiles(
  database: CetakUndangDb,
): Promise<PrinterProfile[]> {
  const profiles = await database.printerProfiles.toArray();
  return profiles.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export interface PrinterProfileInput {
  name: string;
  correctionXMm: number;
  correctionYMm: number;
  lastPresetId: string | null;
}

export async function savePrinterProfile(
  database: CetakUndangDb,
  input: PrinterProfileInput,
  id?: string,
): Promise<PrinterProfile> {
  const name = input.name.trim();
  if (!name) throw new Error('Nama profil printer wajib diisi.');
  if (!Number.isFinite(input.correctionXMm) || !Number.isFinite(input.correctionYMm)) {
    throw new Error('Koreksi geser harus berupa angka mm.');
  }
  const profile: PrinterProfile = {
    id: id ?? newId(),
    name,
    correctionXMm: input.correctionXMm,
    correctionYMm: input.correctionYMm,
    lastPresetId: input.lastPresetId,
  };
  await database.printerProfiles.put(profile);
  return profile;
}

export async function deletePrinterProfile(
  database: CetakUndangDb,
  id: string,
): Promise<void> {
  await database.printerProfiles.delete(id);
}
