import type { PageElement, ProjectAsset, ProjectPage } from '@/domain/project';
import type { CetakUndangDb } from './db';

/**
 * Penyimpanan editor: halaman, elemen, dan aset foto.
 * Autosave editor menulis ulang elemen satu halaman dalam satu transaksi.
 */

export async function savePageElements(
  database: CetakUndangDb,
  projectId: string,
  pageId: string,
  elements: PageElement[],
  now = new Date(),
): Promise<void> {
  await database.transaction(
    'rw',
    [database.projects, database.elements],
    async () => {
      await database.elements.where('pageId').equals(pageId).delete();
      if (elements.length > 0) {
        await database.elements.bulkAdd(
          elements.map((element) => ({ ...element, pageId })),
        );
      }
      await database.projects.update(projectId, { updatedAt: now.toISOString() });
    },
  );
}

export async function addPage(
  database: CetakUndangDb,
  projectId: string,
  name?: string,
  backgroundColor = '#ffffff',
): Promise<ProjectPage> {
  const pages = await database.pages.where('projectId').equals(projectId).toArray();
  const page: ProjectPage = {
    id: crypto.randomUUID(),
    projectId,
    order: pages.length + 1,
    name: name?.trim() || `Halaman ${pages.length + 1}`,
    backgroundColor,
  };
  await database.pages.add(page);
  return page;
}

export async function renamePage(
  database: CetakUndangDb,
  pageId: string,
  name: string,
  backgroundColor?: string,
): Promise<void> {
  await database.pages.update(pageId, {
    name: name.trim() || 'Halaman',
    ...(backgroundColor ? { backgroundColor } : {}),
  });
}

export async function deletePage(
  database: CetakUndangDb,
  projectId: string,
  pageId: string,
): Promise<void> {
  await database.transaction('rw', [database.pages, database.elements], async () => {
    await database.elements.where('pageId').equals(pageId).delete();
    await database.pages.delete(pageId);
    const rest = (await database.pages.where('projectId').equals(projectId).toArray()).sort(
      (a, b) => a.order - b.order,
    );
    for (const [index, page] of rest.entries()) {
      if (page.order !== index + 1) {
        await database.pages.update(page.id, { order: index + 1 });
      }
    }
  });
}

/** Geser halaman satu langkah; mengembalikan urutan halaman terbaru. */
export async function movePage(
  database: CetakUndangDb,
  projectId: string,
  pageId: string,
  direction: 'sebelum' | 'sesudah',
): Promise<ProjectPage[]> {
  const pages = (await database.pages.where('projectId').equals(projectId).toArray()).sort(
    (a, b) => a.order - b.order,
  );
  const index = pages.findIndex((page) => page.id === pageId);
  const swapWith = direction === 'sebelum' ? index - 1 : index + 1;
  if (index < 0 || swapWith < 0 || swapWith >= pages.length) return pages;
  const next = [...pages];
  const [moved] = next.splice(index, 1);
  next.splice(swapWith, 0, moved!);
  await database.transaction('rw', [database.pages], async () => {
    for (const [i, page] of next.entries()) {
      await database.pages.update(page.id, { order: i + 1 });
    }
  });
  return next.map((page, i) => ({ ...page, order: i + 1 }));
}

export async function saveAsset(
  database: CetakUndangDb,
  projectId: string,
  dataUrl: string,
  originalFileName: string,
): Promise<ProjectAsset> {
  const asset: ProjectAsset = {
    id: crypto.randomUUID(),
    projectId,
    kind: 'foto',
    dataUrl,
    originalFileName,
  };
  await database.assets.add(asset);
  return asset;
}

export async function getProjectAssets(
  database: CetakUndangDb,
  projectId: string,
): Promise<ProjectAsset[]> {
  return database.assets.where('projectId').equals(projectId).toArray();
}
