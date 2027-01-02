import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  assetsToPublish,
  buildIcs,
  buildPublishedSnapshot,
  countdownParts,
  defaultDigitalSettings,
  envelopeCopyText,
  eventDateTime,
  guestInvitationLink,
  isValidSlug,
  slugify,
  summarizeEvent,
  validateEnvelopeAccount,
  validateRsvp,
  validateSlug,
  validateWish,
  visibleSections,
  whatsappShareLink,
  type DigitalSettings,
} from '@/domain/digital';
import { defaultEventData, type WeddingData } from '@/domain/eventData';
import { PAPER_PRESETS, type PageElement, type Project, type ProjectAsset, type ProjectPage } from '@/domain/project';
import {
  SUPABASE_NOT_CONFIGURED_MESSAGE,
  fetchPublishedInvitation,
  getPublishUser,
  getSupabaseConfig,
  isSupabaseConfigured,
  publishInvitation,
} from '@/publish/supabase';
import {
  publicInvitationQueryOptions,
  publicWishesQueryOptions,
} from '@/features/digital/publicInvitationQueries';
import { exportBackup, importBackup, parseBackup } from '@/storage/backup';
import { CetakUndangDb } from '@/storage/db';
import {
  addLocalRsvp,
  addLocalWish,
  getDigitalSettings,
  listLocalResponses,
  saveDigitalAsset,
  saveDigitalSettings,
} from '@/storage/digital';
import { createProject, deleteProject, duplicateProject } from '@/storage/projects';

let database: CetakUndangDb;
let counter = 0;

beforeEach(() => {
  counter += 1;
  database = new CetakUndangDb(`cetak-undang-digital-test-${counter}`);
});

afterEach(async () => {
  await database.delete();
});

function weddingData(): WeddingData {
  return {
    ...(defaultEventData('pernikahan') as WeddingData),
    groomNickname: 'Andi',
    groomFullName: 'Andi Saputra',
    groomFather: 'Bapak Hendra',
    groomMother: 'Ibu Sari',
    brideNickname: 'Sari',
    brideFullName: 'Sari Wulandari',
    akadDate: '2027-02-14',
    akadTime: '08:00',
    akadPlace: 'Masjid Al-Ikhlas',
    resepsiDate: '2027-02-14',
    resepsiTime: '11:00',
    resepsiPlace: 'Gedung Serbaguna',
    address: 'Jalan Melati 12, Banjarmasin',
    mapLink: 'https://maps.example.com/andi-sari',
    timeZone: 'WITA',
  };
}

function sampleProject(): Project {
  return {
    id: 'proyek-1',
    name: 'Pernikahan Andi & Sari',
    eventType: 'pernikahan',
    paper: PAPER_PRESETS[0]!,
    eventData: weddingData() as unknown as Record<string, unknown>,
    theme: { primaryColor: '#7c4a2d', fontFamily: 'serif' },
    templateId: 'melati-cokelat',
    publish: { slug: null, publishedAt: null },
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
  };
}

function sampleSettings(): DigitalSettings {
  return {
    ...defaultDigitalSettings('andi-sari'),
    galleryAssetIds: ['galeri-1'],
    envelopeAccounts: [
      { id: 'rek-1', provider: 'BRI', accountName: 'Andi Saputra', accountNumber: '1234 5678 90' },
    ],
    qrisAssetId: 'qris-1',
    musicAssetId: 'musik-1',
    musicTitle: 'Lagu Pilihan',
  };
}

function sampleAssets(): ProjectAsset[] {
  return [
    { id: 'foto-desain', projectId: 'proyek-1', kind: 'foto', dataUrl: 'data:image/jpeg;base64,AAA', originalFileName: 'pasangan.jpg' },
    { id: 'galeri-1', projectId: 'proyek-1', kind: 'galeri', dataUrl: 'data:image/jpeg;base64,BBB', originalFileName: 'galeri.jpg' },
    { id: 'qris-1', projectId: 'proyek-1', kind: 'qris', dataUrl: 'data:image/png;base64,CCC', originalFileName: 'qris.png' },
    { id: 'musik-1', projectId: 'proyek-1', kind: 'musik', dataUrl: 'data:audio/mpeg;base64,DDD', originalFileName: 'lagu.mp3' },
  ];
}

