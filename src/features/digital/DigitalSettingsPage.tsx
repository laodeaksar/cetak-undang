import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo, useState } from 'react';
import {
  attendanceLabel,
  buildPublishedSnapshot,
  defaultDigitalSettings,
  guestInvitationLink,
  slugify,
  summarizeEvent,
  validateEnvelopeAccount,
  validateSlug,
  whatsappShareLink,
  type DigitalResponse,
  type DigitalSections,
  type DigitalSettings,
  type EnvelopeAccount,
} from '@/domain/digital';
import { normalizeEventData } from '@/domain/eventData';
import type { Guest, Project, ProjectAsset } from '@/domain/project';
import { readMusicFile, resizeImageFile } from '@/features/digital/upload';
import {
  SUPABASE_NOT_CONFIGURED_MESSAGE,
  fetchOwnerResponses,
  getPublishUser,
  getSupabaseConfig,
  publishInvitation,
  signInPublisher,
  signInPublisherWithEmailLink,
  signOutPublisher,
  signUpPublisher,
  withdrawInvitation,
  type OwnerResponse,
  type PublishUser,
} from '@/publish/supabase';
import { db } from '@/storage/db';
import { getProjectDesign, type ProjectDesign } from '@/storage/design';
import {
  deleteDigitalAsset,
  deleteLocalResponse,
  getDigitalSettings,
  listLocalResponses,
  saveDigitalAsset,
  saveDigitalSettings,
} from '@/storage/digital';
import { getProjectAssets } from '@/storage/editor';
import { listGuests } from '@/storage/guests';
import { styles } from '@/styles/shared';
import { digitalStyles } from '@/styles/digital';
import { templateStyles } from '@/styles/templates';

