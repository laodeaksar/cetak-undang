import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { eventTypeLabel } from '@/domain/project';
import { db } from '@/storage/db';
import { renameProject } from '@/storage/projects';

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function ProjectSummaryPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const project = useLiveQuery(
    async () => (mounted ? ((await db.projects.get(projectId)) ?? null) : undefined),
    [mounted, projectId],
    undefined,
  );

  function handleNameChange(value: string) {
    setNameDraft(value);
    if (timer.current) clearTimeout(timer.current);
    if (!value.trim()) return;
    setSaveState('saving');
    timer.current = setTimeout(() => {
      void renameProject(db, projectId, value)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('idle'));
    }, 600);
  }

  return (
    <main {...stylex.props(styles.page)}>
      <p>
        <Link to="/" {...stylex.props(styles.link)}>← Kembali ke daftar proyek</Link>
      </p>
      {!mounted || project === undefined ? (
        <p>Memuat proyek…</p>
      ) : project === null ? (
        <div {...stylex.props(styles.emptyState)}>
          <p>
            <strong>Proyek tidak ditemukan.</strong>
          </p>
          <p>
            Proyek ini mungkin sudah dihapus, atau data browser ini berbeda dari
            tempat proyek dibuat.
          </p>
        </div>
      ) : (
        <section {...stylex.props(styles.summaryCard)}>
          <div {...stylex.props(styles.appHeader)}>
            <h1 {...stylex.props(styles.appTitle)}>{project.name}</h1>
            <span {...stylex.props(styles.spacer)} />
            <span {...stylex.props(styles.saveStatus)} role="status">
              {saveState === 'saving'
                ? 'Menyimpan…'
                : saveState === 'saved'
                  ? 'Tersimpan otomatis'
                  : 'Tersimpan otomatis di browser ini'}
            </span>
          </div>
          <div {...stylex.props(styles.summaryField)}>
            <label htmlFor="summary-name" {...stylex.props(styles.fieldLabel)}>
              Nama proyek
            </label>
            <input {...stylex.props(styles.input)}
              id="summary-name"
              type="text"
              value={nameDraft ?? project.name}
              onChange={(event) => handleNameChange(event.target.value)}
            />
          </div>
          <dl {...stylex.props(styles.summaryList)}>
            <dt {...stylex.props(styles.summaryTerm)}>Jenis acara</dt>
            <dd {...stylex.props(styles.summaryValue)}>{eventTypeLabel(project.eventType)}</dd>
            <dt {...stylex.props(styles.summaryTerm)}>Ukuran kertas</dt>
            <dd {...stylex.props(styles.summaryValue)}>
              {project.paper.label} ({project.paper.widthMm} × {project.paper.heightMm} mm)
            </dd>
            <dt {...stylex.props(styles.summaryTerm)}>Dibuat</dt>
            <dd {...stylex.props(styles.summaryValue)}>{formatDateTime(project.createdAt)}</dd>
            <dt {...stylex.props(styles.summaryTerm)}>Terakhir diubah</dt>
            <dd {...stylex.props(styles.summaryValue)}>{formatDateTime(project.updatedAt)}</dd>
            <dt {...stylex.props(styles.summaryTerm)}>Undangan digital</dt>
            <dd {...stylex.props(styles.summaryValue)}>
              {project.publish.slug
                ? `Sudah diterbitkan (${project.publish.slug})`
                : 'Belum diterbitkan'}
            </dd>
          </dl>
          <div {...stylex.props(styles.toolbar)}>
            <Link
              to="/proyek/$id/tamu"
              params={{ id: project.id }}
              {...stylex.props(styles.button, styles.buttonPrimary)}
            >
              Daftar Tamu
            </Link>
            <Link
              to="/proyek/$id/label"
              params={{ id: project.id }}
              {...stylex.props(styles.button)}
            >
              Cetak Label Tamu
            </Link>
          </div>
          <p>
            Template, formulir data acara, editor desain, dan undangan digital
            dibangun pada tahap berikutnya.
          </p>
        </section>
      )}
    </main>
  );
}
