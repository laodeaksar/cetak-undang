import { Link } from '@tanstack/react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EVENT_TYPES,
  PAPER_PRESETS,
  eventTypeLabel,
  type EventType,
  type PaperSize,
  type Project,
} from '@/domain/project';
import {
  BACKUP_REMINDER_DISMISSED_META_KEY,
  LAST_BACKUP_META_KEY,
  exportBackup,
  importBackup,
  parseBackup,
  shouldRemindBackup,
  summarizeBackup,
  type BackupFile,
} from '@/storage/backup';
import { db, getMeta, setMeta } from '@/storage/db';
import {
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  renameProject,
  searchProjects,
} from '@/storage/projects';

type SaveState = 'idle' | 'saving' | 'saved';

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function ProjectListPage() {
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  const projects = useLiveQuery(
    async () => (mounted ? listProjects(db) : []),
    [mounted],
    [] as Project[],
  );
  const meta = useLiveQuery(
    async () => {
      if (!mounted) return { lastBackupAt: null, dismissedAt: null };
      return {
        lastBackupAt: await getMeta(db, LAST_BACKUP_META_KEY),
        dismissedAt: await getMeta(db, BACKUP_REMINDER_DISMISSED_META_KEY),
      };
    },
    [mounted],
    { lastBackupAt: null as string | null, dismissedAt: null as string | null },
  );

  const visible = useMemo(() => searchProjects(projects, query), [projects, query]);
  const remindBackup = shouldRemindBackup({
    projectCount: projects.length,
    lastBackupAt: meta.lastBackupAt,
    reminderDismissedAt: meta.dismissedAt,
  });

  async function runSaving(action: () => Promise<void>, doneMessage?: string) {
    setSaveState('saving');
    try {
      await action();
      setSaveState('saved');
      setSavedAt(new Date().toISOString());
      if (doneMessage) setNotice(doneMessage);
    } catch (error) {
      setSaveState('idle');
      setNotice(error instanceof Error ? error.message : 'Terjadi kesalahan.');
    }
  }

  async function handleExport() {
    await runSaving(async () => {
      const backup = await exportBackup(db);
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cetakundang-cadangan-${backup.exportedAt.slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    }, 'File cadangan berhasil diunduh. Simpan di tempat yang aman.');
  }

  return (
    <main className="page">
      <header className="app-header">
        <h1>CetakUndang</h1>
        <span className="spacer" />
        <span className="save-status" role="status">
          {saveState === 'saving'
            ? 'Menyimpan…'
            : saveState === 'saved' && savedAt
              ? `Tersimpan otomatis · ${formatDateTime(savedAt)}`
              : 'Tersimpan otomatis di browser ini'}
        </span>
        <p className="tagline">
          Desain undangan, label nama tamu, dan undangan digital dari satu proyek.
          Data tersimpan di browser perangkat ini, tanpa login.
        </p>
      </header>

      {remindBackup ? (
        <div className="reminder" role="note">
          <p>
            <strong>Belum ada cadangan terbaru.</strong> Data proyek hanya ada di
            browser ini. Unduh file cadangan agar proyek tidak hilang bila data
            browser dibersihkan.
          </p>
          <button type="button" className="primary" onClick={handleExport}>
            Unduh Cadangan
          </button>
          <button
            type="button"
            onClick={() =>
              void setMeta(db, BACKUP_REMINDER_DISMISSED_META_KEY, new Date().toISOString())
            }
          >
            Nanti Saja
          </button>
        </div>
      ) : null}

      {notice ? (
        <div className="reminder" role="status">
          <p>{notice}</p>
          <button type="button" onClick={() => setNotice(null)}>
            Tutup
          </button>
        </div>
      ) : null}

      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Cari proyek…"
          aria-label="Cari proyek"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="button" className="primary" onClick={() => setShowCreate(true)}>
          Buat Proyek Baru
        </button>
        <button type="button" onClick={handleExport}>
          Ekspor Cadangan
        </button>
        <button type="button" onClick={() => setShowImport(true)}>
          Impor Cadangan
        </button>
      </div>

      {!mounted ? (
        <p>Memuat proyek…</p>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <p>
            <strong>Belum ada proyek.</strong>
          </p>
          <p>Buat proyek undangan pertama, atau impor file cadangan yang sudah ada.</p>
          <button type="button" className="primary" onClick={() => setShowCreate(true)}>
            Buat Proyek Baru
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <p>Tidak ada proyek yang cocok dengan pencarian “{query}”.</p>
        </div>
      ) : (
        <section className="project-grid" aria-label="Daftar proyek">
          {visible.map((project) => (
            <article key={project.id} className="project-card">
              <h2>{project.name}</h2>
              <p className="meta">
                {eventTypeLabel(project.eventType)} · Kertas {project.paper.label} (
                {project.paper.widthMm} × {project.paper.heightMm} mm)
              </p>
              <p className="meta">Terakhir diubah {formatDateTime(project.updatedAt)}</p>
              <div className="actions">
                <Link
                  className="button primary"
                  to="/proyek/$id"
                  params={{ id: project.id }}
                >
                  Buka
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    void runSaving(async () => {
                      await duplicateProject(db, project.id);
                    }, `Proyek “${project.name}” berhasil diduplikat.`)
                  }
                >
                  Duplikat
                </button>
                <button type="button" onClick={() => setRenaming(project)}>
                  Ganti Nama
                </button>
                <button type="button" className="danger" onClick={() => setDeleting(project)}>
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {showCreate ? (
        <CreateProjectDialog
          onClose={() => setShowCreate(false)}
          onCreate={async (input) => {
            await runSaving(async () => {
              await createProject(db, input);
            }, `Proyek “${input.name}” berhasil dibuat.`);
            setShowCreate(false);
          }}
        />
      ) : null}

      {renaming ? (
        <RenameProjectDialog
          project={renaming}
          onClose={() => setRenaming(null)}
          onRename={async (name) => {
            await runSaving(async () => {
              await renameProject(db, renaming.id, name);
            });
            setRenaming(null);
          }}
        />
      ) : null}

      {deleting ? (
        <div className="dialog-backdrop" role="presentation">
          <div className="dialog" role="alertdialog" aria-modal="true" aria-label="Hapus proyek">
            <h2>Hapus proyek ini?</h2>
            <p>
              Proyek <strong>{deleting.name}</strong> beserta data terkaitnya akan
              dihapus dari browser ini. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="actions">
              <button type="button" onClick={() => setDeleting(null)}>
                Batal
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  const project = deleting;
                  setDeleting(null);
                  void runSaving(async () => {
                    await deleteProject(db, project.id);
                  }, `Proyek “${project.name}” berhasil dihapus.`);
                }}
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showImport ? (
        <ImportBackupDialog
          existingProjectCount={projects.length}
          onClose={() => setShowImport(false)}
          onImport={async (backup) => {
            await runSaving(async () => {
              await importBackup(db, backup);
            }, 'Cadangan berhasil dipulihkan.');
            setShowImport(false);
          }}
        />
      ) : null}
    </main>
  );
}

function CreateProjectDialog(props: {
  onClose: () => void;
  onCreate: (input: { name: string; eventType: EventType; paper: PaperSize }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [eventType, setEventType] = useState<EventType>('pernikahan');
  const [presetId, setPresetId] = useState(PAPER_PRESETS[0]?.presetId ?? '12x18');
  const [customWidth, setCustomWidth] = useState('120');
  const [customHeight, setCustomHeight] = useState('180');
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => nameRef.current?.focus(), []);

  async function submit() {
    const paper: PaperSize =
      presetId === 'bebas'
        ? {
            presetId: 'bebas',
            label: 'Ukuran bebas',
            widthMm: Number(customWidth),
            heightMm: Number(customHeight),
          }
        : (PAPER_PRESETS.find((preset) => preset.presetId === presetId) ??
          PAPER_PRESETS[0]!);
    if (!name.trim()) {
      setError('Nama proyek wajib diisi.');
      return;
    }
    if (!(paper.widthMm > 0) || !(paper.heightMm > 0)) {
      setError('Lebar dan tinggi kertas harus lebih dari 0 mm.');
      return;
    }
    await props.onCreate({ name: name.trim(), eventType, paper });
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Buat proyek baru">
        <h2>Buat Proyek Baru</h2>
        {error ? <p className="error">{error}</p> : null}
        <div className="field">
          <label htmlFor="project-name">Nama proyek</label>
          <input
            id="project-name"
            ref={nameRef}
            type="text"
            placeholder="Contoh: Pernikahan Andi & Sari"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="event-type">Jenis acara</label>
          <select
            id="event-type"
            value={eventType}
            onChange={(event) => setEventType(event.target.value as EventType)}
          >
            {EVENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="paper-preset">Ukuran kertas undangan</label>
          <select
            id="paper-preset"
            value={presetId}
            onChange={(event) => setPresetId(event.target.value)}
          >
            {PAPER_PRESETS.map((preset) => (
              <option key={preset.presetId} value={preset.presetId}>
                {preset.label}
              </option>
            ))}
            <option value="bebas">Ukuran bebas…</option>
          </select>
        </div>
        {presetId === 'bebas' ? (
          <div className="row">
            <div className="field">
              <label htmlFor="custom-width">Lebar (mm)</label>
              <input
                id="custom-width"
                type="number"
                min="1"
                value={customWidth}
                onChange={(event) => setCustomWidth(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="custom-height">Tinggi (mm)</label>
              <input
                id="custom-height"
                type="number"
                min="1"
                value={customHeight}
                onChange={(event) => setCustomHeight(event.target.value)}
              />
            </div>
          </div>
        ) : null}
        <div className="actions">
          <button type="button" onClick={props.onClose}>
            Batal
          </button>
          <button type="button" className="primary" onClick={() => void submit()}>
            Buat Proyek
          </button>
        </div>
      </div>
    </div>
  );
}

function RenameProjectDialog(props: {
  project: Project;
  onClose: () => void;
  onRename: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(props.project.name);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Ganti nama proyek">
        <h2>Ganti Nama Proyek</h2>
        {error ? <p className="error">{error}</p> : null}
        <div className="field">
          <label htmlFor="rename-name">Nama proyek</label>
          <input
            id="rename-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="actions">
          <button type="button" onClick={props.onClose}>
            Batal
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              if (!name.trim()) {
                setError('Nama proyek wajib diisi.');
                return;
              }
              void props.onRename(name.trim());
            }}
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}

function ImportBackupDialog(props: {
  existingProjectCount: number;
  onClose: () => void;
  onImport: (backup: BackupFile) => Promise<void>;
}) {
  const [backup, setBackup] = useState<BackupFile | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setBackup(null);
    try {
      const text = await file.text();
      setBackup(parseBackup(text));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'File cadangan tidak valid.');
    }
  }

  const summary = backup ? summarizeBackup(backup) : null;

  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Impor cadangan">
        <h2>Impor Cadangan</h2>
        <p>Pilih file cadangan CetakUndang (.json) yang pernah diekspor.</p>
        {error ? <p className="error">{error}</p> : null}
        <div className="field">
          <label htmlFor="backup-file">File cadangan</label>
          <input
            id="backup-file"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
        </div>
        {summary ? (
          <>
            <p>
              Cadangan dibuat {formatDateTime(summary.exportedAt)}, berisi{' '}
              <strong>{summary.projectCount} proyek</strong> dan {summary.guestCount} tamu.
            </p>
            {props.existingProjectCount > 0 ? (
              <p className="warning">
                <strong>Perhatian:</strong> impor akan <strong>mengganti seluruh data</strong>{' '}
                di browser ini, termasuk {props.existingProjectCount} proyek yang ada
                sekarang. Ekspor cadangan dulu bila data sekarang masih dibutuhkan.
              </p>
            ) : null}
          </>
        ) : null}
        <div className="actions">
          <button type="button" onClick={props.onClose}>
            Batal
          </button>
          <button
            type="button"
            className="primary"
            disabled={!backup}
            onClick={() => backup && void props.onImport(backup)}
          >
            {summary && props.existingProjectCount > 0
              ? 'Ya, Ganti Semua Data'
              : 'Pulihkan Cadangan'}
          </button>
        </div>
      </div>
    </div>
  );
}
