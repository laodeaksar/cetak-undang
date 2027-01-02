import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { eventTypeLabel, type PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { PagePreview } from '@/features/templates/PagePreview';
import { db } from '@/storage/db';
import { getProjectDesign, overrideElementText, resetElementText } from '@/storage/design';
import { findTemplate } from '@/templates/templates';
import { templateStyles } from '@/styles/templates';
import { ArrowLeft, Pencil } from 'lucide-react';
import {
  BackLink,
  Badge,
  Button,
  Card,
  EmptyState,
  HeaderPage,
  LinkButton,
  Modal,
  StatCard,
  StatGrid,
  Tabs,
  TextAreaField,
  useSyncSaveStatus,
  type SaveStatusState,
} from '@/components';

export function ProjectSummaryPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [saveState, setSaveState] = useState<SaveStatusState>('idle');
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [editingElement, setEditingElement] = useState<PageElement | null>(null);
  const [elementDraft, setElementDraft] = useState('');

  useEffect(() => setMounted(true), []);
  useSyncSaveStatus(
    saveState,
    saveState === 'saved' ? 'Tersimpan otomatis di browser ini' : undefined,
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

  const pages = design?.pages ?? [];
  const activePage = pages.find((page) => page.id === selectedPageId) ?? pages[0] ?? null;
  const activeTextElements = activePage
    ? (design?.elementsByPage.get(activePage.id) ?? []).filter(
        (element) => element.kind === 'teks',
      )
    : [];
  const assetsById = new Map((assets ?? []).map((asset) => [asset.id, asset.dataUrl]));

  return (
    <main {...stylex.props(styles.page)}>
      {!mounted || project === undefined ? (
        <p {...stylex.props(styles.loadingText)}>Memuat proyek…</p>
      ) : project === null ? (
        <>
          <HeaderPage
            title="Ringkasan Proyek"
            description="Periksa kembali daftar proyek di browser ini atau impor dari file cadangan."
            back={
              <BackLink to="/" aria-label="Kembali ke daftar proyek">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Daftar Proyek</span>
              </BackLink>
            }
          />
          <EmptyState
            title="Proyek tidak ditemukan"
            description="Proyek ini mungkin sudah dihapus, atau data browser ini berbeda dari tempat proyek dibuat."
          />
        </>
      ) : (
        <>
          <HeaderPage
            title={project.name}
            description="Pratinjau halaman undangan dan ubah teks secara cepat di setiap halaman."
            back={
              <BackLink to="/" aria-label="Kembali ke daftar proyek">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Daftar Proyek</span>
              </BackLink>
            }
            actions={
              <LinkButton
                variant="primary"
                size="sm"
                leftIcon={<Pencil size={16} aria-hidden="true" />}
                to="/proyek/$id/editor"
                params={{ id: project.id }}
              >
                Buka Editor
              </LinkButton>
            }
          />

          <StatGrid>
            <StatCard label="Jenis Acara" value={eventTypeLabel(project.eventType)} />
            <StatCard
              label="Ukuran Kertas"
              value={`${project.paper.widthMm} × ${project.paper.heightMm} mm`}
              sublabel={project.paper.label}
            />
            <StatCard
              label="Template"
              value={
                project.templateId
                  ? (findTemplate(project.templateId)?.name ?? project.templateId)
                  : 'Belum dipilih'
              }
            />
            <StatCard
              label="Undangan Digital"
              value={
                project.publish.slug
                  ? project.publish.withdrawn
                    ? 'Dicabut'
                    : 'Terbit'
                  : 'Belum terbit'
              }
              sublabel={project.publish.slug ? `/u/${project.publish.slug}` : 'Siap diatur'}
              tone={
                project.publish.slug
                  ? project.publish.withdrawn
                    ? 'warning'
                    : 'success'
                  : 'default'
              }
            />
          </StatGrid>

          <Card>
            {!design || !activePage ? (
              <EmptyState
                title="Belum ada halaman desain"
                description="Pilih template dulu, lalu isi data acara agar teksnya terisi otomatis."
              />
            ) : (
              <>
                <div {...stylex.props(templateStyles.previewStage)}>
                  <figure {...stylex.props(templateStyles.previewFigure)}>
                    <PagePreview
                      paperWidthMm={project.paper.widthMm}
                      paperHeightMm={project.paper.heightMm}
                      backgroundColor={activePage.backgroundColor ?? '#ffffff'}
                      elements={(design.elementsByPage.get(activePage.id) ?? []).map(
                        (element) => ({
                          ...element,
                          props: element.props as ElementProps,
                        }),
                      )}
                      assetsById={assetsById}
                      widthPx={280}
                    />
                  </figure>

                  <Tabs
                    size="xs"
                    ariaLabel="Pilih halaman undangan"
                    value={activePage.id}
                    onChange={setSelectedPageId}
                    items={pages.map((page) => ({ value: page.id, label: page.name }))}
                  />
                </div>

                <h3>Teks di Halaman</h3>
                <p {...stylex.props(styles.meta)}>
                  Teks bertanda isian otomatis mengikuti formulir data acara. Bila diubah
                  manual di sini, teks itu tidak lagi mengikuti formulir sampai dikembalikan.
                </p>
                {activeTextElements.length === 0 ? (
                  <p {...stylex.props(styles.meta)}>
                    Belum ada elemen teks pada halaman {activePage.name}.
                  </p>
                ) : (
                  <div {...stylex.props(templateStyles.elementList)}>
                    {activeTextElements.map((element) => {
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
                          <Button
                            size="sm"
                            onClick={() => {
                              setEditingElement(element);
                              setElementDraft(props.text ?? '');
                            }}
                          >
                            Ubah Teks
                          </Button>
                          {props.fieldKey && props.manualOverride ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSaveState('saving');
                                void resetElementText(db, project.id, element.id)
                                  .then(() => setSaveState('saved'))
                                  .catch(() => setSaveState('error'));
                              }}
                            >
                              Kembalikan Otomatis
                            </Button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </Card>
        </>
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
                  setSaveState('saving');
                  void overrideElementText(db, editingElement.id, elementDraft)
                    .then(() => {
                      setSaveState('saved');
                      setEditingElement(null);
                    })
                    .catch(() => setSaveState('error'));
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
