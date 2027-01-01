import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import '../styles/global.css';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'CetakUndang' },
      {
        name: 'description',
        content:
          'Desain undangan siap cetak, cetak label nama tamu, dan undangan digital dari satu proyek.',
      },
    ],
  }),
  shellComponent: RootDocument,
  component: () => <Outlet />,
  notFoundComponent: () => (
    <main {...stylex.props(styles.page)}>
      <h1>Halaman tidak ditemukan</h1>
      <p>
        <a href="/" {...stylex.props(styles.link)}>Kembali ke daftar proyek</a>
      </p>
    </main>
  ),
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        {import.meta.env.DEV ? (
          <style
            dangerouslySetInnerHTML={{
              __html:
                '@layer base, priority1, priority2, priority3, priority4, priority5, priority6, priority7, priority8, priority9;',
            }}
          />
        ) : null}
        <HeadContent />
        {import.meta.env.DEV ? (
          <>
            <link rel="stylesheet" href="/virtual:stylex.css" />
            <script type="module" src="/@id/virtual:stylex:runtime" />
          </>
        ) : null}
      </head>
      <body {...stylex.props(styles.body)}>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
