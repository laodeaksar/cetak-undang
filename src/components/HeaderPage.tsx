import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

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
}

/**
 * Kepala halaman bersama CetakUndang:
 * tautan kembali (BackLink) di atas judul, diikuti judul, deskripsi & status,
 * lalu tombol aksi di bawah deskripsi.
 */
export function HeaderPage({
  title,
  description,
  status,
  back,
  actions,
}: HeaderPageProps) {
  const hasActions = Boolean(actions);
  const hasMeta = Boolean(description) || Boolean(status);

  return (
    <header {...stylex.props(componentStyles.headerPage)}>
      {back ? <div {...stylex.props(componentStyles.headerBackRow)}>{back}</div> : null}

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
