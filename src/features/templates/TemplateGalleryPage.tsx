import { Link, useNavigate } from '@tanstack/react-router';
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

export function TemplateGalleryPage({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  const [eventFilter, setEventFilter] = useState<EventType | 'semua' | null>(null);
  const [styleFilter, setStyleFilter] = useState('semua');
  const [colorFilter, setColorFilter] = useState('semua');
  const [previewTemplate, setPreviewTemplate] = useState<TemplateDef | null>(null);
  const [confirmTemplate, setConfirmTemplate] = useState<TemplateDef | null>(null);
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
    setApplying(true);
    setError(null);
    try {
      await applyTemplate(db, projectId, template.id);
      setConfirmTemplate(null);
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
        <p>Memuat galeri template…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Proyek tidak ditemukan.</strong></p>
          <p><Link to="/" {...stylex.props(styles.link)}>← Kembali ke daftar proyek</Link></p>
        </div>
      </main>
    );
  }

  return (
    <main {...stylex.props(styles.page)}>
      <p>
        <Link to="/proyek/$id" params={{ id: project.id }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      <div {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>Galeri Template</h1>
        <span {...stylex.props(styles.spacer)} />
        <span {...stylex.props(styles.saveStatus)}>
          Proyek {project.name} · {eventTypeLabel(project.eventType)}
        </span>
      </div>
      <p {...stylex.props(styles.tagline)}>
        Pilih template untuk halaman sampul, isi, dan penutup. Teksnya terisi otomatis
        dari formulir data acara; mengganti template tidak menghapus data acara dan daftar tamu.
      </p>

      <div {...stylex.props(templateStyles.filterBar)}>
        <div {...stylex.props(templateStyles.filterField)}>
          <label htmlFor="filter-jenis" {...stylex.props(styles.fieldLabel)}>Jenis acara</label>
          <select
            id="filter-jenis"
            {...stylex.props(templateStyles.select)}
            value={effectiveEventFilter}
            onChange={(event) => setEventFilter(event.target.value as EventType | 'semua')}
          >
            <option value={project.eventType}>
              Sesuai proyek ({eventTypeLabel(project.eventType)})
            </option>
            <option value="semua">Semua jenis</option>
            <option value="pernikahan">Pernikahan</option>
            <option value="khitanan">Khitanan</option>
            <option value="aqiqah">Aqiqah</option>
          </select>
        </div>
        <div {...stylex.props(templateStyles.filterField)}>
          <label htmlFor="filter-gaya" {...stylex.props(styles.fieldLabel)}>Gaya</label>
          <select
            id="filter-gaya"
            {...stylex.props(templateStyles.select)}
            value={styleFilter}
            onChange={(event) => setStyleFilter(event.target.value)}
          >
            <option value="semua">Semua gaya</option>
            {TEMPLATE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <div {...stylex.props(templateStyles.filterField)}>
          <label htmlFor="filter-warna" {...stylex.props(styles.fieldLabel)}>Warna dominan</label>
          <select
            id="filter-warna"
            {...stylex.props(templateStyles.select)}
            value={colorFilter}
            onChange={(event) => setColorFilter(event.target.value)}
          >
            <option value="semua">Semua warna</option>
            {templateColorNames().map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      {error ? <p {...stylex.props(styles.error)} role="alert">{error}</p> : null}

      {templates.length === 0 ? (
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Tidak ada template yang cocok.</strong></p>
          <p>Coba longgarkan filter gaya atau warna.</p>
        </div>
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
                  <span {...stylex.props(templateStyles.badge)}>Sedang dipakai</span>
                ) : null}
                <div {...stylex.props(styles.cardActions)}>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonSmall)}
                    onClick={() => setPreviewTemplate(template)}
                  >
                    Pratinjau
                  </button>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonPrimary, styles.buttonSmall)}
                    disabled={!sameEvent}
                    title={
                      sameEvent
                        ? undefined
                        : 'Template jenis acara lain hanya bisa dilihat, tidak bisa dipakai di proyek ini.'
                    }
                    onClick={() => setConfirmTemplate(template)}
                  >
                    Pakai Template
                  </button>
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
        <div {...stylex.props(styles.dialogBackdrop)} role="dialog" aria-modal="true">
          <div {...stylex.props(styles.dialog)} style={{ maxWidth: 780 }}>
            <h2 {...stylex.props(styles.dialogTitle)}>
              Pratinjau {previewTemplate.name}
            </h2>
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
            <div {...stylex.props(styles.dialogActions)}>
              <button
                type="button"
                {...stylex.props(styles.button)}
                onClick={() => setPreviewTemplate(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmTemplate ? (
        <div {...stylex.props(styles.dialogBackdrop)} role="dialog" aria-modal="true">
          <div {...stylex.props(styles.dialog)}>
            <h2 {...stylex.props(styles.dialogTitle)}>
              Pakai template {confirmTemplate.name}?
            </h2>
            <p>
              {pageCount && pageCount > 0
                ? 'Halaman desain yang sekarang akan diganti dengan halaman template ini. '
                : 'Halaman sampul, isi, dan penutup akan dibuat dari template ini. '}
              Data acara dan daftar tamu tetap aman, dan teks template langsung terisi
              dari formulir data acara.
            </p>
            <div {...stylex.props(styles.dialogActions)}>
              <button
                type="button"
                {...stylex.props(styles.button)}
                disabled={applying}
                onClick={() => setConfirmTemplate(null)}
              >
                Batal
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonPrimary)}
                disabled={applying}
                onClick={() => void handleApply(confirmTemplate)}
              >
                {applying ? 'Memakai…' : 'Ya, Pakai Template'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
