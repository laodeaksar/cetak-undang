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
import { formatDateTimeSafe, safeMediaUrl } from '@/domain/safety';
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
import { ArrowLeft, Eye } from 'lucide-react';
import { Alert, AnchorButton, BackLink, Badge, Button, Card, CheckboxField, EmptyState, HeaderPage, LinkButton, TextField, UploadField } from '@/components';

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
        <p {...stylex.props(styles.loadingText)}>Memuat undangan digital…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <HeaderPage
          title="Digital"
          description="Atur galeri, amplop digital, musik, RSVP, ucapan, dan tautan undangan."
          showProjectMenu={false}
          back={
            <BackLink to="/" aria-label="Kembali ke daftar proyek">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Daftar Proyek</span>
            </BackLink>
          }
        />
        <EmptyState title="Proyek tidak ditemukan" />
      </main>
    );
  }

  const qrisAsset = settings.qrisAssetId ? assetById.get(settings.qrisAssetId) : undefined;
  const musicAsset = settings.musicAssetId ? assetById.get(settings.musicAssetId) : undefined;
  const isPublished = Boolean(project.publish.slug && project.publish.publishedAt && !project.publish.withdrawn);

  return (
    <main {...stylex.props(styles.page)}>
      <HeaderPage
        title="Digital"
        back={
          <BackLink
            to="/proyek/$id"
            params={{ id: project.id }}
            aria-label="Kembali ke ringkasan proyek"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Ringkasan Proyek</span>
          </BackLink>
        }
        description={`${project.name} · Atur galeri, amplop, musik, RSVP, dan ucapan tanpa login.`}
        status={
          isPublished
            ? `Terbit: ${project.publish.slug}`
            : project.publish.withdrawn
              ? 'Terbitan dicabut'
              : 'Belum diterbitkan'
        }
        actions={
          <LinkButton
            variant="primary"
            size="sm"
            leftIcon={<Eye size={16} aria-hidden="true" />}
            to="/proyek/$id/digital/pratinjau"
            params={{ id: project.id }}
          >
            Pratinjau
          </LinkButton>
        }
      />
      {error ? <Alert variant="error">{error}</Alert> : null}
      {message ? <Alert variant="success">{message}</Alert> : null}

      <Card title="Bagian yang Tampil">
        <p {...stylex.props(digitalStyles.sectionText)}>
          Klik kartu untuk mengaktifkan atau mematikan bagian. Bagian aktif tetapi kosong tidak tampil ke tamu.
        </p>
        <div {...stylex.props(digitalStyles.checkGrid)}>
          {SECTION_LABELS.map((item) => {
            const active = settings.sections[item.key];
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  void updateSettings({
                    ...settings,
                    sections: { ...settings.sections, [item.key]: !active },
                  })
                }
                {...stylex.props(
                  digitalStyles.sectionSelectCard,
                  active && digitalStyles.sectionSelectCardActive,
                )}
              >
                <span {...stylex.props(digitalStyles.sectionSelectTitle)}>{item.label}</span>
                <span {...stylex.props(digitalStyles.sectionSelectHint)}>{item.hint}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Galeri Foto">
        <p {...stylex.props(digitalStyles.sectionText)}>
          Unggah foto pilihan; foto diperkecil otomatis agar halaman tamu ringan dan ikut
          file cadangan.
        </p>
        <UploadField
          label="Foto galeri"
          buttonLabel="Pilih Foto"
          accept="image/*"
          multiple
          disabled={busy === 'galeri'}
          onFiles={(files) => void handleGalleryFiles(files)}
        />
        {settings.galleryAssetIds.length > 0 ? (
          <div {...stylex.props(digitalStyles.thumbGrid)}>
            {settings.galleryAssetIds.map((id) => {
              const asset = assetById.get(id);
              const safeUrl = asset ? safeMediaUrl(asset.dataUrl, 'image') : null;
              if (!asset || !safeUrl) return null;
              return (
                <div key={id} {...stylex.props(digitalStyles.thumbCard)}>
                  <img src={safeUrl} alt={asset.originalFileName} {...stylex.props(digitalStyles.thumbImage)} />
                  <span {...stylex.props(styles.meta)}>{asset.originalFileName}</span>
                  <Button variant="danger" size="sm"
                    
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
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada foto galeri.</p>
        )}
      </Card>

      <Card title="Amplop Digital">
        <p {...stylex.props(digitalStyles.sectionText)}>
          Isi rekening bank/e-wallet. Tamu bisa menyalin nomornya dengan satu ketukan.
        </p>
        {settings.envelopeAccounts.map((account) => {
          const accountError = validateEnvelopeAccount(account);
          return (
            <div key={account.id} {...stylex.props(digitalStyles.envelopeCard)}>
              <div {...stylex.props(digitalStyles.accountGrid)}>
                <TextField compact label="Bank / e-wallet"
                    
                    value={account.provider}
                    placeholder="Contoh: BRI / DANA"
                    onChange={(event) => updateAccount(account.id, { provider: event.target.value })}
                   />
                <TextField compact label="Nomor rekening / e-wallet"
                    
                    value={account.accountNumber}
                    inputMode="numeric"
                    placeholder="Contoh: 1234567890"
                    onChange={(event) => updateAccount(account.id, { accountNumber: event.target.value })}
                   />
                <TextField compact label="Nama pemilik"
                    
                    value={account.accountName}
                    placeholder="Nama sesuai rekening"
                    onChange={(event) => updateAccount(account.id, { accountName: event.target.value })}
                   />
                <Button variant="danger"
                  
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
                </Button>
              </div>
              {accountError ? <p {...stylex.props(styles.meta)}>{accountError}</p> : null}
            </div>
          );
        })}
        <div {...stylex.props(styles.toolbar)}>
          <Button
            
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
          </Button>
        </div>
        <UploadField
          label="Gambar QRIS (boleh kosong)"
          buttonLabel="Pilih Gambar QRIS"
          accept="image/*"
          disabled={busy === 'qris'}
          onFiles={(files) => void handleQrisFile(files?.[0])}
        />
        {qrisAsset && safeMediaUrl(qrisAsset.dataUrl, 'image') ? (
          <>
            <img
              src={safeMediaUrl(qrisAsset.dataUrl, 'image')!}
              alt="Gambar QRIS tersimpan"
              {...stylex.props(digitalStyles.qrisImage)}
            />
            <div {...stylex.props(styles.toolbar)}>
              <Button variant="danger" size="sm"
                
                onClick={() =>
                  void runBusy('hapus-qris', async () => {
                    await deleteDigitalAsset(db, qrisAsset.id);
                    setAssets((list) => list.filter((item) => item.id !== qrisAsset.id));
                    await updateSettings({ ...settings, qrisAssetId: null });
                  })
                }
              >
                Hapus QRIS
              </Button>
            </div>
          </>
        ) : null}
      </Card>

      <Card title="Musik Latar">
        <p {...stylex.props(digitalStyles.sectionText)}>
          Unggah musik milik Anda sendiri atau yang berlisensi bebas (maksimal 10 MB).
          CetakUndang tidak menyediakan musik berhak cipta bawaan. Musik mulai sesudah tamu
          menekan Buka Undangan dan bisa dibisukan.
        </p>
        <UploadField
          label="Musik latar"
          buttonLabel="Pilih Musik"
          accept="audio/*"
          disabled={busy === 'musik'}
          onFiles={(files) => void handleMusicFile(files?.[0])}
        />
        {musicAsset && safeMediaUrl(musicAsset.dataUrl, 'audio') ? (
          <>
            <p {...stylex.props(styles.meta)}>{musicAsset.originalFileName}</p>
            <audio
              controls
              src={safeMediaUrl(musicAsset.dataUrl, 'audio')!}
              {...stylex.props(digitalStyles.audioPlayer)}
            />
            <TextField label="Judul musik (boleh kosong)"
                
                value={settings.musicTitle}
                onChange={(event) =>
                  void updateSettings({ ...settings, musicTitle: event.target.value })
                }
               />
            <Button variant="danger" size="sm"
              
              onClick={() =>
                void runBusy('hapus-musik', async () => {
                  await deleteDigitalAsset(db, musicAsset.id);
                  setAssets((list) => list.filter((item) => item.id !== musicAsset.id));
                  await updateSettings({ ...settings, musicAssetId: null, musicTitle: '' });
                })
              }
            >
              Hapus Musik
            </Button>
          </>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada musik.</p>
        )}
      </Card>

      <Card title="Alamat Tautan & Pratinjau">
        <TextField label="Alamat tautan (slug)"
            
            value={settings.slug}
            placeholder="andi-sari"
            onChange={(event) =>
              void updateSettings({ ...settings, slug: event.target.value.toLowerCase() })
            }
           />
        {slugError ? (
          <Alert variant="error">{slugError}</Alert>
        ) : (
          <p {...stylex.props(digitalStyles.slugPreview)}>Tautan publik: {publicLink}</p>
        )}
        <TextField label="Nama tamu untuk pratinjau"
            
            value={previewGuest}
            placeholder="Contoh: Bapak Ahmad"
            onChange={(event) => setPreviewGuest(event.target.value)}
           />
        <div {...stylex.props(styles.toolbar)}>
          <LinkButton variant="primary"
            to="/proyek/$id/digital/pratinjau"
            params={{ id: project.id }}
            search={{ to: previewGuest || undefined }}
            
          >
            Pratinjau seperti Tamu
          </LinkButton>
          {previewSnapshot ? (
            <span {...stylex.props(styles.meta)}>
              Pratinjau lokal tanpa login dan tanpa server, persis tampilan tamu.
            </span>
          ) : null}
        </div>
      </Card>

      <Card title="Tautan per Tamu">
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
          <Alert variant="error">{slugError}</Alert>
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
                  <Button size="sm"
                    
                    onClick={() =>
                      void copyText(link).then((ok) => setCopied(ok ? guest.id : ''))
                    }
                  >
                    {copied === guest.id ? 'Tersalin' : 'Salin Tautan'}
                  </Button>
                  <AnchorButton
                    size="sm"
                    href={whatsappShareLink(link, summary?.title ?? project.name, guest.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Kirim WhatsApp
                  </AnchorButton>
                  <LinkButton size="sm"
                    to="/proyek/$id/digital/pratinjau"
                    params={{ id: project.id }}
                    search={{ to: guest.name }}
                    
                  >
                    Pratinjau
                  </LinkButton>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Terbitkan Undangan">
        {!config ? (
          <Alert variant="warning">{SUPABASE_NOT_CONFIGURED_MESSAGE}</Alert>
        ) : user ? (
          <p {...stylex.props(styles.meta)}>
            Masuk sebagai <strong>{user.email}</strong>.{' '}
            <Button size="sm"
              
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
            </Button>
          </p>
        ) : (
          <>
            <p {...stylex.props(digitalStyles.sectionText)}>
              Masuk atau daftar hanya untuk menerbitkan. Desain, label, dan pengaturan tetap
              tanpa login.
            </p>
            <div {...stylex.props(templateStyles.formGrid)}>
              <TextField compact label="Email"
                  
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                 />
              <TextField compact label="Kata sandi"
                  
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                 />
            </div>
            <div {...stylex.props(styles.toolbar)}>
              <Button variant="primary"
                
                disabled={busy === 'masuk'}
                onClick={() =>
                  void runBusy('masuk', async () => {
                    setUser(await signInPublisher(config, email, password));
                    setMessage('Berhasil masuk. Sekarang undangan bisa diterbitkan.');
                  })
                }
              >
                Masuk
              </Button>
              <Button
                
                disabled={busy === 'daftar'}
                onClick={() =>
                  void runBusy('daftar', async () => {
                    setMessage(await signUpPublisher(config, email, password));
                    setUser(await getPublishUser(config));
                  })
                }
              >
                Daftar Akun
              </Button>
              <Button
                
                disabled={busy === 'tautan-email'}
                onClick={() =>
                  void runBusy('tautan-email', async () => {
                    setMessage(
                      await signInPublisherWithEmailLink(
                        config,
                        email,
                        `${window.location.origin}${window.location.pathname}`,
                      ),
                    );
                  })
                }
              >
                Kirim Tautan Masuk ke Email
              </Button>
            </div>
          </>
        )}
        <div {...stylex.props(styles.toolbar)}>
          <Button variant="primary"
            
            disabled={busy === 'terbit'}
            onClick={() => void handlePublish()}
          >
            {busy === 'terbit'
              ? 'Menerbitkan…'
              : isPublished
                ? 'Perbarui Terbitan'
                : 'Terbitkan'}
          </Button>
          {project.publish.slug && !project.publish.withdrawn ? (
            <Button variant="danger"
              
              disabled={busy === 'cabut'}
              onClick={() => void handleWithdraw()}
            >
              Cabut Terbitan
            </Button>
          ) : null}
          {publicLink && isPublished ? (
            <>
              <Button
                
                onClick={() =>
                  void copyText(publicLink).then((ok) => setCopied(ok ? 'publik' : ''))
                }
              >
                {copied === 'publik' ? 'Tautan Tersalin' : 'Salin Tautan Publik'}
              </Button>
              <AnchorButton href={publicLink} target="_blank" rel="noopener noreferrer">
                Buka Tautan Publik
              </AnchorButton>
            </>
          ) : null}
        </div>
        <p {...stylex.props(styles.meta)}>
          Terbit adalah salinan: mengubah proyek sesudah terbit tidak mengubah halaman tamu
          sampai Anda menekan Perbarui Terbitan.
        </p>
      </Card>

      <Card title="RSVP & Ucapan Masuk">
        {config && user && project.publish.invitationId ? (
          <>
            <Button
              
              disabled={busy === 'respons'}
              onClick={() => void loadOwnerResponses()}
            >
              Muat RSVP &amp; Ucapan dari Server
            </Button>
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
                        {formatDateTimeSafe(response.createdAt)}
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
                <Button variant="danger" size="sm"
                  
                  onClick={() =>
                    void runBusy('hapus-contoh', async () => {
                      await deleteLocalResponse(db, response.id);
                      setLocalResponses(await listLocalResponses(db, projectId));
                    })
                  }
                >
                  Hapus Contoh
                </Button>
              </article>
            ))}
          </div>
        ) : (
          <p {...stylex.props(styles.meta)}>Belum ada contoh lokal.</p>
        )}
      </Card>
    </main>
  );
}
