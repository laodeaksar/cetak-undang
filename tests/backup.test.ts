import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PAPER_PRESETS } from '@/domain/project';
import {
  exportBackup,
  importBackup,
  parseBackup,
  shouldRemindBackup,
  summarizeBackup,
} from '@/storage/backup';
import { CetakUndangDb } from '@/storage/db';
import { createProject, listProjects } from '@/storage/projects';

let database: CetakUndangDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  database = new CetakUndangDb(`cetak-undang-backup-test-${counter}`);
});

afterEach(async () => {
  await database.delete();
});

const paper = PAPER_PRESETS[2]!;

describe('cadangan proyek', () => {
  it('ekspor lalu impor ke database bersih memulihkan proyek persis', async () => {
    const project = await createProject(database, {
      name: 'Aqiqah Nadia',
      eventType: 'aqiqah',
      paper,
    });
    await database.guests.add({
      id: 'tamu-1',
      projectId: project.id,
      name: 'Bapak Contoh',
      greeting: 'Bapak/Ibu/Saudara/i',
      address: 'di Tempat',
      order: 1,
      printed: true,
      linkCode: 'kode-1',
    });

    const backup = await exportBackup(database);
    expect(summarizeBackup(backup)).toMatchObject({ projectCount: 1, guestCount: 1 });

    const clean = new CetakUndangDb(`cetak-undang-clean-${counter}`);
    try {
      await importBackup(clean, parseBackup(JSON.stringify(backup)));
      const restored = await listProjects(clean);
      expect(restored).toHaveLength(1);
      expect(restored[0]).toEqual(project);
      expect(await clean.guests.count()).toBe(1);
    } finally {
      await clean.delete();
    }
  });

  it('impor mengganti seluruh data yang ada', async () => {
    await createProject(database, { name: 'Proyek Lama', eventType: 'khitanan', paper });
    const source = new CetakUndangDb(`cetak-undang-source-${counter}`);
    try {
      await createProject(source, { name: 'Proyek Cadangan', eventType: 'pernikahan', paper });
      const backup = await exportBackup(source);
      await importBackup(database, backup);
      const projects = await listProjects(database);
      expect(projects.map((project) => project.name)).toEqual(['Proyek Cadangan']);
    } finally {
      await source.delete();
    }
  });

  it('menolak file rusak, bukan cadangan, dan versi tidak didukung', () => {
    expect(() => parseBackup('bukan json')).toThrow('bukan file cadangan');
    expect(() => parseBackup(JSON.stringify({ app: 'lain' }))).toThrow(
      'bukan file cadangan CetakUndang',
    );
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'cetakundang',
          formatVersion: 99,
          exportedAt: '2027-01-01T00:00:00.000Z',
          data: {},
        }),
      ),
    ).toThrow('tidak didukung');
    expect(() =>
      parseBackup(
        JSON.stringify({
          app: 'cetakundang',
          formatVersion: 1,
          exportedAt: '2027-01-01T00:00:00.000Z',
          data: { projects: [{ id: 'x' }] },
        }),
      ),
    ).toThrow('tidak punya nama');
  });

  it('pengingat cadangan muncul dan bisa ditutup', () => {
    const now = new Date('2027-01-10T00:00:00.000Z');
    expect(
      shouldRemindBackup({
        projectCount: 1,
        lastBackupAt: null,
        reminderDismissedAt: null,
        now,
      }),
    ).toBe(true);
    expect(
      shouldRemindBackup({
        projectCount: 1,
        lastBackupAt: '2027-01-09T00:00:00.000Z',
        reminderDismissedAt: null,
        now,
      }),
    ).toBe(false);
    expect(
      shouldRemindBackup({
        projectCount: 1,
        lastBackupAt: null,
        reminderDismissedAt: '2027-01-09T00:00:00.000Z',
        now,
      }),
    ).toBe(false);
    expect(
      shouldRemindBackup({
        projectCount: 0,
        lastBackupAt: null,
        reminderDismissedAt: null,
        now,
      }),
    ).toBe(false);
  });
});
