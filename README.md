# CetakUndang

Aplikasi web desain undangan siap cetak, cetak label nama tamu, dan undangan digital dari satu proyek yang sama. Repo: `laodeaksar/cetak-undang` (publik, dibuat 2027-01-01).

Status: **Tahap 5 selesai** — kerangka aplikasi dan proyek lokal (Tahap 1), label tamu (Tahap 2), galeri template dan formulir data acara (Tahap 3), editor desain kanvas Konva berukuran milimeter (Tahap 4), ditambah ekspor undangan (Tahap 5): font bebas lisensi Playfair Display, Great Vibes, dan Inter tersemat dan dipakai sama di editor/pratinjau/PDF, PDF siap cetak ukuran persis dengan bleed 3 mm dan tanda potong opsional, PNG per halaman 300 DPI, cetak langsung dari browser, susun hemat kertas di lembar A4/F4/A3 dengan garis potong, pratinjau sebelum unduh, dan peringatan teks di luar area aman/foto resolusi rendah. Undangan digital dibangun pada tahap berikutnya sesuai `PROMPT.md`.

## Menjalankan lokal

Butuh Node.js 22+ dan pnpm 10.34.10 (terkunci di `package.json`).

```bash
pnpm install
pnpm dev        # buka http://localhost:3000
pnpm typecheck  # periksa tipe TypeScript
pnpm test       # uji unit penyimpanan, cadangan, label, impor tamu, template, data acara, editor, dan ekspor
pnpm build      # build produksi
```

Bila pnpm belum terpasang global, pakai `npx pnpm@10.34.10 <perintah>`.

Data proyek tersimpan di IndexedDB browser yang dipakai membuka aplikasi, tanpa login. Gunakan tombol **Ekspor Cadangan** secara berkala; file JSON hasilnya bisa diimpor kembali lewat **Impor Cadangan** (impor mengganti seluruh data lokal, dengan peringatan lebih dulu).

## Dokumen

- `PRD.md` — kebutuhan produk dan enam keputusan terkunci pemilik (2027-01-01).
- `ARCHITECTURE.md` — arsitektur teknis, model data lokal dan server, aturan geometri milimeter.
- `AGENTS.md` — aturan kerja AI builder.
- `PROMPT.md` — prompt pembuka dan prompt tahap 1–8 untuk AI builder.

Satu keputusan masih terbuka dan ditanyakan builder sebelum tahap 6: galeri foto, amplop digital, dan musik pada undangan digital masuk MVP atau menyusul.
