import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import type { PageElement } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { PagePreview } from '@/features/templates/PagePreview';
import { db } from '@/storage/db';
import { getProjectDesign, overrideElementText, resetElementText } from '@/storage/design';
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
  Tabs,
  TextAreaField,
  useSyncSaveStatus,
  type SaveStatusState,
} from '@/components';

const MAX_PREVIEW_WIDTH_PX = 440;
const MIN_PREVIEW_WIDTH_PX = 240;

export function ProjectSummaryPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [saveState, setSaveState] = useState<SaveStatusState>('idle');
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [editingElement, setEditingElement] = useState<PageElement | null>(null);
  const [elementDraft, setElementDraft] = useState('');
  const [previewWidthPx, setPreviewWidthPx] = useState(360);
  const previewStageRef = useRef<HTMLDivElement>(null);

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
  const activeElements = activePage ? (design?.elementsByPage.get(activePage.id) ?? []) : [];
  const hasTextElements = activeElements.some((element) => element.kind === 'teks');
  const assetsById = new Map((assets ?? []).map((asset) => [asset.id, asset.dataUrl]));

  useEffect(() => {
    const node = previewStageRef.current;
    if (!node) return;
    const syncWidth = (rawWidth: number) => {
      if (rawWidth <= 0) return;
      const next = Math.min(MAX_PREVIEW_WIDTH_PX, Math.max(MIN_PREVIEW_WIDTH_PX, Math.floor(rawWidth)));
      setPreviewWidthPx((prev) => (prev === next ? prev : next));
    };
    syncWidth(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? node.clientWidth;
      syncWidth(width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [activePage?.id]);

  const editingProps = editingElement ? (editingElement.props as ElementProps) : null;

  return (
    <main {...stylex.props(styles.page)}>
      {!mounted || project === undefined ? (
        <p {...stylex.props(styles.loadingText)}>Memuat proyek…</p>
      ) : project === null ? (
        <>
          <HeaderPage
            title="Ringkasan Proyek"
            description="Periksa kembali daftar proyek di browser ini atau impor dari file cadangan."
            showProjectMenu={false}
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

          <Card>
            {!design || !activePage ? (
              <EmptyState
                title="Belum ada halaman desain"
                description="Pilih template dulu, lalu isi data acara agar teksnya terisi otomatis."
              />
            ) : (
              <div ref={previewStageRef} {...stylex.props(templateStyles.previewStage)}>
                <figure {...stylex.props(templateStyles.previewFigure)}>
                  <PagePreview
                    paperWidthMm={project.paper.widthMm}
                    paperHeightMm={project.paper.heightMm}
                    backgroundColor={activePage.backgroundColor ?? '#ffffff'}
                    elements={activeElements.map((element) => ({
                      ...element,
                      props: element.props as ElementProps,
                    }))}
                    assetsById={assetsById}
                    widthPx={previewWidthPx}
                    activeTextId={editingElement?.id ?? null}
                    onTextClick={(clicked) => {
                      const target = activeElements.find((element) => element.id === clicked.id);
                      if (!target) return;
                      setEditingElement(target);
                      setElementDraft((target.props as ElementProps).text ?? '');
                    }}
                  />
                </figure>

                <Tabs
                  size="xs"
                  ariaLabel="Pilih halaman undangan"
                  value={activePage.id}
                  onChange={setSelectedPageId}
                  items={pages.map((page) => ({ value: page.id, label: page.name }))}
                />

                <p {...stylex.props(templateStyles.previewHint)}>
                  {hasTextElements
                    ? 'Ketuk teks langsung pada pratinjau untuk mengubah isinya.'
                    : `Belum ada elemen teks pada halaman ${activePage.name}.`}
                </p>
              </div>
            )}
          </Card>
        </>
      )}

      {editingElement && editingProps && project ? (
        <Modal
          open
          title="Ubah Teks"
          onClose={() => setEditingElement(null)}
          footer={
            <>
              {editingProps.fieldKey && editingProps.manualOverride ? (
                <Button
                  onClick={() => {
                    setSaveState('saving');
                    void resetElementText(db, project.id, editingElement.id)
                      .then(() => {
                        setSaveState('saved');
                        setEditingElement(null);
                      })
                      .catch(() => setSaveState('error'));
                  }}
                >
                  Kembalikan Otomatis
                </Button>
              ) : null}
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
          {editingProps.fieldKey ? (
            <div {...stylex.props(templateStyles.editModalMeta)}>
              <Badge variant={editingProps.manualOverride ? 'warning' : 'neutral'}>
                {editingProps.manualOverride ? 'Diubah manual' : 'Isian otomatis'}
              </Badge>
              <p {...stylex.props(templateStyles.editModalText)}>
                {editingProps.manualOverride
                  ? 'Teks ini sudah diubah manual dan tidak mengikuti formulir data acara sampai dikembalikan.'
                  : 'Bila diubah di sini, teks akan ditandai diubah manual dan tidak mengikuti formulir data acara.'}
              </p>
            </div>
          ) : (
            <div {...stylex.props(templateStyles.editModalMeta)}>
              <p {...stylex.props(templateStyles.editModalText)}>
                Perubahan langsung tampil pada pratinjau halaman ini.
              </p>
            </div>
          )}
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
