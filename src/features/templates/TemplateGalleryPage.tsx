import { useNavigate } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { eventTypeLabel, type EventType } from '@/domain/project';
import { templateStyleLabel, TEMPLATE_STYLES, type TemplateDef } from '@/domain/template';
import { db } from '@/storage/db';
import { applyTemplate } from '@/storage/design';
import { filterTemplates, templateColorNames } from '@/templates/templates';
import { styles } from '@/styles/shared';
import { templateStyles } from '@/styles/templates';
import { PagePreview } from './PagePreview';
import { ArrowLeft, Pencil } from 'lucide-react';
import { Alert, BackLink, Badge, Button, EmptyState, HeaderPage, LinkButton, Modal, SelectField, useConfirm } from '@/components';

export function TemplateGalleryPage({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [mounted, setMounted] = useState(false);
  const [eventFilter, setEventFilter] = useState<EventType | 'semua' | null>(null);
  const [styleFilter, setStyleFilter] = useState('semua');
  const [colorFilter, setColorFilter] = useState('semua');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateDef | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => setMounted(true), []);

  const project = useLiveQuery(
    async () => (mounted ? ((await db.projects.get(projectId)) ?? null) : undefined),
    [mounted, projectId],
    undefined,
  );
  const pageCount = useLiveQuery(
    async () =>
      mounted ? await db.pages.where('projectId').equals(projectId).count() : undefined,
    [mounted, projectId],
    undefined,
  );

  const effectiveEventFilter = eventFilter ?? project?.eventType ?? 'semua';
  const templates = useMemo(
    () =>
      filterTemplates({
        eventType: effectiveEventFilter,
        style: styleFilter,
        colorName: colorFilter,
      }),
    [effectiveEventFilter, styleFilter, colorFilter],
  );

  async function handleApply(template: TemplateDef) {
    const ok = await confirm({
      title: `Pakai template ${template.name}?`,
      description:
        pageCount && pageCount > 0
          ? 'Halaman desain yang sekarang akan diganti dengan halaman template ini.'
          : 'Halaman sampul, isi, dan penutup akan dibuat dari template ini.',
      detail:
        'Data acara dan daftar tamu tetap aman, dan teks template langsung terisi dari formulir data acara.',
      confirmLabel: 'Ya, Pakai Template',
      variant: 'primary',
    });
    if (!ok) return;
    setApplying(true);
    setError(null);
    try {
      await applyTemplate(db, projectId, template.id);
      await navigate({ to: '/proyek/$id', params: { id: projectId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memakai template.');
    } finally {
      setApplying(false);
    }
  }

  if (!mounted || project === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p {...stylex.props(styles.loadingText)}>Memuat galeri template…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <HeaderPage
          title="Template"
          description="Pilih template sampul, isi, dan penutup."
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

  return (
    <main {...stylex.props(styles.page)}>
      <HeaderPage
        title="Template"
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
        description="Pilih template sampul, isi, dan penutup. Mengganti template tidak menghapus data acara dan daftar tamu."
        status={`${project.name} · ${eventTypeLabel(project.eventType)}`}
        actions={
          <LinkButton
            variant="primary"
            size="sm"
            leftIcon={<Pencil size={16} aria-hidden="true" />}
            to="/proyek/$id/editor"
            params={{ id: project.id }}
          >
            Editor
          </LinkButton>
        }
      />

      <div {...stylex.props(templateStyles.filterBar)}>
        <div {...stylex.props(templateStyles.filterField)}>
          <SelectField compact label="Jenis acara" id="filter-jenis"
            value={effectiveEventFilter}
            onChange={(event) => setEventFilter(event.target.value as EventType | 'semua')}
          >
            <option value={project.eventType}>
              Sesuai proyek ({eventTypeLabel(project.eventType)})
            </option>
            <option value="semua">Semua jenis</option>
            {(['pernikahan', 'khitanan', 'aqiqah'] as const)
              .filter((type) => type !== project.eventType)
              .map((type) => (
                <option key={type} value={type}>
                  {eventTypeLabel(type)}
                </option>
              ))}
          </SelectField>
        </div>
        <div {...stylex.props(templateStyles.filterField)}>
          <SelectField compact label="Gaya" id="filter-gaya"
            value={styleFilter}
            onChange={(event) => setStyleFilter(event.target.value)}
          >
            <option value="semua">Semua gaya</option>
            {TEMPLATE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </SelectField>
        </div>
        <div {...stylex.props(templateStyles.filterField)}>
          <SelectField compact label="Warna dominan" id="filter-warna"
            value={colorFilter}
            onChange={(event) => setColorFilter(event.target.value)}
          >
            <option value="semua">Semua warna</option>
            {templateColorNames().map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </SelectField>
        </div>
      </div>

      {error ? <Alert variant="error">{error}</Alert> : null}

      {templates.length === 0 ? (
        <EmptyState
          title="Tidak ada template yang cocok"
          description="Coba longgarkan filter gaya atau warna."
        />
      ) : (
        <div {...stylex.props(templateStyles.galleryGrid)}>
          {templates.map((template) => {
            const cover = template.pages[0]!;
            const sameEvent = template.eventType === project.eventType;
            const isCurrent = project.templateId === template.id;
            return (
              <article key={template.id} {...stylex.props(templateStyles.templateCard)}>
                <PagePreview
                  paperWidthMm={template.baseWidthMm}
                  paperHeightMm={template.baseHeightMm}
                  backgroundColor={cover.backgroundColor}
                  elements={cover.elements}
                  widthPx={190}
                />
                <h2 {...stylex.props(templateStyles.templateName)}>{template.name}</h2>
                <p {...stylex.props(templateStyles.templateMeta)}>
                  {eventTypeLabel(template.eventType)} · {templateStyleLabel(template.style)} ·{' '}
                  {template.colorName}
                </p>
                <p {...stylex.props(templateStyles.templateDesc)}>{template.description}</p>
                {isCurrent ? (
                  <Badge variant="success">Sedang dipakai</Badge>
                ) : null}
                <div {...stylex.props(styles.cardActions)}>
                  <Button size="sm"
                    
                    onClick={() => setPreviewTemplate(template)}
                  >
                    Pratinjau
                  </Button>
                  <Button
                    size="sm"
                    disabled={!sameEvent || applying}
                    title={
                      sameEvent
                        ? undefined
                        : 'Template jenis acara lain hanya bisa dilihat, tidak bisa dipakai di proyek ini.'
                    }
                    onClick={() => void handleApply(template)}
                  >
                    Pakai Template
                  </Button>
                </div>
                {!sameEvent ? (
                  <p {...stylex.props(templateStyles.templateMeta)}>
                    Untuk {eventTypeLabel(template.eventType).toLocaleLowerCase('id')}, hanya
                    bisa dilihat di proyek ini.
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {previewTemplate ? (
        <Modal
          open
          size="lg"
          title={`Pratinjau ${previewTemplate.name}`}
          onClose={() => setPreviewTemplate(null)}
          footer={<Button onClick={() => setPreviewTemplate(null)}>Tutup</Button>}
        >
            <div {...stylex.props(templateStyles.previewRow)}>
              {previewTemplate.pages.map((page) => (
                <figure key={page.name} {...stylex.props(templateStyles.previewFigure)}>
                  <PagePreview
                    paperWidthMm={previewTemplate.baseWidthMm}
                    paperHeightMm={previewTemplate.baseHeightMm}
                    backgroundColor={page.backgroundColor}
                    elements={page.elements}
                    widthPx={210}
                  />
                  <figcaption {...stylex.props(templateStyles.previewCaption)}>
                    {page.name}
                  </figcaption>
                </figure>
              ))}
            </div>
        </Modal>
      ) : null}
    </main>
  );
}
