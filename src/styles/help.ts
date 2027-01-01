import * as stylex from '@stylexjs/stylex';
import { colors } from './tokens.stylex';

const border = (color: string) => ({
  borderWidth: 1,
  borderStyle: 'solid' as const,
  borderColor: color,
});

export const helpStyles = stylex.create({
  intro: { color: colors.muted, marginTop: 8, marginBottom: 20, maxWidth: 720 },
  section: {
    backgroundColor: colors.surface,
    ...border(colors.border),
    borderRadius: 14,
    paddingTop: 20,
    paddingBottom: 20,
    paddingStart: 20,
    paddingEnd: 20,
    marginBottom: 16,
  },
  sectionTitle: { marginTop: 0, marginBottom: 10, fontSize: 20 },
  steps: {
    marginTop: 0,
    marginBottom: 0,
    paddingStart: 22,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  note: {
    backgroundColor: colors.warningBg,
    ...border(colors.warningBorder),
    borderRadius: 10,
    paddingTop: 10,
    paddingBottom: 10,
    paddingStart: 12,
    paddingEnd: 12,
    marginTop: 14,
    marginBottom: 0,
  },
  backRow: { marginTop: 20 },
});
