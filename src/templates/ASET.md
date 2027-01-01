# Catatan Aset Template

Seluruh ornamen template bawaan CetakUndang (bunga, daun, bintang, kubah,
cincin, sudut) **digambar sendiri di kode** sebagai bentuk geometris sederhana
pada komponen pratinjau halaman (`src/features/templates/PagePreview.tsx`),
dengan susunan template di `templates.ts` pada folder ini.

- Tidak ada aset gambar unduhan dari internet.
- Tidak ada desain undangan berhak cipta yang disalin atau ditiru.

## Font undangan (Tahap 5)

Font berikut disertakan lewat paket Fontsource dan dipakai sama di editor,
pratinjau, PNG, dan PDF tersemat. Semuanya berlisensi **SIL Open Font
License 1.1 (OFL)**, bebas dipakai komersial termasuk disematkan ke PDF:

| Font | Paket | Versi | Peran di aplikasi |
| --- | --- | --- | --- |
| Playfair Display | `@fontsource/playfair-display` | 6.0.2 | Serif elegan (id `serif`) |
| Great Vibes | `@fontsource/great-vibes` | 6.0.3 | Script (id `script`) |
| Inter | `@fontsource/inter` | 6.0.2 | Sans modern (id `sans`) |

Sumber asal font adalah Google Fonts. Varian yang dipakai: 400 dan 700,
tegak dan miring (Great Vibes hanya 400 tegak), subset latin.

Editor dan pratinjau memuat WOFF2 dari paket Fontsource. Untuk PDF,
font yang sama dikonversi formatnya menjadi **TTF** (tanpa mengubah
glyph) oleh `scripts/buat-font-pdf.mjs` memakai paket `wawoff2`, karena
WOFF2 mentah tidak valid disematkan sebagai font PDF. Skrip itu jalan
otomatis lewat hook `predev`/`prebuild`/`pretest`, menulis ke
`src/assets/fonts/`, dan berkas TTF hasil konversi **tidak disimpan di
git** (lihat `.gitignore`). Berkas lisensi OFL tiap font tetap disertakan
di folder yang sama (`LICENSE-playfair-display.txt`, `LICENSE-inter.txt`,
`LICENSE-great-vibes.txt`).

Bila kelak menambah aset dari luar, catat di sini: nama aset, sumber,
lisensi, dan template yang memakainya. Hanya aset berlisensi bebas komersial.
