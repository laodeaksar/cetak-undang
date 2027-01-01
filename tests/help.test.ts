import { describe, expect, it } from 'vitest';
import { HELP_SECTIONS } from '@/features/help/helpContent';

describe('halaman bantuan', () => {
  it('memuat panduan undangan, label presisi, dan undangan digital', () => {
    const ids = HELP_SECTIONS.map((section) => section.id);
    expect(ids).toContain('membuat-undangan');
    expect(ids).toContain('cetak-label');
    expect(ids).toContain('undangan-digital');
    for (const section of HELP_SECTIONS) {
      expect(section.title.length).toBeGreaterThan(0);
      expect(section.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of section.steps) {
        expect(step.length).toBeGreaterThan(20);
      }
    }
  });

  it('panduan label menyebut skala 100% dan kalibrasi', () => {
    const label = HELP_SECTIONS.find((section) => section.id === 'cetak-label');
    const text = label?.steps.join(' ') ?? '';
    expect(text).toContain('100%');
    expect(text.toLowerCase()).toContain('kalibrasi');
    expect(text.toLowerCase()).toContain('sesuaikan ke halaman');
  });

  it('panduan digital menyebut login hanya saat menerbitkan', () => {
    const digital = HELP_SECTIONS.find((section) => section.id === 'undangan-digital');
    const text = digital?.steps.join(' ') ?? '';
    expect(text).toContain('Terbitkan');
    expect(text.toLowerCase()).toContain('tanpa login');
  });
});
