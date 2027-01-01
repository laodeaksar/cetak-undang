import * as stylex from '@stylexjs/stylex';
import { colors } from './tokens.stylex';

const border = (color: string) => ({
  borderWidth: 1,
  borderStyle: 'solid' as const,
  borderColor: color,
});

export const helpStyles = stylex.create({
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
  sectionTitle: { marginTop: 0, marginBottom: 8, fontSize: 20, fontWeight: 600 },
  steps: {
    marginTop: 0,
    marginBottom: 0,
    paddingStart: 22,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  backRow: { marginTop: 20 },
});
