/**
 * Membuat berkas TTF font PDF dari WOFF2 paket @fontsource.
 *
 * PDF tidak bisa menyematkan WOFF2 mentah, jadi font yang sama dikonversi
 * formatnya menjadi TTF (glyph tidak diubah) ke src/assets/fonts/.
 * Berkas TTF hasil konversi tidak disimpan di git (lihat .gitignore);
 * skrip ini jalan otomatis lewat hook predev/prebuild/pretest.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { decompress } = require('wawoff2');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tujuanDir = join(root, 'src', 'assets', 'fonts');

/** Varian yang dipakai ekspor PDF: [paket fontsource, nama berkas tanpa ekstensi]. */
const VARIAN = [
  ['playfair-display', 'playfair-display-latin-400-normal'],
  ['playfair-display', 'playfair-display-latin-700-normal'],
  ['playfair-display', 'playfair-display-latin-400-italic'],
  ['playfair-display', 'playfair-display-latin-700-italic'],
  ['inter', 'inter-latin-400-normal'],
  ['inter', 'inter-latin-700-normal'],
  ['inter', 'inter-latin-400-italic'],
  ['inter', 'inter-latin-700-italic'],
  ['great-vibes', 'great-vibes-latin-400-normal'],
  ['allura', 'allura-latin-400-normal'],
  ['alex-brush', 'alex-brush-latin-400-normal'],
  ['dancing-script', 'dancing-script-latin-400-normal'],
  ['dancing-script', 'dancing-script-latin-700-normal'],
  ['pinyon-script', 'pinyon-script-latin-400-normal'],
  ['parisienne', 'parisienne-latin-400-normal'],
];

mkdirSync(tujuanDir, { recursive: true });

let dibuat = 0;
for (const [paket, nama] of VARIAN) {
  const sumber = join(root, 'node_modules', '@fontsource', paket, 'files', `${nama}.woff2`);
  const tujuan = join(tujuanDir, `${nama}.ttf`);
  if (!existsSync(sumber)) {
    throw new Error(
      `Font sumber tidak ditemukan: ${sumber}. Jalankan pnpm install dulu.`,
    );
  }
  // Lewati bila TTF sudah ada dan tidak lebih tua dari WOFF2 sumbernya.
  if (existsSync(tujuan) && statSync(tujuan).mtimeMs >= statSync(sumber).mtimeMs) {
    continue;
  }
  const ttf = Buffer.from(await decompress(readFileSync(sumber)));
  const magic = ttf.subarray(0, 4).toString('latin1');
  if (!['\x00\x01\x00\x00', 'true', 'OTTO'].includes(magic)) {
    throw new Error(`Hasil konversi ${nama} bukan TTF yang valid.`);
  }
  writeFileSync(tujuan, ttf);
  dibuat += 1;
}

if (dibuat > 0) {
  console.log(`Font PDF: ${dibuat} berkas TTF dibuat di src/assets/fonts/.`);
}
