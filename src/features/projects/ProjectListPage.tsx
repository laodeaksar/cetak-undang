import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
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
    <main {...stylex.props(styles.page)}>
      <header {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>CetakUndang</h1>
        <span {...stylex.props(styles.spacer)} />
        <Link to="/bantuan" {...stylex.props(styles.button, styles.buttonSmall)}>
          Bantuan
        </Link>
        <span {...stylex.props(styles.saveStatus)} role="status">
          {saveState === 'saving'
            ? 'Menyimpan…'
            : saveState === 'saved' && savedAt
              ? `Tersimpan otomatis · ${formatDateTime(savedAt)}`
              : 'Tersimpan otomatis di browser ini'}
        </span>
        <p {...stylex.props(styles.tagline)}>
          Desain undangan, label nama tamu, dan undangan digital dari satu proyek.
          Data tersimpan di browser perangkat ini, tanpa login.
        </p>
      </header>

      {remindBackup ? (
        <div {...stylex.props(styles.reminder)} role="note">
          <p {...stylex.props(styles.reminderText)}>
            <strong>Belum ada cadangan terbaru.</strong> Data proyek hanya ada di
            browser ini. Unduh file cadangan agar proyek tidak hilang bila data
            browser dibersihkan.
          </p>
          <button type="button" {...stylex.props(styles.button, styles.buttonPrimary)} onClick={handleExport}>
            Unduh Cadangan
          </button>
          <button
            type="button"
            {...stylex.props(styles.button)}
            onClick={() =>
              void setMeta(db, BACKUP_REMINDER_DISMISSED_META_KEY, new Date().toISOString())
            }
          >
            Nanti Saja
          </button>
        </div>
      ) : null}

      {notice ? (
        <div {...stylex.props(styles.reminder)} role="status">
          <p {...stylex.props(styles.reminderText)}>{notice}</p>
          <button type="button" {...stylex.props(styles.button)} onClick={() => setNotice(null)}>
            Tutup
          </button>
        </div>
      ) : null}

      <div {...stylex.props(styles.toolbar)}>
        <input
          {...stylex.props(styles.input, styles.search)}
          type="search"
          placeholder="Cari proyek…"
          aria-label="Cari proyek"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="button" {...stylex.props(styles.button, styles.buttonPrimary)} onClick={() => setShowCreate(true)}>
          Buat Proyek Baru
        </button>
        <button type="button" {...stylex.props(styles.button)} onClick={handleExport}>
          Ekspor Cadangan
        </button>
        <button type="button" {...stylex.props(styles.button)} onClick={() => setShowImport(true)}>
          Impor Cadangan
        </button>
      </div>

      {!mounted ? (
        <p>Memuat proyek…</p>
      ) : projects.length === 0 ? (
        <div {...stylex.props(styles.emptyState)}>
          <p>
            <strong>Belum ada proyek.</strong>
          </p>
          <p>Buat proyek undangan pertama, atau impor file cadangan yang sudah ada.</p>
          <button type="button" {...stylex.props(styles.button, styles.buttonPrimary)} onClick={() => setShowCreate(true)}>
            Buat Proyek Baru
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div {...stylex.props(styles.emptyState)}>
          <p>Tidak ada proyek yang cocok dengan pencarian “{query}”.</p>
        </div>
      ) : (
        <section {...stylex.props(styles.projectGrid)} aria-label="Daftar proyek">
          {visible.map((project) => (
            <article key={project.id} {...stylex.props(styles.projectCard)}>
              <h2 {...stylex.props(styles.projectName)}>{project.name}</h2>
              <p {...stylex.props(styles.meta)}>
                {eventTypeLabel(project.eventType)} · Kertas {project.paper.label} (
                {project.paper.widthMm} × {project.paper.heightMm} mm)
              </p>
              <p {...stylex.props(styles.meta)}>Terakhir diubah {formatDateTime(project.updatedAt)}</p>
              <div {...stylex.props(styles.cardActions)}>
                <Link
                  {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonSmall)}
                  to="/proyek/$id"
                  params={{ id: project.id }}
                >
                  Buka
                </Link>
                <button
                  type="button"
                  {...stylex.props(styles.button, styles.buttonSmall)}
                  onClick={() =>
                    void runSaving(async () => {
                      await duplicateProject(db, project.id);
                    }, `Proyek “${project.name}” berhasil diduplikat.`)
                  }
                >
                  Duplikat
                </button>
                <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={() => setRenaming(project)}>
                  Ganti Nama
                </button>
                <button type="button" {...stylex.props(styles.button, styles.buttonDanger, styles.buttonSmall)} onClick={() => setDeleting(project)}>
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
        <div {...stylex.props(styles.dialogBackdrop)} role="presentation">
          <div {...stylex.props(styles.dialog)} role="alertdialog" aria-modal="true" aria-label="Hapus proyek">
            <h2 {...stylex.props(styles.dialogTitle)}>Hapus proyek ini?</h2>
            <p>
              Proyek <strong>{deleting.name}</strong> beserta data terkaitnya akan
              dihapus dari browser ini. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div {...stylex.props(styles.dialogActions)}>
              <button type="button" {...stylex.props(styles.button)} onClick={() => setDeleting(null)}>
                Batal
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonDanger)}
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
    <div {...stylex.props(styles.dialogBackdrop)} role="presentation">
      <div {...stylex.props(styles.dialog)} role="dialog" aria-modal="true" aria-label="Buat proyek baru">
        <h2 {...stylex.props(styles.dialogTitle)}>Buat Proyek Baru</h2>
        {error ? <p {...stylex.props(styles.error)}>{error}</p> : null}
        <div {...stylex.props(styles.field)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="project-name">Nama proyek</label>
          <input {...stylex.props(styles.input)}
            id="project-name"
            ref={nameRef}
            type="text"
            placeholder="Contoh: Pernikahan Andi & Sari"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div {...stylex.props(styles.field)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="event-type">Jenis acara</label>
          <select {...stylex.props(styles.input)}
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
        <div {...stylex.props(styles.field)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="paper-preset">Ukuran kertas undangan</label>
          <select {...stylex.props(styles.input)}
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
          <div {...stylex.props(styles.dialogRow)}>
            <div {...stylex.props(styles.field, styles.dialogRowField)}>
              <label {...stylex.props(styles.fieldLabel)} htmlFor="custom-width">Lebar (mm)</label>
              <input {...stylex.props(styles.input)}
                id="custom-width"
                type="number"
                min="1"
                value={customWidth}
                onChange={(event) => setCustomWidth(event.target.value)}
              />
            </div>
            <div {...stylex.props(styles.field, styles.dialogRowField)}>
              <label {...stylex.props(styles.fieldLabel)} htmlFor="custom-height">Tinggi (mm)</label>
              <input {...stylex.props(styles.input)}
                id="custom-height"
                type="number"
                min="1"
                value={customHeight}
                onChange={(event) => setCustomHeight(event.target.value)}
              />
            </div>
          </div>
        ) : null}
        <div {...stylex.props(styles.dialogActions)}>
          <button type="button" {...stylex.props(styles.button)} onClick={props.onClose}>
            Batal
          </button>
          <button type="button" {...stylex.props(styles.button, styles.buttonPrimary)} onClick={() => void submit()}>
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
    <div {...stylex.props(styles.dialogBackdrop)} role="presentation">
      <div {...stylex.props(styles.dialog)} role="dialog" aria-modal="true" aria-label="Ganti nama proyek">
        <h2 {...stylex.props(styles.dialogTitle)}>Ganti Nama Proyek</h2>
        {error ? <p {...stylex.props(styles.error)}>{error}</p> : null}
        <div {...stylex.props(styles.field)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="rename-name">Nama proyek</label>
          <input {...stylex.props(styles.input)}
            id="rename-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div {...stylex.props(styles.dialogActions)}>
          <button type="button" {...stylex.props(styles.button)} onClick={props.onClose}>
            Batal
          </button>
          <button
            type="button"
            {...stylex.props(styles.button, styles.buttonPrimary)}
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
    <div {...stylex.props(styles.dialogBackdrop)} role="presentation">
      <div {...stylex.props(styles.dialog)} role="dialog" aria-modal="true" aria-label="Impor cadangan">
        <h2 {...stylex.props(styles.dialogTitle)}>Impor Cadangan</h2>
        <p>Pilih file cadangan CetakUndang (.json) yang pernah diekspor.</p>
        {error ? <p {...stylex.props(styles.error)}>{error}</p> : null}
        <div {...stylex.props(styles.field)}>
          <label {...stylex.props(styles.fieldLabel)} htmlFor="backup-file">File cadangan</label>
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
              <p {...stylex.props(styles.warning)}>
                <strong>Perhatian:</strong> impor akan <strong>mengganti seluruh data</strong>{' '}
                di browser ini, termasuk {props.existingProjectCount} proyek yang ada
                sekarang. Ekspor cadangan dulu bila data sekarang masih dibutuhkan.
              </p>
            ) : null}
          </>
        ) : null}
        <div {...stylex.props(styles.dialogActions)}>
          <button type="button" {...stylex.props(styles.button)} onClick={props.onClose}>
            Batal
          </button>
          <button
            type="button"
            {...stylex.props(styles.button, styles.buttonPrimary)}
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
