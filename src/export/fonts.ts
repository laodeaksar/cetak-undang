import type { TextFont } from '@/domain/template';
import playfair400Url from '@/assets/fonts/playfair-display-latin-400-normal.ttf?url';
import playfair700Url from '@/assets/fonts/playfair-display-latin-700-normal.ttf?url';
import playfair400ItalicUrl from '@/assets/fonts/playfair-display-latin-400-italic.ttf?url';
import playfair700ItalicUrl from '@/assets/fonts/playfair-display-latin-700-italic.ttf?url';
import inter400Url from '@/assets/fonts/inter-latin-400-normal.ttf?url';
import inter700Url from '@/assets/fonts/inter-latin-700-normal.ttf?url';
import inter400ItalicUrl from '@/assets/fonts/inter-latin-400-italic.ttf?url';
import inter700ItalicUrl from '@/assets/fonts/inter-latin-700-italic.ttf?url';
import greatVibes400Url from '@/assets/fonts/great-vibes-latin-400-normal.ttf?url';
import allura400Url from '@/assets/fonts/allura-latin-400-normal.ttf?url';
import alexBrush400Url from '@/assets/fonts/alex-brush-latin-400-normal.ttf?url';
import dancingScript400Url from '@/assets/fonts/dancing-script-latin-400-normal.ttf?url';
import dancingScript700Url from '@/assets/fonts/dancing-script-latin-700-normal.ttf?url';
import pinyonScript400Url from '@/assets/fonts/pinyon-script-latin-400-normal.ttf?url';
import parisienne400Url from '@/assets/fonts/parisienne-latin-400-normal.ttf?url';

/**
 * Font undangan bebas lisensi (SIL Open Font License 1.1, lihat
 * src/templates/ASET.md). Font yang sama dipakai editor dan pratinjau
 * (Playfair Display dan Inter lewat CSS @fontsource di root, font
 * script lewat tautan Google Fonts di head root) dan disematkan ke PDF
 * dari paket Fontsource, supaya
 * yang terlihat di layar sama dengan yang tercetak. Untuk PDF dipakai
 * salinan TTF di src/assets/fonts (hasil konversi format dari WOFF2
 * Fontsource yang sama oleh scripts/buat-font-pdf.mjs, jalan otomatis
 * lewat hook predev/prebuild/pretest dan tidak disimpan di git), karena
 * WOFF2 mentah tidak valid disematkan sebagai font PDF dan subset
 * fontkit gagal untuk Playfair Display.
 *
 * Id font lama tetap dipakai data proyek: serif -> Playfair Display,
 * sans -> Inter, script -> Great Vibes. Template lama langsung memakai
 * font tersemat tanpa migrasi data. Pilihan script Google Fonts lain:
 * Allura, Alex Brush, Dancing Script (400 dan 700), Pinyon Script, dan
 * Parisienne; selain Dancing Script semuanya hanya punya varian 400.
 */

export interface FontDef {
  id: TextFont;
  label: string;
  family: string;
  cssStack: string;
  /** Ketebalan yang tersedia; miring hanya untuk serif dan sans. */
  weights: number[];
  italic: boolean;
}

