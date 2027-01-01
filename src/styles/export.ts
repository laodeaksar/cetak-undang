import * as stylex from '@stylexjs/stylex';
import { colors } from './tokens.stylex';

const border = (color: string) => ({
  borderWidth: 1,
  borderStyle: 'solid' as const,
  borderColor: color,
});

export const exportStyles = stylex.create({
  section: {
    backgroundColor: colors.surface,
    ...border(colors.border),
    borderRadius: 14,
    padding: 20,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 20,
    marginTop: 0,
    marginBottom: 8,
  },
  sectionText: {
    color: colors.muted,
    marginTop: 0,
    marginBottom: 14,
  },
  previewRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 16,
    alignItems: 'flex-start',
  },
  previewFigure: {
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    alignItems: 'center',
    maxWidth: '100%',
  },
  previewImage: {
    maxWidth: '100%',
    height: 'auto',
    ...border(colors.border),
    borderRadius: 6,
    boxShadow: '0 2px 10px rgba(41, 32, 25, 0.14)',
    backgroundColor: colors.surface,
  },
  previewCaption: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
  },
  sheetPreview: {
    maxWidth: '100%',
    height: 'auto',
    ...border(colors.border),
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  optionGrid: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))',
      '@media (max-width: 560px)': '1fr',
    },
    gap: 14,
    marginBottom: 14,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  fieldLabel: {
    fontWeight: 600,
    fontSize: 14,
  },
  checkList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  checkRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    cursor: 'pointer',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  warningList: {
    margin: 0,
    paddingStart: 20,
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  okText: {
    color: colors.muted,
    margin: 0,
  },
});