const SECTION_LABELS: { key: keyof DigitalSections; label: string; hint: string }[] = [
  { key: 'gallery', label: 'Galeri foto', hint: 'Foto-foto pilihan tampil di halaman tamu.' },
  { key: 'envelope', label: 'Amplop digital', hint: 'Rekening bank/e-wallet dan gambar QRIS.' },
  { key: 'music', label: 'Musik latar', hint: 'Musik unggahan Anda, mulai sesudah tamu menekan Buka Undangan.' },
  { key: 'rsvp', label: 'Konfirmasi kehadiran (RSVP)', hint: 'Tamu menjawab hadir/tidak/ragu dan jumlah orang.' },
  { key: 'wishes', label: 'Ucapan & doa', hint: 'Tamu menulis ucapan yang tampil di undangan.' },
];

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function DigitalSettingsPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [design, setDesign] = useState<ProjectDesign | null>(null);
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [settings, setSettings] = useState<DigitalSettings>(defaultDigitalSettings());
  const [localResponses, setLocalResponses] = useState<DigitalResponse[]>([]);
  const [previewGuest, setPreviewGuest] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<PublishUser | null>(null);
  const [ownerResponses, setOwnerResponses] = useState<OwnerResponse[] | null>(null);

  const config = useMemo(() => getSupabaseConfig(), []);
  const origin = mounted ? window.location.origin : '';

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    void (async () => {
      const found = (await db.projects.get(projectId)) ?? null;
      if (cancelled) return;
      setProject(found);
      if (!found) return;
      const [projectDesign, projectAssets, projectGuests, storedSettings, responses] =
        await Promise.all([
          getProjectDesign(db, projectId),
          getProjectAssets(db, projectId),
          listGuests(db, projectId),
          getDigitalSettings(db, projectId),
          listLocalResponses(db, projectId),
        ]);
      if (cancelled) return;
      setDesign(projectDesign);
      setAssets(projectAssets);
      setGuests(projectGuests);
      const summary = summarizeEvent(
        found.eventType,
        normalizeEventData(found.eventType, found.eventData),
      );
      setSettings({
        ...storedSettings,
        slug: storedSettings.slug || slugify(summary.headlineNames) || slugify(found.name),
      });
      setLocalResponses(responses);
      setPreviewGuest(projectGuests[0]?.name ?? '');
      if (config) {
        const currentUser = await getPublishUser(config).catch(() => null);
        if (!cancelled) setUser(currentUser);
      }
    })().catch((loadError: unknown) => {
      if (!cancelled) {
        setError(loadError instanceof Error ? loadError.message : 'Data tidak bisa dimuat.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mounted, projectId, config]);

  const assetById = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets]);
  const slugError = validateSlug(settings.slug);
  const publicLink = slugError ? '' : guestInvitationLink(origin, settings.slug);
  const summary = project
    ? summarizeEvent(project.eventType, normalizeEventData(project.eventType, project.eventData))
    : null;

  const previewSnapshot = useMemo(() => {
    if (!project || !design) return null;
    return buildPublishedSnapshot({
      project,
      pages: design.pages,
      elementsByPage: design.elementsByPage,
      settings,
      assetUrlById: new Map(assets.map((asset) => [asset.id, asset.dataUrl])),
      assets,
    });
  }, [project, design, settings, assets]);

  async function updateSettings(next: DigitalSettings, note = 'Tersimpan otomatis di browser ini.') {
    setSettings(next);
    setError('');
    try {
      await saveDigitalSettings(db, projectId, next);
      setMessage(note);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Pengaturan gagal disimpan.');
    }
  }

  async function runBusy(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setBusy('');
    }
  }

  async function handleGalleryFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    await runBusy('galeri', async () => {
      const added: ProjectAsset[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await resizeImageFile(file, 1600);
        added.push(await saveDigitalAsset(db, projectId, 'galeri', dataUrl, file.name));
      }
      setAssets((list) => [...list, ...added]);
      await updateSettings(
        {
          ...settings,
          sections: { ...settings.sections, gallery: true },
          galleryAssetIds: [...settings.galleryAssetIds, ...added.map((asset) => asset.id)],
        },
        `${added.length} foto galeri ditambahkan dan diperkecil otomatis.`,
      );
    });
  }

  async function handleQrisFile(file: File | undefined) {
    if (!file) return;
    await runBusy('qris', async () => {
      const dataUrl = await resizeImageFile(file, 1200, { png: true });
      const asset = await saveDigitalAsset(db, projectId, 'qris', dataUrl, file.name);
      if (settings.qrisAssetId) {
        await deleteDigitalAsset(db, settings.qrisAssetId);
        setAssets((list) => list.filter((item) => item.id !== settings.qrisAssetId));
      }
      setAssets((list) => [...list, asset]);
      await updateSettings(
        {
          ...settings,
          sections: { ...settings.sections, envelope: true },
          qrisAssetId: asset.id,
        },
        'Gambar QRIS tersimpan.',
      );
    });
  }

  async function handleMusicFile(file: File | undefined) {
    if (!file) return;
    await runBusy('musik', async () => {
      const dataUrl = await readMusicFile(file);
      const asset = await saveDigitalAsset(db, projectId, 'musik', dataUrl, file.name);
      if (settings.musicAssetId) {
        await deleteDigitalAsset(db, settings.musicAssetId);
        setAssets((list) => list.filter((item) => item.id !== settings.musicAssetId));
      }
      setAssets((list) => [...list, asset]);
      await updateSettings(
        {
          ...settings,
          sections: { ...settings.sections, music: true },
          musicAssetId: asset.id,
          musicTitle: settings.musicTitle || file.name.replace(/\.[^.]+$/, ''),
        },
        'Musik tersimpan. Musik mulai sesudah tamu menekan Buka Undangan.',
      );
    });
  }

  function updateAccount(id: string, patch: Partial<EnvelopeAccount>) {
    const next = {
      ...settings,
      envelopeAccounts: settings.envelopeAccounts.map((account) =>
        account.id === id ? { ...account, ...patch } : account,
      ),
    };
    void updateSettings(next);
  }

  async function handlePublish() {
    if (!project || !design) return;
    if (slugError) {
      setError(slugError);
      return;
    }
    if (!config) {
      setError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }
    if (!user) {
      setError('Masuk dulu dengan akun penerbit di bagian Terbitkan, lalu tekan Terbitkan lagi.');
      return;
    }
    await runBusy('terbit', async () => {
      await saveDigitalSettings(db, projectId, settings);
      const result = await publishInvitation(config, {
        project,
        pages: design.pages,
        elementsByPage: design.elementsByPage,
        settings,
        assets,
      });
      const publish = {
        slug: result.slug,
        publishedAt: result.publishedAt,
        invitationId: result.invitationId,
        withdrawn: false,
      };
      await db.projects.update(projectId, { publish });
      setProject({ ...project, publish });
      setMessage(
        `Undangan terbit di ${guestInvitationLink(origin, result.slug)}. Tautan per tamu di bawah sudah bisa dikirim.`,
      );
    });
  }

  async function handleWithdraw() {
    if (!project) return;
    await runBusy('cabut', async () => {
      await withdrawInvitation(config, {
        invitationId: project.publish.invitationId,
        slug: settings.slug,
      });
      const publish = { ...project.publish, withdrawn: true };
      await db.projects.update(projectId, { publish });
      setProject({ ...project, publish });
      setMessage('Terbitan dicabut. Tautan publik tidak bisa dibuka tamu sampai diterbitkan lagi.');
    });
  }

  async function loadOwnerResponses() {
    if (!project?.publish.invitationId) return;
    await runBusy('respons', async () => {
      setOwnerResponses(await fetchOwnerResponses(config, project.publish.invitationId!));
      setMessage('RSVP dan ucapan masuk sudah dimuat.');
    });
  }

  if (!mounted || project === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p>Memuat undangan digital…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <p>
          <Link to="/" {...stylex.props(styles.link)}>← Kembali ke daftar proyek</Link>
        </p>
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Proyek tidak ditemukan.</strong></p>
        </div>
      </main>
    );
  }

  const qrisAsset = settings.qrisAssetId ? assetById.get(settings.qrisAssetId) : undefined;
  const musicAsset = settings.musicAssetId ? assetById.get(settings.musicAssetId) : undefined;
  const isPublished = Boolean(project.publish.slug && project.publish.publishedAt && !project.publish.withdrawn);

  return (
    <main {...stylex.props(styles.page)}>
      <p>
        <Link to="/proyek/$id" params={{ id: project.id }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      <div {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>Undangan Digital</h1>
        <span {...stylex.props(styles.spacer)} />
        <span {...stylex.props(styles.saveStatus)} role="status">
          {isPublished
            ? `Terbit: ${project.publish.slug}`
            : project.publish.withdrawn
              ? 'Terbitan dicabut'
              : 'Belum diterbitkan'}
        </span>
      </div>
      <p {...stylex.props(styles.tagline)}>
        {project.name} — atur galeri, amplop, musik, RSVP, dan ucapan. Semua pengaturan
        tersimpan di browser ini tanpa login; login hanya diminta saat menerbitkan.
      </p>
      {error ? <p {...stylex.props(styles.error)} role="alert">{error}</p> : null}
      {message ? <p {...stylex.props(styles.warning)} role="status">{message}</p> : null}

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Bagian yang Tampil</h2>
        <p {...stylex.props(digitalStyles.sectionText)}>
          Matikan bagian yang tidak dipakai. Bagian aktif tetapi kosong tidak tampil ke tamu.
        </p>
        <div {...stylex.props(digitalStyles.checkGrid)}>
          {SECTION_LABELS.map((item) => (
            <label key={item.key} {...stylex.props(digitalStyles.checkRow)}>
              <input
                type="checkbox"
                checked={settings.sections[item.key]}
                onChange={(event) =>
                  void updateSettings({
                    ...settings,
                    sections: { ...settings.sections, [item.key]: event.target.checked },
                  })
                }
              />
              <span>
                <strong>{item.label}</strong>
                <br />
                <span {...stylex.props(styles.meta)}>{item.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Galeri Foto</h2>
        <p {...stylex.props(digitalStyles.sectionText)}>
          Unggah foto pilihan; foto diperkecil otomatis agar halaman tamu ringan dan ikut
          file cadangan.
        </p>
        <input
          type="file"
          accept="image/*"
          multiple
          aria-label="Unggah foto galeri"
          disabled={busy === 'galeri'}
          onChange={(event) => {
            void handleGalleryFiles(event.target.files);
            event.target.value = '';
          }}
        />
        {settings.galleryAssetIds.length > 0 ? (
          <div {...stylex.props(digitalStyles.thumbGrid)}>
            {settings.galleryAssetIds.map((id) => {
              const asset = assetById.get(id);
              if (!asset) return null;
              return (
                <div key={id} {...stylex.props(digitalStyles.thumbCard)}>
                  <img src={asset.dataUrl} alt={asset.originalFileName} {...stylex.props(digitalStyles.thumbImage)} />
                  <span {...stylex.props(styles.meta)}>{asset.originalFileName}</span>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                    onClick={() =>
                      void runBusy('hapus-foto', async () => {
                        await deleteDigitalAsset(db, id);
                        setAssets((list) => list.filter((item) => item.id !== id));
                        await updateSettings({
                          ...settings,
                          galleryAssetIds: settings.galleryAssetIds.filter((item) => item !== id),
                        });
                      })
                    }
                  >
                    Hapus Foto
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada foto galeri.</p>
        )}
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Amplop Digital</h2>
        <p {...stylex.props(digitalStyles.sectionText)}>
          Isi rekening bank/e-wallet. Tamu bisa menyalin nomornya dengan satu ketukan.
        </p>
        {settings.envelopeAccounts.map((account) => {
          const accountError = validateEnvelopeAccount(account);
          return (
            <div key={account.id} {...stylex.props(digitalStyles.envelopeCard)}>
              <div {...stylex.props(digitalStyles.accountGrid)}>
                <label {...stylex.props(styles.field)}>
                  <span {...stylex.props(styles.fieldLabel)}>Bank / e-wallet</span>
                  <input
                    {...stylex.props(styles.input)}
                    value={account.provider}
                    placeholder="Contoh: BRI / DANA"
                    onChange={(event) => updateAccount(account.id, { provider: event.target.value })}
                  />
                </label>
                <label {...stylex.props(styles.field)}>
                  <span {...stylex.props(styles.fieldLabel)}>Nomor rekening / e-wallet</span>
                  <input
                    {...stylex.props(styles.input)}
                    value={account.accountNumber}
                    inputMode="numeric"
                    placeholder="Contoh: 1234567890"
                    onChange={(event) => updateAccount(account.id, { accountNumber: event.target.value })}
                  />
                </label>
                <label {...stylex.props(styles.field)}>
                  <span {...stylex.props(styles.fieldLabel)}>Nama pemilik</span>
                  <input
                    {...stylex.props(styles.input)}
                    value={account.accountName}
                    placeholder="Nama sesuai rekening"
                    onChange={(event) => updateAccount(account.id, { accountName: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  {...stylex.props(styles.button, styles.buttonDanger)}
                  onClick={() =>
                    void updateSettings({
                      ...settings,
                      envelopeAccounts: settings.envelopeAccounts.filter(
                        (item) => item.id !== account.id,
                      ),
                    })
                  }
                >
                  Hapus Rekening
                </button>
              </div>
              {accountError ? <p {...stylex.props(styles.meta)}>{accountError}</p> : null}
            </div>
          );
        })}
        <div {...stylex.props(styles.toolbar)}>
          <button
            type="button"
            {...stylex.props(styles.button)}
            onClick={() =>
              void updateSettings({
                ...settings,
                sections: { ...settings.sections, envelope: true },
                envelopeAccounts: [
                  ...settings.envelopeAccounts,
                  { id: crypto.randomUUID(), provider: '', accountName: '', accountNumber: '' },
                ],
              })
            }
          >
            Tambah Rekening
          </button>
        </div>
        <label {...stylex.props(styles.field)}>
          <span {...stylex.props(styles.fieldLabel)}>Gambar QRIS (boleh kosong)</span>
          <input
            type="file"
            accept="image/*"
            aria-label="Unggah gambar QRIS"
            disabled={busy === 'qris'}
            onChange={(event) => {
              void handleQrisFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {qrisAsset ? (
          <>
            <img src={qrisAsset.dataUrl} alt="Gambar QRIS tersimpan" {...stylex.props(digitalStyles.qrisImage)} />
            <div {...stylex.props(styles.toolbar)}>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                onClick={() =>
                  void runBusy('hapus-qris', async () => {
                    await deleteDigitalAsset(db, qrisAsset.id);
                    setAssets((list) => list.filter((item) => item.id !== qrisAsset.id));
                    await updateSettings({ ...settings, qrisAssetId: null });
                  })
                }
              >
                Hapus QRIS
              </button>
            </div>
          </>
        ) : null}
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Musik Latar</h2>
        <p {...stylex.props(digitalStyles.sectionText)}>
          Unggah musik milik Anda sendiri atau yang berlisensi bebas (maksimal 10 MB).
          CetakUndang tidak menyediakan musik berhak cipta bawaan. Musik mulai sesudah tamu
          menekan Buka Undangan dan bisa dibisukan.
        </p>
        <input
          type="file"
          accept="audio/*"
          aria-label="Unggah musik latar"
          disabled={busy === 'musik'}
          onChange={(event) => {
            void handleMusicFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {musicAsset ? (
          <>
            <p {...stylex.props(styles.meta)}>{musicAsset.originalFileName}</p>
            <audio controls src={musicAsset.dataUrl} {...stylex.props(digitalStyles.audioPlayer)} />
            <label {...stylex.props(styles.field)}>
              <span {...stylex.props(styles.fieldLabel)}>Judul musik (boleh kosong)</span>
              <input
                {...stylex.props(styles.input)}
                value={settings.musicTitle}
                onChange={(event) =>
                  void updateSettings({ ...settings, musicTitle: event.target.value })
                }
              />
            </label>
            <button
              type="button"
              {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
              onClick={() =>
                void runBusy('hapus-musik', async () => {
                  await deleteDigitalAsset(db, musicAsset.id);
                  setAssets((list) => list.filter((item) => item.id !== musicAsset.id));
                  await updateSettings({ ...settings, musicAssetId: null, musicTitle: '' });
                })
              }
            >
              Hapus Musik
            </button>
          </>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada musik.</p>
        )}
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Alamat Tautan &amp; Pratinjau</h2>
        <label {...stylex.props(styles.field)}>
          <span {...stylex.props(styles.fieldLabel)}>Alamat tautan (slug)</span>
          <input
            {...stylex.props(styles.input)}
            value={settings.slug}
            placeholder="andi-sari"
            onChange={(event) =>
              void updateSettings({ ...settings, slug: event.target.value.toLowerCase() })
            }
          />
        </label>
        {slugError ? (
          <p {...stylex.props(styles.error)}>{slugError}</p>
        ) : (
          <p {...stylex.props(digitalStyles.slugPreview)}>Tautan publik: {publicLink}</p>
        )}
        <label {...stylex.props(styles.field)}>
          <span {...stylex.props(styles.fieldLabel)}>Nama tamu untuk pratinjau</span>
          <input
            {...stylex.props(styles.input)}
            value={previewGuest}
            placeholder="Contoh: Bapak Ahmad"
            onChange={(event) => setPreviewGuest(event.target.value)}
          />
        </label>
        <div {...stylex.props(styles.toolbar)}>
          <Link
            to="/proyek/$id/digital/pratinjau"
            params={{ id: project.id }}
            search={{ to: previewGuest || undefined }}
            {...stylex.props(styles.button, styles.buttonPrimary)}
          >
            Pratinjau seperti Tamu
          </Link>
          {previewSnapshot ? (
            <span {...stylex.props(styles.meta)}>
              Pratinjau lokal tanpa login dan tanpa server, persis tampilan tamu.
            </span>
          ) : null}
        </div>
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Tautan per Tamu</h2>
        <p {...stylex.props(digitalStyles.sectionText)}>
          {isPublished
            ? 'Salin tautan tiap tamu atau kirim lewat WhatsApp. Nama tamu terisi otomatis di sampul.'
            : 'Tautan ini aktif untuk tamu sesudah undangan diterbitkan. Sementara itu pakai Pratinjau seperti Tamu di perangkat ini.'}
        </p>
        {guests.length === 0 ? (
          <p {...stylex.props(styles.meta)}>
            Belum ada daftar tamu. Tambahkan di menu Daftar Tamu agar tautan per tamu dibuat
            otomatis.
          </p>
        ) : slugError ? (
          <p {...stylex.props(styles.error)}>{slugError}</p>
        ) : (
          <div {...stylex.props(digitalStyles.linkList)}>
            {guests.map((guest) => {
              const link = guestInvitationLink(origin, settings.slug, guest.name);
              return (
                <div key={guest.id} {...stylex.props(digitalStyles.linkRow)}>
                  <span {...stylex.props(digitalStyles.linkText)}>
                    <strong>{guest.name}</strong>
                    <br />
                    {link}
                  </span>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonSmall)}
                    onClick={() =>
                      void copyText(link).then((ok) => setCopied(ok ? guest.id : ''))
                    }
                  >
                    {copied === guest.id ? 'Tersalin' : 'Salin Tautan'}
                  </button>
                  <a
                    href={whatsappShareLink(link, summary?.title ?? project.name, guest.name)}
                    target="_blank"
                    rel="noreferrer"
                    {...stylex.props(styles.button, styles.buttonSmall)}
                  >
                    Kirim WhatsApp
                  </a>
                  <Link
                    to="/proyek/$id/digital/pratinjau"
                    params={{ id: project.id }}
                    search={{ to: guest.name }}
                    {...stylex.props(styles.button, styles.buttonSmall)}
                  >
                    Pratinjau
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>Terbitkan Undangan</h2>
        {!config ? (
          <p {...stylex.props(styles.warning)}>{SUPABASE_NOT_CONFIGURED_MESSAGE}</p>
        ) : user ? (
          <p {...stylex.props(styles.meta)}>
            Masuk sebagai <strong>{user.email}</strong>.{' '}
            <button
              type="button"
              {...stylex.props(styles.button, styles.buttonSmall)}
              onClick={() =>
                void runBusy('keluar', async () => {
                  await signOutPublisher(config);
                  setUser(null);
                  setOwnerResponses(null);
                  setMessage('Sudah keluar. Proyek lokal tetap utuh di browser ini.');
                })
              }
            >
              Keluar
            </button>
          </p>
        ) : (
          <>
            <p {...stylex.props(digitalStyles.sectionText)}>
              Masuk atau daftar hanya untuk menerbitkan. Desain, label, dan pengaturan tetap
              tanpa login.
            </p>
            <div {...stylex.props(templateStyles.formGrid)}>
              <label {...stylex.props(styles.field)}>
                <span {...stylex.props(styles.fieldLabel)}>Email</span>
                <input
                  {...stylex.props(styles.input)}
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                />
              </label>
              <label {...stylex.props(styles.field)}>
                <span {...stylex.props(styles.fieldLabel)}>Kata sandi</span>
                <input
                  {...stylex.props(styles.input)}
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </label>
            </div>
            <div {...stylex.props(styles.toolbar)}>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonPrimary)}
                disabled={busy === 'masuk'}
                onClick={() =>
                  void runBusy('masuk', async () => {
                    setUser(await signInPublisher(config, email, password));
                    setMessage('Berhasil masuk. Sekarang undangan bisa diterbitkan.');
                  })
                }
              >
                Masuk
              </button>
              <button
                type="button"
                {...stylex.props(styles.button)}
                disabled={busy === 'daftar'}
                onClick={() =>
                  void runBusy('daftar', async () => {
                    setMessage(await signUpPublisher(config, email, password));
                    setUser(await getPublishUser(config));
                  })
                }
              >
                Daftar Akun
              </button>
              <button
                type="button"
                {...stylex.props(styles.button)}
                disabled={busy === 'tautan-email'}
                onClick={() =>
                  void runBusy('tautan-email', async () => {
                    setMessage(
                      await signInPublisherWithEmailLink(config, email, window.location.href),
                    );
                  })
                }
              >
                Kirim Tautan Masuk ke Email
              </button>
            </div>
          </>
        )}
        <div {...stylex.props(styles.toolbar)}>
          <button
            type="button"
            {...stylex.props(styles.button, styles.buttonPrimary)}
            disabled={busy === 'terbit'}
            onClick={() => void handlePublish()}
          >
            {busy === 'terbit'
              ? 'Menerbitkan…'
              : isPublished
                ? 'Perbarui Terbitan'
                : 'Terbitkan'}
          </button>
          {project.publish.slug && !project.publish.withdrawn ? (
            <button
              type="button"
              {...stylex.props(styles.button, styles.buttonDanger)}
              disabled={busy === 'cabut'}
              onClick={() => void handleWithdraw()}
            >
              Cabut Terbitan
            </button>
          ) : null}
          {publicLink && isPublished ? (
            <>
              <button
                type="button"
                {...stylex.props(styles.button)}
                onClick={() =>
                  void copyText(publicLink).then((ok) => setCopied(ok ? 'publik' : ''))
                }
              >
                {copied === 'publik' ? 'Tautan Tersalin' : 'Salin Tautan Publik'}
              </button>
              <a href={publicLink} target="_blank" rel="noreferrer" {...stylex.props(styles.button)}>
                Buka Tautan Publik
              </a>
            </>
          ) : null}
        </div>
        <p {...stylex.props(styles.meta)}>
          Terbit adalah salinan: mengubah proyek sesudah terbit tidak mengubah halaman tamu
          sampai Anda menekan Perbarui Terbitan.
        </p>
      </section>

      <section {...stylex.props(digitalStyles.settingsSection)}>
        <h2 {...stylex.props(digitalStyles.sectionTitleSettings)}>RSVP &amp; Ucapan Masuk</h2>
        {config && user && project.publish.invitationId ? (
          <>
            <button
              type="button"
              {...stylex.props(styles.button)}
              disabled={busy === 'respons'}
              onClick={() => void loadOwnerResponses()}
            >
              Muat RSVP &amp; Ucapan dari Server
            </button>
            {ownerResponses ? (
              ownerResponses.length > 0 ? (
                <div {...stylex.props(digitalStyles.responseList)}>
                  {ownerResponses.map((response) => (
                    <article key={`${response.kind}-${response.id}`} {...stylex.props(digitalStyles.wishCard)}>
                      <p {...stylex.props(digitalStyles.wishName)}>{response.name}</p>
                      <p {...stylex.props(digitalStyles.wishMeta)}>
                        {response.kind === 'rsvp'
                          ? `RSVP ${attendanceLabel(response.attendance)}${response.guestCount ? ` · ${response.guestCount} orang` : ''}`
                          : 'Ucapan'}
                        {' · '}
                        {new Intl.DateTimeFormat('id-ID', {
                          day: 'numeric', month: 'long', year: 'numeric',
                          hour: '2-digit', minute: '2-digit',
                        }).format(new Date(response.createdAt))}
                      </p>
                      {response.message ? (
                        <p {...stylex.props(digitalStyles.wishMessage)}>{response.message}</p>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <p {...stylex.props(styles.meta)}>Belum ada RSVP atau ucapan masuk.</p>
              )
            ) : null}
          </>
        ) : (
          <p {...stylex.props(styles.meta)}>
            Sesudah diterbitkan dan masuk akun penerbit, RSVP dan ucapan tamu tampil di sini.
          </p>
        )}

        <h3>Contoh Pratinjau Lokal</h3>
        <p {...stylex.props(styles.meta)}>
          RSVP/ucapan yang diisi lewat pratinjau lokal tersimpan hanya di perangkat ini dan
          belum terkirim ke server.
        </p>
        {localResponses.length > 0 ? (
          <div {...stylex.props(digitalStyles.responseList)}>
            {localResponses.map((response) => (
              <article key={response.id} {...stylex.props(digitalStyles.wishCard)}>
                <p {...stylex.props(digitalStyles.wishName)}>{response.name}</p>
                <p {...stylex.props(digitalStyles.wishMeta)}>
                  {response.kind === 'rsvp'
                    ? `Contoh RSVP ${attendanceLabel(response.attendance)}${response.guestCount ? ` · ${response.guestCount} orang` : ''}`
                    : 'Contoh ucapan'}
                  {' · belum terkirim'}
                </p>
                {response.message ? (
                  <p {...stylex.props(digitalStyles.wishMessage)}>{response.message}</p>
                ) : null}
                <button
                  type="button"
                  {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                  onClick={() =>
                    void runBusy('hapus-contoh', async () => {
                      await deleteLocalResponse(db, response.id);
                      setLocalResponses(await listLocalResponses(db, projectId));
                    })
                  }
                >
                  Hapus Contoh
                </button>
              </article>
            ))}
          </div>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada contoh lokal.</p>
        )}
      </section>
    </main>
  );
}
