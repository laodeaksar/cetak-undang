import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FONT_DEFS,
  FONT_STACKS,
  FONT_VARIANT_KEYS,
  fontDef,
  fontVariantKey,
} from '@/export/fonts';

describe('pilihan font script Google Fonts', () => {
  it('kelima font script baru terdaftar dengan nama jelas', () => {
    const byId = new Map(FONT_DEFS.map((def) => [def.id, def]));
    expect(byId.get('allura')?.family).toBe('Allura');
    expect(byId.get('alex-brush')?.family).toBe('Alex Brush');
    expect(byId.get('dancing-script')?.family).toBe('Dancing Script');
    expect(byId.get('pinyon-script')?.family).toBe('Pinyon Script');
    expect(byId.get('parisienne')?.family).toBe('Parisienne');
    for (const id of ['allura', 'alex-brush', 'dancing-script', 'pinyon-script', 'parisienne'] as const) {
      expect(byId.get(id)?.label).toContain('(script)');
      expect(FONT_STACKS[id]).toContain(byId.get(id)!.family);
    }
  });

  it('id font lama tetap memetakan seperti sebelumnya', () => {
    expect(fontDef('serif').family).toBe('Playfair Display');
    expect(fontDef('sans').family).toBe('Inter');
    expect(fontDef('script').family).toBe('Great Vibes');
    expect(fontDef(undefined).family).toBe('Playfair Display');
  });

  it('kunci varian menunjuk berkas yang ada untuk semua pilihan', () => {
    expect(fontVariantKey('script', true, true)).toBe('script-0-0');
    expect(fontVariantKey('allura', true, true)).toBe('allura-0-0');
    expect(fontVariantKey('alex-brush')).toBe('alex-brush-0-0');
    expect(fontVariantKey('dancing-script', false)).toBe('dancing-script-0-0');
    expect(fontVariantKey('dancing-script', true, true)).toBe('dancing-script-1-0');
    expect(fontVariantKey('pinyon-script')).toBe('pinyon-script-0-0');
    expect(fontVariantKey('parisienne')).toBe('parisienne-0-0');
    expect(fontVariantKey('serif', true, true)).toBe('serif-1-1');
    expect(fontVariantKey('sans', true, false)).toBe('sans-1-0');
    for (const def of FONT_DEFS) {
      for (const bold of [false, true]) {
        for (const italic of [false, true]) {
          expect(FONT_VARIANT_KEYS).toContain(fontVariantKey(def.id, bold, italic));
        }
      }
    }
  });

  it('head root memuat tautan Google Fonts pola preconnect + css2', () => {
    const root = readFileSync(
      path.join(process.cwd(), 'src/routes/__root.tsx'),
      'utf8',
    );
    expect(root).toContain("{ rel: 'preconnect', href: 'https://fonts.googleapis.com' }");
    expect(root).toContain(
      "{ rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' }",
    );
    expect(root).toContain("{ rel: 'stylesheet', href: GOOGLE_SCRIPT_FONTS_URL }");
    for (const family of [
      'family=Great+Vibes',
      'family=Allura',
      'family=Alex+Brush',
      'family=Dancing+Script:wght@400;700',
      'family=Pinyon+Script',
      'family=Parisienne',
      'display=swap',
    ]) {
      expect(root).toContain(family);
    }
  });
});
