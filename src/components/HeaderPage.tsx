import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { componentStyles } from '@/styles/components';
import { ProjectMenu, useActiveProject } from './ProjectMenu';

export interface HeaderPageProps {
  /** Judul halaman ringkas. */
  title: ReactNode;
  /** Keterangan singkat satu kalimat (opsional). */
  description?: ReactNode;
  /** Status ringkas di baris keterangan, misalnya jumlah tamu dan lembar. */
  status?: ReactNode;
  /** Tautan kembali (BackLink) di atas judul. */
  back?: ReactNode;
  /** Tombol aksi ringkas di bawah deskripsi. */
  actions?: ReactNode;
  /** Tampilkan tombol ikon Menu Proyek di pojok kanan atas saat berada di dalam proyek. */
  showProjectMenu?: boolean;
}

/**
 * Kepala halaman bersama CetakUndang:
 * baris atas berisi tautan kembali (kiri) dan tombol Menu Proyek (pojok kanan atas saat di dalam proyek),
 * diikuti judul, deskripsi & status, lalu tombol aksi di bawah deskripsi.
 */
export function HeaderPage({
  title,
  description,
  status,
  back,
  actions,
  showProjectMenu = true,
}: HeaderPageProps) {
  const activeProject = useActiveProject();
  const hasProjectMenu = showProjectMenu && activeProject !== null;
  const hasTopRow = Boolean(back) || hasProjectMenu;
  const hasActions = Boolean(actions);
  const hasMeta = Boolean(description) || Boolean(status);

  return (
    <header {...stylex.props(componentStyles.headerPage)}>
      {hasTopRow ? (
        <div {...stylex.props(componentStyles.headerTopRow)}>
          {back ? <div {...stylex.props(componentStyles.headerBackRow)}>{back}</div> : null}
          {hasProjectMenu ? (
            <div {...stylex.props(componentStyles.headerProjectMenuSlot)}>
              <ProjectMenu project={activeProject} />
            </div>
          ) : null}
        </div>
      ) : null}

      <h1 {...stylex.props(componentStyles.pageTitle)}>{title}</h1>

      {hasMeta ? (
        <div {...stylex.props(componentStyles.headerMetaRow)}>
          {description ? (
            <p {...stylex.props(componentStyles.headerDescription)}>{description}</p>
          ) : null}
          {status ? (
            <span {...stylex.props(componentStyles.headerStatus)} role="status">
              {status}
            </span>
          ) : null}
        </div>
      ) : null}

      {hasActions ? (
        <div {...stylex.props(componentStyles.headerActions)}>{actions}</div>
      ) : null}
    </header>
  );
}
