import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from '@tanstack/react-router';
import type { RouterContext } from '@/router';
import { useEffect, useState, type ReactNode } from 'react';
import * as stylex from '@stylexjs/stylex';
import { styles } from '@/styles/shared';
import { ArrowLeft } from 'lucide-react';
import { AppShell, BackLink, ConfirmProvider, EmptyState, SaveStatusProvider, ToastProvider } from '@/components';
import {
  THEME_INIT_SCRIPT,
  applyThemePreference,
  getStoredThemePreference,
  type ThemePreference,
} from '@/lib/theme';
import '../styles/global.css';
// Font undangan bebas lisensi (OFL); berkas yang sama disematkan ke PDF.
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/400-italic.css';
import '@fontsource/inter/700-italic.css';
// Font antarmuka PAQ Logistics (OFL, dibundel lokal agar tetap luring).
import '@fontsource/wix-madefor-display/600.css';
import '@fontsource/wix-madefor-display/700.css';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/source-code-pro/500.css';
import '@fontsource/source-code-pro/600.css';
// Font undangan digital burgundy (OFL, dibundel lokal).
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';

// Font script Google Fonts dimuat dengan tautan stylesheet (pola
// preconnect + css2) untuk tampilan web; font yang sama disematkan ke
// PDF dari paket Fontsource (lihat src/export/fonts.ts dan ASET.md).
// CSS Fontsource yang sama juga disertakan sebagai cadangan lokal agar
// font script tetap tampil saat perangkat tidak terhubung internet,
// sesuai sifat aplikasi yang lokal dulu.
import '@fontsource/great-vibes/400.css';
import '@fontsource/allura/400.css';
import '@fontsource/alex-brush/400.css';
import '@fontsource/dancing-script/400.css';
import '@fontsource/dancing-script/700.css';
import '@fontsource/pinyon-script/400.css';
import '@fontsource/parisienne/400.css';
const GOOGLE_SCRIPT_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Dancing+Script:wght@400;700&family=Great+Vibes&family=Parisienne&family=Pinyon+Script&display=swap';

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: GOOGLE_SCRIPT_FONTS_URL },
    ],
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
  component: RootLayout,
  notFoundComponent: () => (
    <main {...stylex.props(styles.page)}>
      <EmptyState
        title="Halaman tidak ditemukan"
        description="Alamat yang Anda buka tidak tersedia di CetakUndang."
        action={
          <BackLink to="/" aria-label="Kembali ke daftar proyek">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Daftar Proyek</span>
          </BackLink>
        }
      />
    </main>
  ),
});

function RootLayout() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [theme, setTheme] = useState<ThemePreference>('system');

  useEffect(() => {
    const stored = getStoredThemePreference();
    setTheme(stored);
    applyThemePreference(stored, { suppressTransitions: false });
  }, []);

  const handleThemeChange = (next: ThemePreference) => {
    setTheme(next);
    applyThemePreference(next);
  };

  // Halaman undangan publik untuk tamu (/u/:slug) tampil bersih tanpa bilah aplikasi.
  const isPublicInvitation = pathname.startsWith('/u/');

  return (
    <ToastProvider>
      <ConfirmProvider>
        <SaveStatusProvider>
          {isPublicInvitation ? (
            <Outlet />
          ) : (
            <AppShell activePath={pathname} theme={theme} onThemeChange={handleThemeChange}>
              <Outlet />
            </AppShell>
          )}
        </SaveStatusProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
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
