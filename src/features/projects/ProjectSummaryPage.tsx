import { Link } from '@tanstack/react-router';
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
    <main className="page">
      <p>
        <Link to="/">← Kembali ke daftar proyek</Link>
      </p>
      {!mounted || project === undefined ? (
        <p>Memuat proyek…</p>
      ) : project === null ? (
        <div className="empty-state">
          <p>
            <strong>Proyek tidak ditemukan.</strong>
          </p>
          <p>
            Proyek ini mungkin sudah dihapus, atau data browser ini berbeda dari
            tempat proyek dibuat.
          </p>
        </div>
      ) : (
        <section className="summary-card">
          <div className="app-header">
            <h1>{project.name}</h1>
            <span className="spacer" />
            <span className="save-status" role="status">
              {saveState === 'saving'
                ? 'Menyimpan…'
                : saveState === 'saved'
                  ? 'Tersimpan otomatis'
                  : 'Tersimpan otomatis di browser ini'}
            </span>
          </div>
          <div className="field" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="summary-name" style={{ fontWeight: 600, fontSize: 14 }}>
              Nama proyek
            </label>
            <input
              id="summary-name"
              type="text"
              value={nameDraft ?? project.name}
              onChange={(event) => handleNameChange(event.target.value)}
            />
          </div>
          <dl>
            <dt>Jenis acara</dt>
            <dd>{eventTypeLabel(project.eventType)}</dd>
            <dt>Ukuran kertas</dt>
            <dd>
              {project.paper.label} ({project.paper.widthMm} × {project.paper.heightMm} mm)
            </dd>
            <dt>Dibuat</dt>
            <dd>{formatDateTime(project.createdAt)}</dd>
            <dt>Terakhir diubah</dt>
            <dd>{formatDateTime(project.updatedAt)}</dd>
            <dt>Undangan digital</dt>
            <dd>
              {project.publish.slug
                ? `Sudah diterbitkan (${project.publish.slug})`
                : 'Belum diterbitkan'}
            </dd>
          </dl>
          <p>
            Template, formulir data acara, editor desain, label tamu, dan undangan
            digital dibangun pada tahap berikutnya. Tahap ini memastikan proyek
            tersimpan aman di browser dan bisa dicadangkan.
          </p>
        </section>
      )}
    </main>
  );
}
