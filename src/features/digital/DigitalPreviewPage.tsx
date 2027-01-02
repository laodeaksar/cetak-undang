import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo, useState } from 'react';
import {
  buildPublishedSnapshot,
  slugify,
  summarizeEvent,
  type DigitalResponse,
  type DigitalSettings,
  defaultDigitalSettings,
} from '@/domain/digital';
import { normalizeEventData } from '@/domain/eventData';
import type { Project, ProjectAsset } from '@/domain/project';
import {
  DigitalInvitationView,
  type InvitationWish,
} from '@/features/digital/DigitalInvitationView';
import { db } from '@/storage/db';
import { getProjectDesign, type ProjectDesign } from '@/storage/design';
import {
  addLocalRsvp,
  addLocalWish,
  getDigitalSettings,
  listLocalResponses,
} from '@/storage/digital';
import { getProjectAssets } from '@/storage/editor';
import { styles } from '@/styles/shared';
import { ArrowLeft, Settings } from 'lucide-react';
import { BackLink, EmptyState, HeaderPage, LinkButton } from '@/components';

/** Pratinjau lokal persis tampilan tamu, tanpa login dan tanpa server. */
export function DigitalPreviewPage({
  projectId,
  guestName,
}: {
  projectId: string;
  guestName: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [design, setDesign] = useState<ProjectDesign | null>(null);
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [settings, setSettings] = useState<DigitalSettings>(defaultDigitalSettings());
  const [responses, setResponses] = useState<DigitalResponse[]>([]);
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    void (async () => {
      const found = (await db.projects.get(projectId)) ?? null;
      if (cancelled) return;
      setProject(found);
      if (!found) return;
      const [projectDesign, projectAssets, storedSettings, localResponses] = await Promise.all([
        getProjectDesign(db, projectId),
        getProjectAssets(db, projectId),
        getDigitalSettings(db, projectId),
        listLocalResponses(db, projectId),
      ]);
      if (cancelled) return;
      setDesign(projectDesign);
      setAssets(projectAssets);
      const summary = summarizeEvent(
        found.eventType,
        normalizeEventData(found.eventType, found.eventData),
      );
      setSettings({
        ...storedSettings,
        slug: storedSettings.slug || slugify(summary.headlineNames) || slugify(found.name),
      });
      setResponses(localResponses);
    })().catch((loadError: unknown) => {
      if (!cancelled) {
        setError(loadError instanceof Error ? loadError.message : 'Pratinjau tidak bisa dimuat.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mounted, projectId]);

  const snapshot = useMemo(() => {
    if (!project || !design) return null;
    return buildPublishedSnapshot({
      project,
      pages: design.pages,
      elementsByPage: design.elementsByPage,
      settings,
      assetUrlById: new Map(assets.map((asset) => [asset.id, asset.dataUrl])),
      assets,
    });
  }, [project, design, settings, assets]);

  const wishes: InvitationWish[] = responses
    .filter((response) => response.kind === 'ucapan' || response.message)
    .map((response) => ({
      id: response.id,
      name: response.name,
      message: response.message,
      createdAt: response.createdAt,
      attendance: response.attendance,
      localOnly: true,
    }));

  if (!mounted || project === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p {...stylex.props(styles.loadingText)}>Memuat pratinjau undangan…</p>
      </main>
    );
  }
  if (project === null || !snapshot) {
    return (
      <main {...stylex.props(styles.page)}>
        <HeaderPage
          title="Pratinjau"
          description="Lihat tampilan undangan digital persis seperti yang dibuka tamu."
          showProjectMenu={false}
          back={
            <BackLink to="/" aria-label="Kembali ke daftar proyek">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Daftar Proyek</span>
            </BackLink>
          }
        />
        <EmptyState
          title="Proyek tidak ditemukan di browser ini"
          description={error ?? undefined}
        />
      </main>
    );
  }

  return (
    <>
      <div {...stylex.props(styles.page, styles.pageFlushBottom)}>
        <HeaderPage
          title="Pratinjau"
          back={
            <BackLink
              to="/proyek/$id/digital"
              params={{ id: project.id }}
              aria-label="Kembali ke pengaturan undangan digital"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Pengaturan Digital</span>
            </BackLink>
          }
          description={`${project.name} · Tampilan lokal persis seperti yang dilihat tamu.`}
          actions={
            <LinkButton
              size="sm"
              leftIcon={<Settings size={16} aria-hidden="true" />}
              to="/proyek/$id/digital"
              params={{ id: project.id }}
            >
              Pengaturan
            </LinkButton>
          }
        />
      </div>
      <DigitalInvitationView
        snapshot={snapshot}
        guestName={guestName}
        mode="lokal"
        wishes={wishes}
        onSubmitRsvp={async (input) => {
          await addLocalRsvp(db, projectId, input);
          setResponses(await listLocalResponses(db, projectId));
        }}
        onSubmitWish={async (input) => {
          await addLocalWish(db, projectId, input);
          setResponses(await listLocalResponses(db, projectId));
        }}
      />
    </>
  );
}
