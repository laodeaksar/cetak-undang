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
