import * as stylex from '@stylexjs/stylex';

/**
 * Token desain Cetak Undang Studio dengan dukungan Terang, Gelap, dan Sistem.
 * Merujuk variabel CSS standar (--cu-*) di global.css agar tidak rusak oleh
 * downleveling light-dark() saat kompilasi StyleX/LightningCSS.
 */
export const colors = stylex.defineVars({
  bg: 'var(--cu-bg)',
  surface: 'var(--cu-surface)',
  surfaceLowest: 'var(--cu-surface-lowest)',
  surfaceSubtle: 'var(--cu-surface-subtle)',
  surfaceHigh: 'var(--cu-surface-high)',
  surfaceHighest: 'var(--cu-surface-highest)',
  surfaceGlass: 'var(--cu-surface-glass)',
  text: 'var(--cu-text)',
  muted: 'var(--cu-muted)',
  border: 'var(--cu-border)',
  outline: 'var(--cu-outline)',
  accent: 'var(--cu-accent)',
  accentHover: 'var(--cu-accent-hover)',
  accentSoft: 'var(--cu-accent-soft)',
  accentText: 'var(--cu-accent-text)',
  gold: 'var(--cu-gold)',
  secondary: 'var(--cu-secondary)',
  danger: 'var(--cu-danger)',
  dangerBg: 'var(--cu-danger-bg)',
  dangerBorder: 'var(--cu-danger-border)',
  dangerText: 'var(--cu-danger-text)',
  warningBg: 'var(--cu-warning-bg)',
  warningBorder: 'var(--cu-warning-border)',
  warningText: 'var(--cu-warning-text)',
  successBg: 'var(--cu-success-bg)',
  successBorder: 'var(--cu-success-border)',
  successText: 'var(--cu-success-text)',
  infoBg: 'var(--cu-info-bg)',
  infoBorder: 'var(--cu-info-border)',
  infoText: 'var(--cu-info-text)',
  backdrop: 'var(--cu-backdrop)',
});

export const fonts = stylex.defineVars({
  headline: 'var(--font-cu-headline)',
  body: 'var(--font-cu-body)',
  mono: 'var(--font-cu-mono)',
});

/** Palet tetap undangan digital burgundy/krem, lepas dari tema aplikasi. */
export const invitationTheme = stylex.createTheme(colors, {
  bg: '#f4e5dd',
  surface: '#fff8f5',
  surfaceLowest: '#ffffff',
  surfaceSubtle: '#fff1e9',
  surfaceHigh: '#faebe2',
  surfaceHighest: '#f4e5dd',
  surfaceGlass: 'rgba(255, 248, 245, 0.92)',
  text: '#211a15',
  muted: '#544245',
  border: '#d9c1c4',
  outline: '#7c5730',
  accent: '#4e0922',
  accentHover: '#6b2137',
  accentSoft: '#f6dce0',
  accentText: '#ffffff',
  gold: '#c89b6e',
  secondary: '#7c5730',
  danger: '#b12b2f',
  dangerBg: '#ffdad7',
  dangerBorder: '#ee7d77',
  dangerText: '#410005',
  warningBg: '#fff1e9',
  warningBorder: '#c89b6e',
  warningText: '#6b2137',
  successBg: '#dcfce7',
  successBorder: '#86efac',
  successText: '#003914',
  infoBg: '#f6dce0',
  infoBorder: '#d9c1c4',
  infoText: '#4e0922',
  backdrop: 'rgba(78, 9, 34, 0.45)',
});

export const invitationFonts = stylex.createTheme(fonts, {
  headline: "'Cormorant Garamond', Georgia, serif",
  body: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  mono: "'Plus Jakarta Sans', system-ui, sans-serif",
});