function sampleDesign(): { pages: ProjectPage[]; elementsByPage: Map<string, PageElement[]> } {
  const pages: ProjectPage[] = [
    { id: 'hal-1', projectId: 'proyek-1', order: 1, name: 'Sampul', backgroundColor: '#fffaf2' },
  ];
  const elements: PageElement[] = [
    {
      id: 'el-1', pageId: 'hal-1', kind: 'teks', xMm: 10, yMm: 20, widthMm: 100, heightMm: 12,
      rotation: 0, layer: 1, locked: false,
      props: { text: 'Andi & Sari', fieldKey: 'namaPasangan', fontFamily: 'script', fontSizeMm: 11 },
    },
    {
      id: 'el-2', pageId: 'hal-1', kind: 'gambar', xMm: 35, yMm: 45, widthMm: 50, heightMm: 50,
      rotation: 0, layer: 2, locked: false, props: { assetId: 'foto-desain', frame: 'lingkaran' },
    },
  ];
  return { pages, elementsByPage: new Map([['hal-1', elements]]) };
}

describe('slug dan tautan tamu', () => {
  it('slug valid dan tidak valid', () => {
    expect(isValidSlug('andi-sari')).toBe(true);
    expect(isValidSlug('andi-sari-2027')).toBe(true);
    expect(validateSlug('')).toContain('wajib diisi');
    expect(validateSlug('ab')).toContain('minimal 3');
    expect(validateSlug('Andi Sari')).toContain('huruf kecil');
    expect(validateSlug('-andi')).toContain('huruf kecil');
    expect(validateSlug('andi--sari')).toContain('huruf kecil');
    expect(validateSlug('admin')).toContain('sudah dipakai sistem');
    expect(slugify('Andi & Sari 2027!')).toBe('andi-sari-2027');
  });

  it('tautan per tamu meng-encode nama dengan benar', () => {
    expect(guestInvitationLink('https://contoh.id/', 'andi-sari', 'Bapak Ahmad & Keluarga')).toBe(
      'https://contoh.id/u/andi-sari?to=Bapak%20Ahmad%20%26%20Keluarga',
    );
    expect(guestInvitationLink('https://contoh.id', 'andi-sari')).toBe(
      'https://contoh.id/u/andi-sari',
    );
    const wa = whatsappShareLink('https://contoh.id/u/andi-sari?to=Budi', 'Pernikahan Andi & Sari', 'Budi');
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(wa.split('?text=')[1]!)).toContain('https://contoh.id/u/andi-sari?to=Budi');
  });
});

