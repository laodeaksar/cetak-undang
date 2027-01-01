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
import { Alert, Button, EmptyState, LinkButton, Modal, PageHeader, SelectField, TextField, UploadField, Wordmark } from '@/components';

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
      <PageHeader
        title={<Wordmark>CetakUndang</Wordmark>}
        description="Desain undangan, label nama tamu, dan undangan digital dari satu proyek. Data tersimpan di browser perangkat ini, tanpa login."
        actions={
          <>
            <span {...stylex.props(styles.spacer)} />
            <LinkButton size="sm" to="/bantuan">
              Bantuan
            </LinkButton>
            <span {...stylex.props(styles.saveStatus)} role="status">
              {saveState === 'saving'
                ? 'Menyimpan…'
                : saveState === 'saved' && savedAt
                  ? `Tersimpan otomatis · ${formatDateTime(savedAt)}`
                  : 'Tersimpan otomatis di browser ini'}
            </span>
          </>
        }
      />

      {remindBackup ? (
        <div {...stylex.props(styles.reminder)} role="note">
          <p {...stylex.props(styles.reminderText)}>
            <strong>Belum ada cadangan terbaru.</strong> Data proyek hanya ada di
            browser ini. Unduh file cadangan agar proyek tidak hilang bila data
            browser dibersihkan.
          </p>
          <Button variant="primary"  onClick={handleExport}>
            Unduh Cadangan
          </Button>
          <Button
            
            onClick={() =>
              void setMeta(db, BACKUP_REMINDER_DISMISSED_META_KEY, new Date().toISOString())
            }
          >
            Nanti Saja
          </Button>
        </div>
      ) : null}

      {notice ? (
        <div {...stylex.props(styles.successNotice)} role="status">
          <p {...stylex.props(styles.reminderText)}>{notice}</p>
          <Button  onClick={() => setNotice(null)}>
            Tutup
          </Button>
        </div>
      ) : null}

      {mounted && projects.length === 0 ? null : (
      <div {...stylex.props(styles.toolbar)}>
        <input
          {...stylex.props(styles.input, styles.search)}
          type="search"
          placeholder="Cari proyek"
          aria-label="Cari proyek"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button variant="primary"  onClick={() => setShowCreate(true)}>
          Buat Proyek Baru
        </Button>
        <Button  onClick={handleExport}>
          Ekspor Cadangan
        </Button>
        <Button  onClick={() => setShowImport(true)}>
          Impor Cadangan
        </Button>
      </div>
      )}

      {!mounted ? (
        <p>Memuat proyek…</p>
      ) : projects.length === 0 ? (
        <EmptyState
          title="Belum ada proyek"
          description="Buat proyek undangan pertama, atau impor file cadangan yang sudah ada."
          action={
            <>
              <Button variant="primary" onClick={() => setShowCreate(true)}>
                Buat Proyek Baru
              </Button>
              <Button onClick={() => setShowImport(true)}>Impor Cadangan</Button>
            </>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState title={`Tidak ada proyek yang cocok dengan pencarian “${query}”.`} />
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
                <LinkButton variant="primary" size="sm"
                  
                  to="/proyek/$id"
                  params={{ id: project.id }}
                >
                  Buka
                </LinkButton>
                <Button size="sm"
                  
                  onClick={() =>
                    void runSaving(async () => {
                      await duplicateProject(db, project.id);
                    }, `Proyek “${project.name}” berhasil diduplikat.`)
                  }
                >
                  Duplikat
                </Button>
                <Button size="sm"  onClick={() => setRenaming(project)}>
                  Ganti Nama
                </Button>
                <Button variant="danger" size="sm"  onClick={() => setDeleting(project)}>
                  Hapus
                </Button>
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
        <Modal
          open
          role="alertdialog"
          title="Hapus proyek ini?"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button  onClick={() => setDeleting(null)}>
                Batal
              </Button>
              <Button variant="danger"
                
                onClick={() => {
                  const project = deleting;
                  setDeleting(null);
                  void runSaving(async () => {
                    await deleteProject(db, project.id);
                  }, `Proyek “${project.name}” berhasil dihapus.`);
                }}
              >
                Ya, Hapus
              </Button>
            </>
          }
        >
          <p>
            Proyek <strong>{deleting.name}</strong> beserta data terkaitnya akan dihapus
            dari browser ini. Tindakan ini tidak bisa dibatalkan.
          </p>
        </Modal>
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
    <Modal
      open
      title="Buat Proyek Baru"
      onClose={props.onClose}
      footer={
        <>
          <Button onClick={props.onClose}>Batal</Button>
          <Button variant="primary" onClick={() => void submit()}>
            Buat Proyek
          </Button>
        </>
      }
    >
      {error ? <Alert variant="error">{error}</Alert> : null}
      <TextField
        label="Nama proyek"
        id="project-name"
        ref={nameRef}
        type="text"
        placeholder="Contoh: Pernikahan Andi & Sari"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <SelectField
        label="Jenis acara"
        id="event-type"
        value={eventType}
        onChange={(event) => setEventType(event.target.value as EventType)}
      >
        {EVENT_TYPES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Ukuran kertas undangan"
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
      </SelectField>
        {presetId === 'bebas' ? (
          <div {...stylex.props(styles.dialogRow)}>
            <div {...stylex.props(styles.dialogRowField)}>
              <TextField
                compact
                label="Lebar (mm)"
                id="custom-width"
                type="number"
                min="1"
                value={customWidth}
                onChange={(event) => setCustomWidth(event.target.value)}
              />
            </div>
            <div {...stylex.props(styles.dialogRowField)}>
              <TextField
                compact
                label="Tinggi (mm)"
                id="custom-height"
                type="number"
                min="1"
                value={customHeight}
                onChange={(event) => setCustomHeight(event.target.value)}
              />
            </div>
          </div>
        ) : null}
    </Modal>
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
    <Modal
      open
      title="Ganti Nama Proyek"
      onClose={props.onClose}
      footer={
        <>
          <Button onClick={props.onClose}>Batal</Button>
          <Button
            variant="primary"
            onClick={() => {
              if (!name.trim()) {
                setError('Nama proyek wajib diisi.');
                return;
              }
              void props.onRename(name.trim());
            }}
          >
            Simpan
          </Button>
        </>
      }
    >
      {error ? <Alert variant="error">{error}</Alert> : null}
      <TextField
        label="Nama proyek"
        id="rename-name"
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </Modal>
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
    <Modal
      open
      title="Impor Cadangan"
      onClose={props.onClose}
      footer={
        <>
          <Button onClick={props.onClose}>Batal</Button>
          <Button
            variant="primary"
            disabled={!backup}
            onClick={() => backup && void props.onImport(backup)}
          >
            {summary && props.existingProjectCount > 0
              ? 'Ya, Ganti Semua Data'
              : 'Pulihkan Cadangan'}
          </Button>
        </>
      }
    >
      <p>Pilih file cadangan CetakUndang (.json) yang pernah diekspor.</p>
      {error ? <Alert variant="error">{error}</Alert> : null}
        <UploadField
          label="File cadangan"
          buttonLabel="Pilih File Cadangan"
          accept="application/json,.json"
          onFiles={(files) => {
            const file = files?.[0];
            if (file) void handleFile(file);
          }}
        />
        {summary ? (
          <>
            <p>
              Cadangan dibuat {formatDateTime(summary.exportedAt)}, berisi{' '}
              <strong>{summary.projectCount} proyek</strong> dan {summary.guestCount} tamu.
            </p>
            {props.existingProjectCount > 0 ? (
              <Alert variant="warning">
                <strong>Perhatian:</strong> impor akan <strong>mengganti seluruh data</strong>{' '}
                di browser ini, termasuk {props.existingProjectCount} proyek yang ada
                sekarang. Ekspor cadangan dulu bila data sekarang masih dibutuhkan.
              </Alert>
            ) : null}
          </>
        ) : null}
    </Modal>
  );
}
