import {
  eventTypeLabel,
  validateProjectInput,
  type EventType,
  type PaperSize,
  type Project,
} from '@/domain/project';
import type { CetakUndangDb } from './db';

export interface CreateProjectInput {
  name: string;
  eventType: EventType;
  paper: PaperSize;
}

function newId(): string {
  return crypto.randomUUID();
}

export async function createProject(
  database: CetakUndangDb,
  input: CreateProjectInput,
  now = new Date(),
): Promise<Project> {
  const error = validateProjectInput(input.name, input.paper);
  if (error) throw new Error(error);
  const timestamp = now.toISOString();
  const project: Project = {
    id: newId(),
    name: input.name.trim(),
    eventType: input.eventType,
    paper: { ...input.paper },
    eventData: {},
    theme: { primaryColor: '#7c4a2d', fontFamily: 'serif' },
    publish: { slug: null, publishedAt: null },
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await database.projects.add(project);
  return project;
}

export async function listProjects(database: CetakUndangDb): Promise<Project[]> {
  const projects = await database.projects.toArray();
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function searchProjects(projects: Project[], query: string): Project[] {
  const keyword = query.trim().toLocaleLowerCase('id');
  if (!keyword) return projects;
  return projects.filter((project) => {
    const haystack =
      `${project.name} ${eventTypeLabel(project.eventType)} ${project.paper.label}`.toLocaleLowerCase(
        'id',
      );
    return haystack.includes(keyword);
  });
}

export async function renameProject(
  database: CetakUndangDb,
  id: string,
  name: string,
  now = new Date(),
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Nama proyek wajib diisi.');
  const updated = await database.projects.update(id, {
    name: trimmed,
    updatedAt: now.toISOString(),
  });
  if (!updated) throw new Error('Proyek tidak ditemukan.');
}

/** Duplikat proyek beserta halaman, elemen, tamu, pengaturan label, dan asetnya. */
export async function duplicateProject(
  database: CetakUndangDb,
  id: string,
  now = new Date(),
): Promise<Project> {
  return database.transaction(
    'rw',
    [
      database.projects,
      database.pages,
      database.elements,
      database.guests,
      database.labelSettings,
      database.assets,
    ],
    async () => {
      const source = await database.projects.get(id);
      if (!source) throw new Error('Proyek tidak ditemukan.');
      const timestamp = now.toISOString();
      const copy: Project = {
        ...structuredClone(source),
        id: newId(),
        name: `${source.name} (salinan)`,
        publish: { slug: null, publishedAt: null },
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await database.projects.add(copy);

      const pages = await database.pages.where('projectId').equals(id).toArray();
      const pageIdMap = new Map<string, string>();
      for (const page of pages) {
        const newPageId = newId();
        pageIdMap.set(page.id, newPageId);
        await database.pages.add({ ...structuredClone(page), id: newPageId, projectId: copy.id });
      }
      for (const page of pages) {
        const elements = await database.elements.where('pageId').equals(page.id).toArray();
        for (const element of elements) {
          await database.elements.add({
            ...structuredClone(element),
            id: newId(),
            pageId: pageIdMap.get(page.id) ?? page.id,
          });
        }
      }
      const guests = await database.guests.where('projectId').equals(id).toArray();
      for (const guest of guests) {
        await database.guests.add({
          ...structuredClone(guest),
          id: newId(),
          projectId: copy.id,
          linkCode: newId(),
        });
      }
      const labelSettings = await database.labelSettings
        .where('projectId')
        .equals(id)
        .toArray();
      for (const setting of labelSettings) {
        await database.labelSettings.add({
          ...structuredClone(setting),
          id: newId(),
          projectId: copy.id,
        });
      }
      const assets = await database.assets.where('projectId').equals(id).toArray();
      for (const asset of assets) {
        await database.assets.add({
          ...structuredClone(asset),
          id: newId(),
          projectId: copy.id,
        });
      }
      return copy;
    },
  );
}

/** Hapus proyek beserta seluruh data terkaitnya. */
export async function deleteProject(database: CetakUndangDb, id: string): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.projects,
      database.pages,
      database.elements,
      database.guests,
      database.labelSettings,
      database.assets,
    ],
    async () => {
      const pages = await database.pages.where('projectId').equals(id).toArray();
      for (const page of pages) {
        await database.elements.where('pageId').equals(page.id).delete();
      }
      await database.pages.where('projectId').equals(id).delete();
      await database.guests.where('projectId').equals(id).delete();
      await database.labelSettings.where('projectId').equals(id).delete();
      await database.assets.where('projectId').equals(id).delete();
      await database.projects.delete(id);
    },
  );
}
