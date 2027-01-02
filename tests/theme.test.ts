import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  THEME_SWITCHING_ATTR,
  applyThemePreference,
  getStoredThemePreference,
  getThemeAttributeValue,
} from '@/lib/theme';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pengelolaan tema Terang / Gelap / Sistem', () => {
  it('memetakan preferensi tema ke nilai atribut data-theme dengan benar', () => {
    expect(getThemeAttributeValue('system')).toBeNull();
    expect(getThemeAttributeValue('light')).toBe('light');
    expect(getThemeAttributeValue('dark')).toBe('dark');
  });

  it('mengembalikan system saat dijalankan di luar browser dan membaca localStorage saat ada', () => {
    expect(getStoredThemePreference()).toBe('system');

    const store = new Map<string, string>([[THEME_STORAGE_KEY, 'dark']]);
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });

    expect(getStoredThemePreference()).toBe('dark');

    store.set(THEME_STORAGE_KEY, 'nilai-tidak-sah');
    expect(getStoredThemePreference()).toBe('system');
  });

  it('applyThemePreference memperbarui data-theme, menyimpan ke localStorage, dan membekukan transisi sesaat', () => {
    const attrs = new Map<string, string>();
    const store = new Map<string, string>();
    const rafQueue: Array<() => void> = [];

    vi.stubGlobal('document', {
      documentElement: {
        getAttribute: (name: string) => attrs.get(name) ?? null,
        setAttribute: (name: string, value: string) => attrs.set(name, value),
        removeAttribute: (name: string) => attrs.delete(name),
        offsetHeight: 0,
      },
    });
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
      requestAnimationFrame: (cb: () => void) => {
        rafQueue.push(cb);
        return rafQueue.length;
      },
      cancelAnimationFrame: () => {},
    });

    applyThemePreference('dark');
    expect(attrs.get('data-theme')).toBe('dark');
    expect(attrs.get(THEME_SWITCHING_ATTR)).toBe('true');
    expect(store.get(THEME_STORAGE_KEY)).toBe('dark');

    // Setelah 2 frame, kunci transisi dilepas.
    rafQueue.shift()?.();
    rafQueue.shift()?.();
    expect(attrs.has(THEME_SWITCHING_ATTR)).toBe(false);

    // Kembali ke system menghapus atribut data-theme.
    applyThemePreference('system', { suppressTransitions: false });
    expect(attrs.has('data-theme')).toBe(false);
    expect(store.get(THEME_STORAGE_KEY)).toBe('system');
  });

  it('THEME_INIT_SCRIPT merujuk kunci penyimpanan dan atribut data-theme yang sama', () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain('data-theme');
  });

  it('token warna StyleX tidak memakai light-dark() dan setiap variabel --cu-* lengkap di mode terang serta gelap', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const tokensSource = readFileSync(path.join(rootDir, 'src/styles/tokens.stylex.ts'), 'utf8');
    const globalCss = readFileSync(path.join(rootDir, 'src/styles/global.css'), 'utf8');

    // Cegah regresi LightningCSS yang memecah light-dark() menjadi warna transparan.
    expect(tokensSource).not.toMatch(/:\s*'light-dark\(/);

    const referencedVars = [...tokensSource.matchAll(/var\((--cu-[a-z-]+)\)/g)].map(
      (match) => match[1]!,
    );
    expect(referencedVars.length).toBeGreaterThanOrEqual(20);

    const lightBlock = globalCss.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    const systemDarkBlock =
      globalCss.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*html:not\(\[data-theme='light'\]\)\s*\{([\s\S]*?)\}\s*\}/)?.[1] ??
      '';
    const forcedDarkBlock = globalCss.match(/html\[data-theme='dark'\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    for (const cssVar of referencedVars) {
      expect(lightBlock, `Variabel ${cssVar} wajib ada di :root (mode terang)`).toContain(
        `${cssVar}:`,
      );
      expect(
        systemDarkBlock,
        `Variabel ${cssVar} wajib ada di prefers-color-scheme: dark`,
      ).toContain(`${cssVar}:`);
      expect(
        forcedDarkBlock,
        `Variabel ${cssVar} wajib ada di html[data-theme='dark']`,
      ).toContain(`${cssVar}:`);
    }
  });

  it('palet dan font PAQ Logistics terpasang di :root, mode gelap, serta undangan tamu [data-invitation-theme=burgundy]', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const globalCss = readFileSync(path.join(rootDir, 'src/styles/global.css'), 'utf8');

    const paqLightBlock = globalCss.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(paqLightBlock).toContain("'Wix Madefor Display'");
    expect(paqLightBlock).toContain("'Instrument Sans'");
    expect(paqLightBlock).toContain("'Source Code Pro'");
    expect(paqLightBlock).toContain('--cu-bg: #ffffff;');
    expect(paqLightBlock).toContain('--cu-surface: #f4f6fa;');
    expect(paqLightBlock).toContain('--cu-text: #111111;');
    expect(paqLightBlock).toContain('--cu-accent: #111111;');
    expect(paqLightBlock).toContain('--cu-accent-text: #ffffff;');
    expect(paqLightBlock).toContain('--cu-secondary: #0052e1;');
    expect(paqLightBlock).toContain('--cu-danger: #b12b2f;');
    expect(paqLightBlock).toContain('--cu-success-text: #003914;');

    const paqSystemDarkBlock =
      globalCss.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*html:not\(\[data-theme='light'\]\)\s*\{([\s\S]*?)\}\s*\}/)?.[1] ??
      '';
    const paqForcedDarkBlock = globalCss.match(/html\[data-theme='dark'\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';

    for (const darkBlock of [paqSystemDarkBlock, paqForcedDarkBlock]) {
      expect(darkBlock).toContain('--cu-bg: #0b0d12;');
      expect(darkBlock).toContain('--cu-surface: #151922;');
      expect(darkBlock).toContain('--cu-text: #f4f6fa;');
      expect(darkBlock).toContain('--cu-accent: #f4f6fa;');
      expect(darkBlock).toContain('--cu-accent-text: #111111;');
      expect(darkBlock).toContain('--cu-secondary: #7999ff;');
      expect(darkBlock).toContain('--cu-danger: #ee7d77;');
    }

    expect(globalCss).toContain("[data-invitation-theme='burgundy']");
    expect(globalCss).not.toMatch(/\bembun\b/);
  });
});