describe('acara, hitung mundur, dan simpan tanggal', () => {
  it('ringkasan acara pernikahan memakai resepsi sebagai acara utama', () => {
    const summary = summarizeEvent('pernikahan', weddingData());
    expect(summary.headlineNames).toBe('Andi & Sari');
    expect(summary.sessions.map((item) => item.label)).toEqual(['Akad Nikah', 'Resepsi']);
    expect(summary.mainSession?.label).toBe('Resepsi');
    expect(summary.mainSession?.dateLabel).toContain('14 Februari 2027');
    expect(summary.people.map((person) => person.name)).toEqual([
      'Andi Saputra',
      'Sari Wulandari',
    ]);
    expect(summary.people[0]?.detail).toContain('Putra dari');
  });

  it('judul ringkasan tidak ganda saat nama masih kosong', () => {
    expect(summarizeEvent('pernikahan', defaultEventData('pernikahan')).title).toBe(
      'Undangan Pernikahan',
    );
    expect(summarizeEvent('khitanan', defaultEventData('khitanan')).title).toBe(
      'Undangan Khitanan',
    );
    expect(summarizeEvent('aqiqah', defaultEventData('aqiqah')).title).toBe('Undangan Aqiqah');
    expect(summarizeEvent('pernikahan', weddingData()).title).toBe('Pernikahan Andi & Sari');
  });

  it('hitung mundur sebelum dan sesudah acara', () => {
    const target = eventDateTime('2027-02-14', '11:00', 'WITA');
    expect(target?.toISOString()).toBe('2027-02-14T03:00:00.000Z');
    expect(countdownParts(target, new Date('2027-02-12T03:00:00.000Z'))).toEqual({
      days: 2, hours: 0, minutes: 0, seconds: 0, finished: false,
    });
    expect(countdownParts(target, new Date('2027-02-14T03:00:01.000Z')).finished).toBe(true);
    expect(countdownParts(null, new Date()).finished).toBe(true);
  });

  it('isi file .ics benar dan teks di-escape', () => {
    const ics = buildIcs({
      slug: 'andi-sari',
      title: 'Pernikahan Andi, Sari; Keluarga',
      start: new Date('2027-02-14T03:00:00.000Z'),
      location: 'Gedung Serbaguna, Banjarmasin',
      description: 'Baris satu\nBaris dua',
      now: new Date('2027-01-01T00:00:00.000Z'),
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('UID:andi-sari@cetakundang');
    expect(ics).toContain('DTSTART:20270214T030000Z');
    expect(ics).toContain('DTEND:20270214T050000Z');
    expect(ics).toContain('SUMMARY:Pernikahan Andi\\, Sari\\; Keluarga');
    expect(ics).toContain('DESCRIPTION:Baris satu\\nBaris dua');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('validasi RSVP, ucapan, dan amplop', () => {
  it('RSVP valid dan tidak valid', () => {
    expect(validateRsvp({ name: 'Budi', attendance: 'hadir', guestCount: 2, message: 'Siap' })).toBeNull();
    expect(validateRsvp({ name: 'Budi', attendance: 'tidak', guestCount: 0, message: '' })).toBeNull();
    expect(validateRsvp({ name: '', attendance: 'hadir', guestCount: 1, message: '' })).toContain('Nama wajib');
    expect(validateRsvp({ name: 'Budi', attendance: 'hadir', guestCount: 0, message: '' })).toContain('1 sampai 10');
    expect(validateRsvp({ name: 'Budi', attendance: 'ragu', guestCount: 11, message: '' })).toContain('1 sampai 10');
    expect(
      validateRsvp({ name: 'Budi', attendance: 'hadir', guestCount: 1, message: 'lihat https://spam.example' }),
    ).toContain('Tautan tidak boleh');
  });

  it('ucapan dan amplop', () => {
    expect(validateWish('Budi', 'Selamat!')).toBeNull();
    expect(validateWish('Budi', '   ')).toContain('wajib diisi');
    expect(validateWish('Budi', 'x'.repeat(501))).toContain('terlalu panjang');
    const account = sampleSettings().envelopeAccounts[0]!;
    expect(validateEnvelopeAccount(account)).toBeNull();
    expect(envelopeCopyText({ ...account, accountNumber: ' 1234567890 ' })).toBe('1234567890');
    expect(validateEnvelopeAccount({ ...account, provider: '' })).toContain('wajib diisi');
  });
});

describe('salinan terbit', () => {
  it('salinan tidak berubah saat proyek lokal diubah sesudahnya', () => {
    const project = sampleProject();
    const settings = sampleSettings();
    const { pages, elementsByPage } = sampleDesign();
    const snapshot = buildPublishedSnapshot({
      project,
      pages,
      elementsByPage,
      settings,
      assets: sampleAssets(),
      assetUrlById: new Map(sampleAssets().map((asset) => [asset.id, `https://cdn.example/${asset.id}`])),
      publishedAt: new Date('2027-01-01T00:00:00.000Z'),
    });
    expect(snapshot.slug).toBe('andi-sari');
    expect(snapshot.galleryImages).toHaveLength(1);
    expect(snapshot.qrisImageUrl).toContain('qris-1');
    expect(snapshot.music?.title).toBe('Lagu Pilihan');
    expect(snapshot.assetUrls['foto-desain']).toContain('foto-desain');

    project.name = 'Berubah';
    (project.eventData as unknown as WeddingData).groomNickname = 'Berubah';
    settings.envelopeAccounts[0]!.accountNumber = '9999';
    elementsByPage.get('hal-1')![0]!.props.text = 'Berubah';
    expect(snapshot.projectName).toBe('Pernikahan Andi & Sari');
    expect((snapshot.eventData as WeddingData).groomNickname).toBe('Andi');
    expect(snapshot.envelopeAccounts[0]?.accountNumber).toBe('1234 5678 90');
    expect(snapshot.pages[0]?.elements[0]?.props.text).toBe('Andi & Sari');
  });

  it('bagian nonaktif tidak tampil dan asetnya tidak diunggah', () => {
    const settings = sampleSettings();
    settings.sections = { gallery: false, envelope: false, music: false, rsvp: false, wishes: true };
    const { pages, elementsByPage } = sampleDesign();
    const snapshot = buildPublishedSnapshot({
      project: sampleProject(),
      pages,
      elementsByPage,
      settings,
      assets: sampleAssets(),
      assetUrlById: new Map(sampleAssets().map((asset) => [asset.id, asset.dataUrl])),
    });
    expect(snapshot.galleryImages).toEqual([]);
    expect(snapshot.envelopeAccounts).toEqual([]);
    expect(snapshot.qrisImageUrl).toBeNull();
    expect(snapshot.music).toBeNull();
    expect(visibleSections(snapshot)).toEqual({
      gallery: false, envelope: false, music: false, rsvp: false, wishes: true,
    });
    expect(assetsToPublish({ pages, elementsByPage, settings, assets: sampleAssets() }).map((a) => a.id))
      .toEqual(['foto-desain']);
  });
});

describe('penyimpanan lokal dan cadangan digital', () => {
  it('pengaturan, aset, dan contoh RSVP/ucapan ikut cadangan', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    const gallery = await saveDigitalAsset(database, project.id, 'galeri', 'data:image/jpeg;base64,AAA', 'satu.jpg');
    const qris = await saveDigitalAsset(database, project.id, 'qris', 'data:image/png;base64,BBB', 'qris.png');
    const music = await saveDigitalAsset(database, project.id, 'musik', 'data:audio/mpeg;base64,CCC', 'lagu.mp3');
    const settings: DigitalSettings = {
      ...defaultDigitalSettings('andi-sari'),
      galleryAssetIds: [gallery.id],
      envelopeAccounts: [
        { id: 'rek-1', provider: 'DANA', accountName: 'Andi', accountNumber: '081234567890' },
      ],
      qrisAssetId: qris.id,
      musicAssetId: music.id,
      musicTitle: 'Lagu Pilihan',
    };
    await saveDigitalSettings(database, project.id, settings);
    await addLocalRsvp(database, project.id, {
      name: 'Budi', attendance: 'hadir', guestCount: 2, message: 'Insya Allah hadir',
    });
    await addLocalWish(database, project.id, { name: 'Budi', message: 'Selamat!' });
    await expect(
      addLocalWish(database, project.id, { name: 'Spam', message: 'https://spam.example' }),
    ).rejects.toThrow('Tautan tidak boleh');

    const backup = await exportBackup(database);
    const clean = new CetakUndangDb(`cetak-undang-digital-clean-${counter}`);
    try {
      await importBackup(clean, parseBackup(JSON.stringify(backup)));
      expect(await getDigitalSettings(clean, project.id)).toEqual(settings);
      const restoredAssets = await clean.assets.toArray();
      expect(restoredAssets.map((asset) => asset.kind).sort()).toEqual(['galeri', 'musik', 'qris']);
      const responses = await listLocalResponses(clean, project.id);
      expect(responses).toHaveLength(2);
      expect(responses.every((response) => response.localOnly)).toBe(true);
    } finally {
      await clean.delete();
    }
  });

  it('cadangan lama tanpa tabel digital tetap bisa diimpor', async () => {
    const project = await createProject(database, {
      name: 'Proyek Lama',
      eventType: 'aqiqah',
      paper: PAPER_PRESETS[0]!,
    });
    const backup = await exportBackup(database);
    const oldFormat = JSON.parse(JSON.stringify(backup)) as typeof backup;
    delete (oldFormat.data as Record<string, unknown>).digitalSettings;
    delete (oldFormat.data as Record<string, unknown>).digitalResponses;
    const parsed = parseBackup(JSON.stringify(oldFormat));
    expect(parsed.data.digitalSettings).toEqual([]);
    expect(parsed.data.digitalResponses).toEqual([]);
    const clean = new CetakUndangDb(`cetak-undang-digital-old-${counter}`);
    try {
      await importBackup(clean, parsed);
      expect(await clean.projects.get(project.id)).toBeTruthy();
      expect(await getDigitalSettings(clean, project.id)).toEqual(defaultDigitalSettings());
    } finally {
      await clean.delete();
    }
  });

  it('duplikat menyalin pengaturan digital dengan aset baru, hapus membersihkannya', async () => {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    const gallery = await saveDigitalAsset(database, project.id, 'galeri', 'data:image/jpeg;base64,AAA', 'satu.jpg');
    await saveDigitalSettings(database, project.id, {
      ...defaultDigitalSettings('andi-sari'),
      galleryAssetIds: [gallery.id],
    });
    const copy = await duplicateProject(database, project.id);
    const copiedSettings = await getDigitalSettings(database, copy.id);
    expect(copiedSettings.slug).toBe('');
    expect(copiedSettings.galleryAssetIds).toHaveLength(1);
    expect(copiedSettings.galleryAssetIds[0]).not.toBe(gallery.id);
    expect(await database.assets.get(copiedSettings.galleryAssetIds[0]!)).toBeTruthy();

    await deleteProject(database, copy.id);
    expect(await database.digitalSettings.where('projectId').equals(copy.id).count()).toBe(0);
    expect(await database.assets.where('projectId').equals(copy.id).count()).toBe(0);
  });
});

describe('tanpa konfigurasi Supabase', () => {
  it('tidak error dan memberi pesan penyiapan yang jelas', async () => {
    expect(getSupabaseConfig({})).toBeNull();
    expect(getSupabaseConfig({ VITE_SUPABASE_URL: 'bukan-url', VITE_SUPABASE_ANON_KEY: 'x' })).toBeNull();
    expect(isSupabaseConfigured({})).toBe(false);
    expect(
      getSupabaseConfig({
        VITE_SUPABASE_URL: 'https://contoh.supabase.co/',
        VITE_SUPABASE_ANON_KEY: 'anon-key',
      }),
    ).toEqual({ url: 'https://contoh.supabase.co', anonKey: 'anon-key' });
    await expect(getPublishUser(null)).resolves.toBeNull();
    await expect(fetchPublishedInvitation(null, 'andi-sari')).resolves.toBeNull();
    const { pages, elementsByPage } = sampleDesign();
    await expect(
      publishInvitation(null, {
        project: sampleProject(),
        pages,
        elementsByPage,
        settings: sampleSettings(),
        assets: sampleAssets(),
      }),
    ).rejects.toThrow(SUPABASE_NOT_CONFIGURED_MESSAGE);
  });

  it('opsi query undangan publik dan ucapan aman saat Supabase kosong', async () => {
    const queryClient = new QueryClient();
    const invitationOpts = publicInvitationQueryOptions('andi-sari', {});
    const wishesOpts = publicWishesQueryOptions('inv-1', {});
    expect(invitationOpts.queryKey).toEqual(['public-invitation', 'andi-sari']);
    expect(wishesOpts.queryKey).toEqual(['public-wishes', 'inv-1']);
    await expect(queryClient.ensureQueryData(invitationOpts)).resolves.toBeNull();
    await expect(queryClient.ensureQueryData(wishesOpts)).resolves.toEqual([]);
    await expect(
      queryClient.ensureQueryData(publicWishesQueryOptions('', {})),
    ).resolves.toEqual([]);
  });
});
