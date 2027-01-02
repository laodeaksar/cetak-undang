import * as stylex from '@stylexjs/stylex';
import { colors, fonts } from './tokens.stylex';

const border = (color: string) => ({
  borderWidth: 1,
  borderStyle: 'solid' as const,
  borderColor: color,
});

export const helpStyles = stylex.create({
  section: {
    backgroundColor: colors.surface,
    ...border(colors.border),
    borderRadius: 24,
    paddingTop: 20,
    paddingBottom: 20,
    paddingStart: 20,
    paddingEnd: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontFamily: fonts.headline,
    marginTop: 0,
    marginBottom: 8,
    fontSize: 21,
    fontWeight: 700,
    letterSpacing: '-0.015em',
  },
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
