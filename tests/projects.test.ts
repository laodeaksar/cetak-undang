import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PAPER_PRESETS } from '@/domain/project';
import { CetakUndangDb } from '@/storage/db';
import {
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  renameProject,
  searchProjects,
} from '@/storage/projects';

let database: CetakUndangDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  database = new CetakUndangDb(`cetak-undang-test-${counter}`);
});

afterEach(async () => {
  await database.delete();
});

const paper = PAPER_PRESETS[0]!;

describe('proyek lokal', () => {
  it('membuat, menyimpan, dan membuka lagi proyek', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper,
    });
    const reopened = await database.projects.get(project.id);
    expect(reopened?.name).toBe('Pernikahan Andi & Sari');
    expect(reopened?.paper.widthMm).toBe(120);
    expect(reopened?.publish.slug).toBeNull();
  });

  it('menolak nama kosong dan ukuran kertas tidak valid', async () => {
    await expect(
      createProject(database, { name: '  ', eventType: 'aqiqah', paper }),
    ).rejects.toThrow('Nama proyek wajib diisi');
    await expect(
      createProject(database, {
        name: 'Uji',
        eventType: 'aqiqah',
        paper: { presetId: 'bebas', label: 'Ukuran bebas', widthMm: 0, heightMm: 100 },
      }),
    ).rejects.toThrow('lebih dari 0 mm');
  });

  it('mencari proyek berdasarkan nama dan jenis acara', async () => {
    await createProject(database, { name: 'Khitanan Budi', eventType: 'khitanan', paper });
    await createProject(database, { name: 'Aqiqah Nadia', eventType: 'aqiqah', paper });
    const all = await listProjects(database);
    expect(searchProjects(all, 'budi')).toHaveLength(1);
    expect(searchProjects(all, 'aqiqah')).toHaveLength(1);
    expect(searchProjects(all, '')).toHaveLength(2);
    expect(searchProjects(all, 'tidak ada')).toHaveLength(0);
  });

  it('mengganti nama proyek', async () => {
    const project = await createProject(database, {
      name: 'Nama Lama',
      eventType: 'pernikahan',
      paper,
    });
    await renameProject(database, project.id, 'Nama Baru');
    expect((await database.projects.get(project.id))?.name).toBe('Nama Baru');
    await expect(renameProject(database, project.id, ' ')).rejects.toThrow(
      'Nama proyek wajib diisi',
    );
  });

  it('menduplikat proyek beserta tamu, tanpa membawa status terbit', async () => {
    const project = await createProject(database, {
      name: 'Undangan Keluarga',
      eventType: 'pernikahan',
      paper,
    });
    await database.projects.update(project.id, {
      publish: { slug: 'andi-sari', publishedAt: '2027-01-01T00:00:00.000Z' },
    });
    await database.guests.add({
      id: 'tamu-1',
      projectId: project.id,
      name: 'Bapak Contoh',
      greeting: 'Bapak/Ibu/Saudara/i',
      address: 'di Tempat',
      order: 1,
      printed: false,
      linkCode: 'kode-lama',
    });

    const copy = await duplicateProject(database, project.id);
    expect(copy.id).not.toBe(project.id);
    expect(copy.name).toBe('Undangan Keluarga (salinan)');
    expect(copy.publish.slug).toBeNull();
    const copiedGuests = await database.guests.where('projectId').equals(copy.id).toArray();
    expect(copiedGuests).toHaveLength(1);
    expect(copiedGuests[0]?.name).toBe('Bapak Contoh');
    expect(copiedGuests[0]?.linkCode).not.toBe('kode-lama');
  });

  it('menghapus proyek beserta data terkait', async () => {
    const project = await createProject(database, {
      name: 'Akan Dihapus',
      eventType: 'aqiqah',
      paper,
    });
    await database.guests.add({
      id: 'tamu-2',
      projectId: project.id,
      name: 'Ibu Contoh',
      greeting: '',
      address: '',
      order: 1,
      printed: false,
      linkCode: 'kode',
    });
    await deleteProject(database, project.id);
    expect(await database.projects.get(project.id)).toBeUndefined();
    expect(await database.guests.where('projectId').equals(project.id).count()).toBe(0);
  });
});
