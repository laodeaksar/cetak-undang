import {
  normalizeEventData,
  resolveFieldValue,
  type EventData,
} from '@/domain/eventData';
import type { PageElement, ProjectPage } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { findTemplate } from '@/templates/templates';
import type { CetakUndangDb } from './db';

export interface ProjectDesign {
  pages: ProjectPage[];
  elementsByPage: Map<string, PageElement[]>;
}

function newId(): string {
  return crypto.randomUUID();
}

export async function getProjectDesign(
  database: CetakUndangDb,
  projectId: string,
): Promise<ProjectDesign> {
  const pages = (await database.pages.where('projectId').equals(projectId).toArray()).sort(
    (a, b) => a.order - b.order,
  );
  const elementsByPage = new Map<string, PageElement[]>();
  for (const page of pages) {
    const elements = (await database.elements.where('pageId').equals(page.id).toArray()).sort(
      (a, b) => a.layer - b.layer || a.yMm - b.yMm || a.xMm - b.xMm,
    );
    elementsByPage.set(page.id, elements);
  }
  return { pages, elementsByPage };
}

function propsOf(element: PageElement): ElementProps {
  return element.props as ElementProps;
}

/**
 * Salin template ke proyek: halaman desain lama diganti, data acara dan
 * daftar tamu tidak disentuh. Elemen diskalakan dari ukuran acuan template
 * ke ukuran kertas proyek; teks isian otomatis langsung diisi dari formulir.
 */
export async function applyTemplate(
  database: CetakUndangDb,
  projectId: string,
  templateId: string,
  now = new Date(),
): Promise<void> {
  const template = findTemplate(templateId);
  if (!template) throw new Error('Template tidak ditemukan.');
  await database.transaction(
    'rw',
    [database.projects, database.pages, database.elements],
    async () => {
      const project = await database.projects.get(projectId);
      if (!project) throw new Error('Proyek tidak ditemukan.');
      if (template.eventType !== project.eventType) {
        throw new Error('Template ini untuk jenis acara yang berbeda dengan proyek.');
      }
      const data = normalizeEventData(project.eventType, project.eventData);
      const scaleX = project.paper.widthMm / template.baseWidthMm;
      const scaleY = project.paper.heightMm / template.baseHeightMm;
      const scaleFont = Math.min(scaleX, scaleY);

      const oldPages = await database.pages.where('projectId').equals(projectId).toArray();
      for (const page of oldPages) {
        await database.elements.where('pageId').equals(page.id).delete();
      }
      await database.pages.where('projectId').equals(projectId).delete();

      for (const [pageIndex, pageDef] of template.pages.entries()) {
        const page: ProjectPage = {
          id: newId(),
          projectId,
          order: pageIndex + 1,
          name: pageDef.name,
          backgroundColor: pageDef.backgroundColor,
        };
        await database.pages.add(page);
        for (const elementDef of pageDef.elements) {
          const props: ElementProps = structuredClone(elementDef.props);
          if (props.fontSizeMm) props.fontSizeMm = props.fontSizeMm * scaleFont;
          if (props.letterSpacingMm) props.letterSpacingMm = props.letterSpacingMm * scaleFont;
          if (props.strokeWidthMm) props.strokeWidthMm = props.strokeWidthMm * scaleFont;
          if (props.fieldKey) {
            const value = resolveFieldValue(project.eventType, data, props.fieldKey);
            if (value !== null) props.text = value;
            props.manualOverride = false;
          }
          const element: PageElement = {
            id: newId(),
            pageId: page.id,
            kind: elementDef.kind,
            xMm: elementDef.xMm * scaleX,
            yMm: elementDef.yMm * scaleY,
            widthMm: elementDef.widthMm * scaleX,
            heightMm: elementDef.heightMm * scaleY,
            rotation: 0,
            layer: elementDef.layer,
            locked: false,
            props: props as Record<string, unknown>,
          };
          await database.elements.add(element);
        }
      }

      await database.projects.update(projectId, {
        templateId: template.id,
        theme: { ...project.theme, primaryColor: template.colorHex },
        updatedAt: now.toISOString(),
      });
    },
  );
}

/**
 * Simpan data acara (autosave formulir) dan perbarui semua elemen teks
 * isian otomatis yang belum ditimpa manual.
 */
export async function updateEventData(
  database: CetakUndangDb,
  projectId: string,
  data: EventData,
  now = new Date(),
): Promise<void> {
  await database.transaction(
    'rw',
    [database.projects, database.pages, database.elements],
    async () => {
      const project = await database.projects.get(projectId);
      if (!project) throw new Error('Proyek tidak ditemukan.');
      await database.projects.update(projectId, {
        eventData: data as unknown as Record<string, unknown>,
        updatedAt: now.toISOString(),
      });
      const pages = await database.pages.where('projectId').equals(projectId).toArray();
      for (const page of pages) {
        const elements = await database.elements.where('pageId').equals(page.id).toArray();
        for (const element of elements) {
          const props = propsOf(element);
          if (!props.fieldKey || props.manualOverride) continue;
          const value = resolveFieldValue(project.eventType, data, props.fieldKey);
          if (value === null || value === props.text) continue;
          await database.elements.update(element.id, {
            props: { ...props, text: value } as Record<string, unknown>,
          });
        }
      }
    },
  );
}

/** Timpa teks elemen secara manual; isian otomatis berhenti memperbaruinya. */
export async function overrideElementText(
  database: CetakUndangDb,
  elementId: string,
  text: string,
): Promise<void> {
  const element = await database.elements.get(elementId);
  if (!element) throw new Error('Elemen tidak ditemukan.');
  const props = propsOf(element);
  await database.elements.update(elementId, {
    props: { ...props, text, manualOverride: true } as Record<string, unknown>,
  });
}

/** Kembalikan elemen ke isian otomatis dari formulir. */
export async function resetElementText(
  database: CetakUndangDb,
  projectId: string,
  elementId: string,
): Promise<void> {
  const project = await database.projects.get(projectId);
  const element = await database.elements.get(elementId);
  if (!project || !element) throw new Error('Proyek atau elemen tidak ditemukan.');
  const props = propsOf(element);
  const data = normalizeEventData(project.eventType, project.eventData);
  const value = props.fieldKey
    ? resolveFieldValue(project.eventType, data, props.fieldKey)
    : null;
  await database.elements.update(elementId, {
    props: {
      ...props,
      text: value ?? props.text,
      manualOverride: false,
    } as Record<string, unknown>,
  });
}
