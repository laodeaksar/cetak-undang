import * as stylex from '@stylexjs/stylex';
import { colors } from './tokens.stylex';

const border = (color: string) => ({
  borderWidth: 1,
  borderStyle: 'solid' as const,
  borderColor: color,
});
const focus = {
  outlineWidth: { default: null, ':focus-visible': 3 },
  outlineStyle: { default: null, ':focus-visible': 'solid' as const },
  outlineColor: { default: null, ':focus-visible': colors.accent },
  outlineOffset: { default: null, ':focus-visible': 2 },
};

// Gaya komponen bersama (src/components/). Target sentuh >=44px dan
// garis fokus 3px dipertahankan dari audit antislop Tahap 7.
export const componentStyles = stylex.create({
  button: {
    fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit',
    paddingTop: 10, paddingBottom: 10, paddingStart: 16, paddingEnd: 16,
    borderRadius: 10, ...border(colors.border),
    backgroundColor: colors.surface, color: colors.text,
    cursor: { default: 'pointer', ':disabled': 'default' },
    textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
    justifyContent: 'center', gap: 8, minHeight: 44, boxSizing: 'border-box',
    ...focus, opacity: { default: null, ':disabled': 0.55 },
  },
  buttonPrimary: { backgroundColor: colors.accent, borderColor: colors.accent, color: colors.accentText, fontWeight: 600 },
  buttonDanger: { color: colors.danger, borderColor: colors.danger },
  buttonSmall: { paddingTop: 10, paddingBottom: 10, paddingStart: 12, paddingEnd: 12, fontSize: 14 },
  buttonFull: { width: '100%' },
  buttonDisabled: { opacity: 0.55, cursor: 'default' },
  backLink: {
    color: colors.accent, display: 'inline-flex', alignItems: 'center', minHeight: 44, ...focus,
  },
  field: { display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 },
  fieldCompact: { marginBottom: 0 },
  fieldLabel: { fontWeight: 600, fontSize: 14 },
  fieldHelper: { color: colors.muted, fontSize: 14, margin: 0 },
  fieldError: { color: colors.danger, fontSize: 14, margin: 0 },
  input: {
    fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit',
    paddingTop: 10, paddingBottom: 10, paddingStart: 12, paddingEnd: 12,
    ...border(colors.border), borderRadius: 10,
    backgroundColor: colors.surface, color: colors.text,
    maxWidth: '100%', width: '100%', minHeight: 44, boxSizing: 'border-box', ...focus,
  },
  inputError: { borderColor: colors.danger },
  card: {
    backgroundColor: colors.surface, ...border(colors.border), borderRadius: 14,
    padding: 20, marginTop: 16, minWidth: 0,
  },
  cardHeader: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 18, fontWeight: 600, margin: 0 },
  cardActions: { display: 'flex', flexWrap: 'wrap', gap: 8, marginStart: 'auto' },
  modalBackdrop: {
    position: 'fixed', top: 0, end: 0, bottom: 0, start: 0,
    backgroundColor: colors.backdrop, display: 'flex', alignItems: 'center',
    justifyContent: 'center', padding: 16, zIndex: 20,
  },
  modal: {
    backgroundColor: colors.surface, borderRadius: 14, padding: 20, width: '100%',
    maxWidth: 480, maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', boxSizing: 'border-box',
  },
  modalLg: { maxWidth: 780 },
  modalTitle: { marginTop: 0, fontSize: 20, fontWeight: 600 },
  modalFooter: {
    display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', marginTop: 18,
  },
  badge: {
    display: 'inline-flex', alignItems: 'center', borderRadius: 999,
    paddingTop: 2, paddingBottom: 2, paddingStart: 10, paddingEnd: 10,
    fontSize: 13, fontWeight: 600, ...border(colors.border),
    backgroundColor: colors.bg, color: colors.muted, whiteSpace: 'nowrap',
  },
  badgeWarning: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder, color: '#7a5510' },
  badgeSuccess: { backgroundColor: colors.successBg, borderColor: colors.successBorder, color: colors.successText },
  badgeDanger: { backgroundColor: '#fbe9e7', borderColor: '#e5a49e', color: colors.danger },
  emptyState: {
    backgroundColor: colors.surface, borderWidth: 1, borderStyle: 'dashed',
    borderColor: colors.border, borderRadius: 14,
    paddingTop: 32, paddingBottom: 32, paddingStart: 20, paddingEnd: 20,
    textAlign: 'center', color: colors.muted,
  },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: 600, marginTop: 0 },
  emptyAction: { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 14 },
  pageHeader: {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 8,
  },
  pageTitle: { fontSize: { default: 28, '@media (max-width: 560px)': 24 }, fontWeight: 600, margin: 0 },
  pageDescription: { color: colors.muted, margin: 0, width: '100%' },
  pageActions: { display: 'flex', flexWrap: 'wrap', gap: 8, marginStart: 'auto', alignItems: 'center' },
  alert: {
    borderRadius: 10, paddingTop: 10, paddingBottom: 10, paddingStart: 12, paddingEnd: 12,
    marginTop: 0, marginBottom: 12,
  },
  alertError: { color: colors.danger },
  alertWarning: { backgroundColor: colors.warningBg, ...border(colors.warningBorder) },
  alertInfo: { backgroundColor: colors.surface, ...border(colors.border) },
  alertSuccess: { backgroundColor: colors.successBg, ...border(colors.successBorder), color: colors.successText },
  // Kotak centang 20px (audit unslop A); baris labelnya tetap >=44px.
  checkbox: {
    width: 20, height: 20, flexShrink: 0, margin: 0,
    accentColor: colors.accent, cursor: 'pointer',
  },
  checkRow: {
    display: 'flex', alignItems: 'center', gap: 8, minHeight: 44,
    cursor: 'pointer', fontSize: 15,
  },
  uploadRow: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  uploadName: { color: colors.muted, fontSize: 14, overflowWrap: 'anywhere' },
  hiddenFileInput: { display: 'none' },
  wordmark: { display: 'inline-flex', alignItems: 'center', gap: 8 },
  emptyMark: { display: 'flex', justifyContent: 'center', marginBottom: 8 },
});