export const FONT_DEFS: FontDef[] = [
  {
    id: 'serif',
    label: 'Playfair Display (serif elegan)',
    family: 'Playfair Display',
    cssStack: "'Playfair Display', Georgia, 'Times New Roman', serif",
    weights: [400, 700],
    italic: true,
  },
  {
    id: 'sans',
    label: 'Inter (sans modern)',
    family: 'Inter',
    cssStack: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
    weights: [400, 700],
    italic: true,
  },
  {
    id: 'script',
    label: 'Great Vibes (script)',
    family: 'Great Vibes',
    cssStack: "'Great Vibes', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400],
    italic: false,
  },
  {
    id: 'allura',
    label: 'Allura (script)',
    family: 'Allura',
    cssStack: "'Allura', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400],
    italic: false,
  },
  {
    id: 'alex-brush',
    label: 'Alex Brush (script)',
    family: 'Alex Brush',
    cssStack: "'Alex Brush', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400],
    italic: false,
  },
  {
    id: 'dancing-script',
    label: 'Dancing Script (script)',
    family: 'Dancing Script',
    cssStack: "'Dancing Script', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400, 700],
    italic: false,
  },
  {
    id: 'pinyon-script',
    label: 'Pinyon Script (script)',
    family: 'Pinyon Script',
    cssStack: "'Pinyon Script', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400],
    italic: false,
  },
  {
    id: 'parisienne',
    label: 'Parisienne (script)',
    family: 'Parisienne',
    cssStack: "'Parisienne', 'Segoe Script', 'Brush Script MT', cursive",
    weights: [400],
    italic: false,
  },
];

export const FONT_STACKS: Record<string, string> = Object.fromEntries(
  FONT_DEFS.map((def) => [def.id, def.cssStack]),
);

export function fontDef(id: TextFont | undefined): FontDef {
  return FONT_DEFS.find((def) => def.id === id) ?? FONT_DEFS[0]!;
}

/**
 * Kunci varian font: "<id>-<tebal 0/1>-<miring 0/1>".
 * Font yang hanya punya satu varian (script selain Dancing Script)
 * selalu memakai varian 400 tegak, dan font tanpa miring mengabaikan
 * pilihan miring, supaya kunci selalu menunjuk berkas yang ada.
 */
export function fontVariantKey(
  id: TextFont | undefined,
  bold = false,
  italic = false,
): string {
  const def = fontDef(id);
  const useBold = bold && def.weights.includes(700);
  const useItalic = italic && def.italic;
  return `${def.id}-${useBold ? 1 : 0}-${useItalic ? 1 : 0}`;
}

const FONT_URLS: Record<string, string> = {
  'serif-0-0': playfair400Url,
  'serif-1-0': playfair700Url,
  'serif-0-1': playfair400ItalicUrl,
  'serif-1-1': playfair700ItalicUrl,
  'sans-0-0': inter400Url,
  'sans-1-0': inter700Url,
  'sans-0-1': inter400ItalicUrl,
  'sans-1-1': inter700ItalicUrl,
  'script-0-0': greatVibes400Url,
  'allura-0-0': allura400Url,
  'alex-brush-0-0': alexBrush400Url,
  'dancing-script-0-0': dancingScript400Url,
  'dancing-script-1-0': dancingScript700Url,
  'pinyon-script-0-0': pinyonScript400Url,
  'parisienne-0-0': parisienne400Url,
};

export const FONT_VARIANT_KEYS = Object.keys(FONT_URLS);

let fontBytesCache: Promise<Map<string, Uint8Array>> | null = null;

/** Ambil berkas font dari bundel aplikasi (untuk disematkan ke PDF). */
export function loadFontBytes(): Promise<Map<string, Uint8Array>> {
  if (!fontBytesCache) {
    fontBytesCache = (async () => {
      const entries = await Promise.all(
        Object.entries(FONT_URLS).map(async ([key, url]) => {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Font ${key} gagal dimuat.`);
          return [key, new Uint8Array(await response.arrayBuffer())] as const;
        }),
      );
      return new Map(entries);
    })();
  }
  return fontBytesCache;
}

/**
 * Tunggu font undangan siap dipakai menggambar. Wajib dipanggil sebelum
 * membuat PNG/cetak langsung agar teks tidak digambar dengan font pengganti.
 */
export async function ensureFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const loads: Promise<unknown>[] = [];
  for (const def of FONT_DEFS) {
    for (const weight of def.weights) {
      loads.push(document.fonts.load(`${weight} 32px "${def.family}"`));
      if (def.italic) {
        loads.push(document.fonts.load(`italic ${weight} 32px "${def.family}"`));
      }
    }
  }
  await Promise.all(loads);
  await document.fonts.ready;
}
