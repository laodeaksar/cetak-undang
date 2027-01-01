import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { eventTypeLabel, type PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { PagePreview } from '@/features/templates/PagePreview';
import { db } from '@/storage/db';
import { getProjectDesign, overrideElementText, resetElementText } from '@/storage/design';
import { renameProject } from '@/storage/projects';
import { findTemplate } from '@/templates/templates';
import { templateStyles } from '@/styles/templates';
import { BackLink, Badge, Button, Card, EmptyState, LinkButton, Modal, PageHeader, TextAreaField, TextField } from '@/components';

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
  const [editingElement, setEditingElement] = useState<PageElement | null>(null);
  const [elementDraft, setElementDraft] = useState('');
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
  const design = useLiveQuery(
    async () => (mounted ? await getProjectDesign(db, projectId) : undefined),
    [mounted, projectId],
    undefined,
  );
  const assets = useLiveQuery(
    async () =>
      mounted ? await db.assets.where('projectId').equals(projectId).toArray() : undefined,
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
        <BackLink to="/" >← Kembali ke daftar proyek</BackLink>
      </p>
      {!mounted || project === undefined ? (
        <p>Memuat proyek…</p>
      ) : project === null ? (
        <EmptyState
          title="Proyek tidak ditemukan"
          description="Proyek ini mungkin sudah dihapus, atau data browser ini berbeda dari tempat proyek dibuat."
        />
      ) : (
        <Card>
          <PageHeader
            title={project.name}
            actions={
              <>
                <span {...stylex.props(styles.spacer)} />
                <span {...stylex.props(styles.saveStatus)} role="status">
                  {saveState === 'saving'
                    ? 'Menyimpan…'
                    : saveState === 'saved'
                      ? 'Tersimpan otomatis'
                      : 'Tersimpan otomatis di browser ini'}
                </span>
              </>
            }
          />
          <TextField
            compact
            label="Nama proyek"
            id="summary-name"
            type="text"
            value={nameDraft ?? project.name}
            onChange={(event) => handleNameChange(event.target.value)}
          />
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
            <dt {...stylex.props(styles.summaryTerm)}>Template</dt>
            <dd {...stylex.props(styles.summaryValue)}>
              {project.templateId
                ? (findTemplate(project.templateId)?.name ?? project.templateId)
                : 'Belum memilih template'}
            </dd>
            <dt {...stylex.props(styles.summaryTerm)}>Undangan digital</dt>
            <dd {...stylex.props(styles.summaryValue)}>
              <Badge
                variant={
                  project.publish.slug
                    ? project.publish.withdrawn
                      ? 'warning'
                      : 'success'
                    : 'neutral'
                }
              >
                {project.publish.slug
                  ? project.publish.withdrawn
                    ? `Terbitan dicabut (${project.publish.slug})`
                    : `Sudah diterbitkan (${project.publish.slug})`
                  : 'Belum diterbitkan'}
              </Badge>
            </dd>
          </dl>
          <ol {...stylex.props(styles.stepList)} aria-label="Langkah pengerjaan proyek">
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">1</span>
              <LinkButton variant="primary" to="/proyek/$id/template" params={{ id: project.id }}>Galeri Template</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">2</span>
              <LinkButton to="/proyek/$id/data" params={{ id: project.id }}>Data Acara</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">3</span>
              <LinkButton to="/proyek/$id/editor" params={{ id: project.id }}>Editor Desain</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">4</span>
              <LinkButton to="/proyek/$id/tamu" params={{ id: project.id }}>Daftar Tamu</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">5</span>
              <LinkButton to="/proyek/$id/label" params={{ id: project.id }}>Cetak Label Tamu</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">6</span>
              <LinkButton to="/proyek/$id/ekspor" params={{ id: project.id }}>Ekspor Undangan</LinkButton>
            </li>
            <li {...stylex.props(styles.stepItem)}>
              <span {...stylex.props(styles.stepNumber)} aria-hidden="true">7</span>
              <LinkButton to="/proyek/$id/digital" params={{ id: project.id }}>Undangan Digital</LinkButton>
            </li>
          </ol>
          <p>
            Undangan digital: atur galeri, amplop, musik, RSVP, dan ucapan, pratinjau
            seperti tamu tanpa login, lalu terbitkan sesudah masuk akun penerbit.
          </p>

          <h2 {...stylex.props(templateStyles.formSectionTitle)}>Pratinjau Halaman Undangan</h2>
          {!design || design.pages.length === 0 ? (
            <EmptyState
              title="Belum ada halaman desain"
              description="Pilih template dulu, lalu isi data acara agar teksnya terisi otomatis."
            />
          ) : (
            <>
              <div {...stylex.props(templateStyles.previewRow)}>
                {design.pages.map((page) => (
                  <figure key={page.id} {...stylex.props(templateStyles.previewFigure)}>
                    <PagePreview
                      paperWidthMm={project.paper.widthMm}
                      paperHeightMm={project.paper.heightMm}
                      backgroundColor={page.backgroundColor ?? '#ffffff'}
                      elements={(design.elementsByPage.get(page.id) ?? []).map((element) => ({
                        ...element,
                        props: element.props as ElementProps,
                      }))}
                      assetsById={
                        new Map((assets ?? []).map((asset) => [asset.id, asset.dataUrl]))
                      }
                      widthPx={250}
                    />
                    <figcaption {...stylex.props(templateStyles.previewCaption)}>
                      {page.name}
                    </figcaption>
                  </figure>
                ))}
              </div>

              <h3>Teks di Halaman</h3>
              <p {...stylex.props(styles.meta)}>
                Teks bertanda isian otomatis mengikuti formulir data acara. Bila diubah
                manual di sini, teks itu tidak lagi mengikuti formulir sampai dikembalikan.
              </p>
              {design.pages.map((page) => {
                const textElements = (design.elementsByPage.get(page.id) ?? []).filter(
                  (element) => element.kind === 'teks',
                );
                if (textElements.length === 0) return null;
                return (
                  <div key={page.id}>
                    <h4>{page.name}</h4>
                    <div {...stylex.props(templateStyles.elementList)}>
                      {textElements.map((element) => {
                        const props = element.props as ElementProps;
                        return (
                          <div key={element.id} {...stylex.props(templateStyles.elementRow)}>
                            <span {...stylex.props(templateStyles.elementText)}>
                              {props.text || '(kosong)'}
                            </span>
                            {props.fieldKey ? (
                              <Badge variant={props.manualOverride ? 'warning' : 'neutral'}>
                                {props.manualOverride ? 'Diubah manual' : 'Isian otomatis'}
                              </Badge>
                            ) : null}
                            <Button size="sm"
                              
                              onClick={() => {
                                setEditingElement(element);
                                setElementDraft(props.text ?? '');
                              }}
                            >
                              Ubah Teks
                            </Button>
                            {props.fieldKey && props.manualOverride ? (
                              <Button size="sm"
                                
                                onClick={() =>
                                  void resetElementText(db, project.id, element.id)
                                }
                              >
                                Kembalikan Otomatis
                              </Button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </Card>
      )}

      {editingElement ? (
        <Modal
          open
          title="Ubah Teks"
          onClose={() => setEditingElement(null)}
          footer={
            <>
              <Button onClick={() => setEditingElement(null)}>Batal</Button>
              <Button
                variant="primary"
                onClick={() => {
                  void overrideElementText(db, editingElement.id, elementDraft).then(() =>
                    setEditingElement(null),
                  );
                }}
              >
                Simpan Teks
              </Button>
            </>
          }
        >
          <p>
            Teks ini akan ditandai diubah manual dan tidak lagi mengikuti formulir data
            acara.
          </p>
          <TextAreaField
            compact
            label="Isi teks"
            rows={4}
            value={elementDraft}
            onChange={(event) => setElementDraft(event.target.value)}
          />
        </Modal>
      ) : null}
    </main>
  );
}
