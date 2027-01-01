import * as stylex from '@stylexjs/stylex';

/**
 * Token warna hangat CetakUndang dengan dukungan Terang, Gelap, dan Sistem.
 * Merujuk variabel CSS standar (--cu-*) di global.css agar tidak rusak oleh
 * downleveling light-dark() saat kompilasi StyleX/LightningCSS.
 */
export const colors = stylex.defineVars({
  bg: 'var(--cu-bg)',
  surface: 'var(--cu-surface)',
  surfaceSubtle: 'var(--cu-surface-subtle)',
  surfaceGlass: 'var(--cu-surface-glass)',
  text: 'var(--cu-text)',
  muted: 'var(--cu-muted)',
  border: 'var(--cu-border)',
  accent: 'var(--cu-accent)',
  accentSoft: 'var(--cu-accent-soft)',
  accentText: 'var(--cu-accent-text)',
  danger: 'var(--cu-danger)',
  dangerBg: 'var(--cu-danger-bg)',
  dangerBorder: 'var(--cu-danger-border)',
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
