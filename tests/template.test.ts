import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultEventData, type WeddingData } from '@/domain/eventData';
import { PAPER_PRESETS, type PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { exportBackup, importBackup, parseBackup } from '@/storage/backup';
import { CetakUndangDb } from '@/storage/db';
import {
  applyTemplate,
  getProjectDesign,
  overrideElementText,
  resetElementText,
  updateEventData,
} from '@/storage/design';
import { createProject } from '@/storage/projects';
import { filterTemplates, findTemplate, TEMPLATES } from '@/templates/templates';

let database: CetakUndangDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  database = new CetakUndangDb(`cetak-undang-template-test-${counter}`);
});

afterEach(async () => {
  await database.delete();
});

function textElements(elements: PageElement[]): { element: PageElement; props: ElementProps }[] {
  return elements
    .filter((element) => element.kind === 'teks')
    .map((element) => ({ element, props: element.props as ElementProps }));
}

async function allText(projectId: string) {
  const design = await getProjectDesign(database, projectId);
  return design.pages.flatMap((page) =>
    textElements(design.elementsByPage.get(page.id) ?? []),
  );
}

describe('galeri template', () => {
  it('minimal 4 template per jenis acara, masing-masing 3 halaman', () => {
    for (const eventType of ['pernikahan', 'khitanan', 'aqiqah'] as const) {
      const list = TEMPLATES.filter((item) => item.eventType === eventType);
      expect(list.length).toBeGreaterThanOrEqual(4);
      for (const template of list) {
        expect(template.pages.map((page) => page.name)).toEqual(['Sampul', 'Isi', 'Penutup']);
      }
    }
  });

  it('filter jenis, gaya, dan warna', () => {
    expect(filterTemplates({ eventType: 'pernikahan', style: 'semua', colorName: 'semua' }))
      .toHaveLength(4);
    expect(filterTemplates({ eventType: 'semua', style: 'islami', colorName: 'semua' })
      .map((item) => item.id)).toEqual(['kubah-emas', 'bintang-biru', 'kubah-biru']);
    expect(filterTemplates({ eventType: 'aqiqah', style: 'floral', colorName: 'Hijau' })
      .map((item) => item.id)).toEqual(['daun-sage']);
    expect(filterTemplates({ eventType: 'khitanan', style: 'adat', colorName: 'semua' })
      .map((item) => item.id)).toEqual(['songket-hijau']);
  });

  it('semua template: elemen di dalam halaman acuan dan kontras teks cukup', () => {
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
      const linear = channels.map((value) =>
        value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    for (const template of TEMPLATES) {
      for (const page of template.pages) {
        for (const element of page.elements) {
          expect(element.xMm, `${template.id} ${page.name}`).toBeGreaterThanOrEqual(0);
          expect(element.yMm, `${template.id} ${page.name}`).toBeGreaterThanOrEqual(0);
          expect(element.xMm + element.widthMm, `${template.id} ${page.name}`)
            .toBeLessThanOrEqual(template.baseWidthMm);
          expect(element.yMm + element.heightMm, `${template.id} ${page.name}`)
            .toBeLessThanOrEqual(template.baseHeightMm);
          if (element.kind === 'teks' && element.props.color) {
            expect(
              contrast(element.props.color, page.backgroundColor),
              `${template.id} ${page.name} ${element.props.color}`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  });

  it('semua template terisi otomatis penuh dari data acara contoh', async () => {
    const filled = {
      pernikahan: {
        ...defaultEventData('pernikahan'),
        groomNickname: 'Andi', brideNickname: 'Sari',
        groomFullName: 'Andi Saputra', brideFullName: 'Sari Wulandari',
        groomFather: 'Bapak Ahmad', groomMother: 'Ibu Fatimah',
        brideFather: 'Bapak Budi', brideMother: 'Ibu Ratna',
        akadDate: '2027-02-14', akadTime: '08:00', akadPlace: 'Masjid Al-Ikhlas',
        resepsiDate: '2027-02-14', resepsiTime: '11:00', resepsiPlace: 'Gedung Serbaguna',
        address: 'Jalan Melati 12',
      },
      khitanan: {
        ...defaultEventData('khitanan'),
        childName: 'Rafi Pratama', fatherName: 'Bapak Dedi', motherName: 'Ibu Maya',
        eventDate: '2027-03-07', eventTime: '10:00', eventPlace: 'Rumah Keluarga',
        address: 'Jalan Kenanga 3',
      },
      aqiqah: {
        ...defaultEventData('aqiqah'),
        babyName: 'Nayla Zahra', fatherName: 'Bapak Dedi', motherName: 'Ibu Maya',
        birthDate: '2027-02-20', showBirthDate: true,
        eventDate: '2027-03-07', eventTime: '10:00', eventPlace: 'Rumah Keluarga',
        address: 'Jalan Kenanga 3',
      },
    } as const;
    for (const template of TEMPLATES) {
      const project = await createProject(database, {
        name: `Contoh ${template.id}`,
        eventType: template.eventType,
        paper: PAPER_PRESETS[0]!,
      });
      await updateEventData(database, project.id, filled[template.eventType]);
      await applyTemplate(database, project.id, template.id);
      const texts = (await allText(project.id)).map(({ props }) => props.text ?? '');
      // Tidak ada penanda kurung siku yang tertinggal, kecuali [Nama Tamu]
      // yang memang diisi per tamu saat label dicetak.
      const leftovers = texts.filter(
        (text) => text.includes('[') && text !== '[Nama Tamu]',
      );
      expect(leftovers, template.id).toEqual([]);
      expect(texts.some((text) => text.length > 0), template.id).toBe(true);
    }
  });
});

describe('memakai dan mengganti template', () => {
  it('salin template mengisi teks dari formulir dan tidak mengubah template asal', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    const data: WeddingData = {
      ...(defaultEventData('pernikahan') as WeddingData),
      groomNickname: 'Andi',
      brideNickname: 'Sari',
      groomFullName: 'Andi Saputra',
      brideFullName: 'Sari Wulandari',
      resepsiDate: '2027-02-14',
    };
    await updateEventData(database, project.id, data);
    const templateBefore = structuredClone(findTemplate('melati-cokelat'));
    await applyTemplate(database, project.id, 'melati-cokelat');

    const design = await getProjectDesign(database, project.id);
    expect(design.pages.map((page) => page.name)).toEqual(['Sampul', 'Isi', 'Penutup']);
    const texts = (await allText(project.id)).map(({ props }) => props.text);
    expect(texts).toContain('Andi & Sari');
    expect(texts).toContain('Andi Saputra');
    expect(texts.some((text) => text?.includes('Minggu, 14 Februari 2027'))).toBe(true);

    // Mengubah elemen proyek tidak mengubah definisi template.
    const first = (await allText(project.id))[0]!;
    await overrideElementText(database, first.element.id, 'Teks manual');
    expect(findTemplate('melati-cokelat')).toEqual(templateBefore);

    const stored = await database.projects.get(project.id);
    expect(stored?.templateId).toBe('melati-cokelat');
  });

  it('ganti template mempertahankan data acara dan daftar tamu', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Contoh',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[2]!, // A5, elemen diskalakan dari acuan 120x180
    });
    const data: WeddingData = {
      ...(defaultEventData('pernikahan') as WeddingData),
      groomNickname: 'Andi',
      brideNickname: 'Sari',
    };
    await updateEventData(database, project.id, data);
    await database.guests.add({
      id: 'tamu-1', projectId: project.id, name: 'Bapak Contoh',
      greeting: 'Bapak/Ibu/Saudara/i', address: 'di Tempat', order: 1,
      printed: false, linkCode: 'kode-1',
    });
    await applyTemplate(database, project.id, 'melati-cokelat');
    await applyTemplate(database, project.id, 'kubah-emas');

    const stored = await database.projects.get(project.id);
    expect((stored?.eventData as unknown as WeddingData).groomNickname).toBe('Andi');
    expect(await database.guests.where('projectId').equals(project.id).count()).toBe(1);
    const design = await getProjectDesign(database, project.id);
    expect(design.pages).toHaveLength(3);
    const cover = design.elementsByPage.get(design.pages[0]!.id) ?? [];
    // Bingkai luar mengikuti kertas A5 (148 mm), bukan acuan 120 mm.
    const frame = cover
      .filter((element) => element.kind === 'bentuk')
      .sort((a, b) => b.widthMm - a.widthMm)[0]!;
    expect(frame.widthMm).toBeCloseTo((120 - 12) * (148 / 120), 5);
  });

  it('template jenis acara lain ditolak', async () => {
    const project = await createProject(database, {
      name: 'Aqiqah Contoh',
      eventType: 'aqiqah',
      paper: PAPER_PRESETS[0]!,
    });
    await expect(applyTemplate(database, project.id, 'melati-cokelat')).rejects.toThrow(
      'jenis acara yang berbeda',
    );
  });
});

describe('isian otomatis dan penimpaan manual', () => {
  it('mengubah formulir memperbarui teks otomatis, yang manual tetap', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Contoh',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    await applyTemplate(database, project.id, 'melati-cokelat');
    const pasangan = (await allText(project.id)).filter(
      ({ props }) => props.fieldKey === 'namaPasangan',
    );
    expect(pasangan.length).toBeGreaterThanOrEqual(2); // sampul + penutup
    await overrideElementText(database, pasangan[0]!.element.id, 'Andi ♥ Sari');

    const data: WeddingData = {
      ...(defaultEventData('pernikahan') as WeddingData),
      groomNickname: 'Andi',
      brideNickname: 'Sari',
      akadPlace: 'Masjid Al-Ikhlas',
    };
    await updateEventData(database, project.id, data);

    const after = (await allText(project.id)).filter(
      ({ props }) => props.fieldKey === 'namaPasangan',
    );
    expect(after.map(({ props }) => props.text)).toContain('Andi ♥ Sari');
    expect(after.map(({ props }) => props.text)).toContain('Andi & Sari');
    const tempat = (await allText(project.id)).find(
      ({ props }) => props.fieldKey === 'akadTempat',
    );
    expect(tempat?.props.text).toBe('Masjid Al-Ikhlas');

    // Kembalikan manual ke otomatis mengikuti formulir lagi.
    const manual = after.find(({ props }) => props.manualOverride)!;
    await resetElementText(database, project.id, manual.element.id);
    const restored = await database.elements.get(manual.element.id);
    expect((restored?.props as ElementProps).text).toBe('Andi & Sari');
    expect((restored?.props as ElementProps).manualOverride).toBe(false);
  });
});

describe('cadangan data acara dan desain', () => {
  it('ekspor-impor memulihkan data acara, halaman, dan elemen', async () => {
    const project = await createProject(database, {
      name: 'Khitanan Budi',
      eventType: 'khitanan',
      paper: PAPER_PRESETS[0]!,
    });
    await applyTemplate(database, project.id, 'bintang-biru');
    const backup = await exportBackup(database);
    expect(backup.data.pages).toHaveLength(3);
    expect(backup.data.elements.length).toBeGreaterThan(10);

    const clean = new CetakUndangDb(`cetak-undang-template-clean-${counter}`);
    try {
      await importBackup(clean, parseBackup(JSON.stringify(backup)));
      const restoredProject = await clean.projects.get(project.id);
      expect(restoredProject?.templateId).toBe('bintang-biru');
      expect(restoredProject?.eventData).toEqual(project.eventData);
      const design = await getProjectDesign(clean, project.id);
      expect(design.pages.map((page) => page.name)).toEqual(['Sampul', 'Isi', 'Penutup']);
    } finally {
      await clean.delete();
    }
  });
});
