# CetakUndang

Aplikasi web desain undangan siap cetak, cetak label nama tamu, dan undangan digital dari satu proyek yang sama. Repo: `laodeaksar/cetak-undang` (publik, dibuat 2027-01-01).

Status: **Ter-deploy 1 Januari 2027** di https://cetak-undang.laodeaksarr.workers.dev dengan proyek Supabase `cetak-undang` (region ap-northeast-1) untuk undangan digital; Tahap 8 selesai — kerangka dan proyek lokal (Tahap 1), label tamu (Tahap 2), galeri template dan formulir data acara (Tahap 3), editor desain Konva milimeter (Tahap 4), ekspor undangan PDF/PNG/cetak/susun hemat kertas (Tahap 5), undangan digital (Tahap 6), ditambah template bawaan 4 per jenis acara, halaman bantuan, dan poles tampilan hasil audit antislop (Tahap 7): sampul nama tamu dari tautan, isi acara dan halaman desain, hitung mundur, simpan tanggal (.ics), peta + QR, galeri foto, amplop digital (rekening bank/e-wallet + QRIS), musik latar dari unggahan pengguna, RSVP, dan ucapan — semuanya bisa dimatikan per bagian. Pengaturan dan pratinjau persis tampilan tamu berjalan tanpa login dan tanpa server; login Supabase hanya diminta saat menerbitkan, terbit adalah salinan, ada tautan per tamu siap salin/WhatsApp, perbarui/cabut terbitan, dan pemilik melihat RSVP/ucapan masuk. Terbit nyata sudah terbukti lewat uji API (akun penerbit uji, undangan contoh, RSVP, ucapan, lalu dicabut); uji HP pemilik dan cetak nyata masih menunggu.

## Menjalankan lokal

Butuh Node.js 22+ dan pnpm 10.34.10 (terkunci di `package.json`).

```bash
pnpm install
pnpm dev        # buka http://localhost:3000
pnpm typecheck  # periksa tipe TypeScript
pnpm test       # uji unit penyimpanan, cadangan, label, impor tamu, template, data acara, editor, ekspor, undangan digital, dan komponen bersama
pnpm build      # build produksi
```

Bila pnpm belum terpasang global, pakai `npx pnpm@10.34.10 <perintah>`.

Data proyek tersimpan di IndexedDB browser yang dipakai membuka aplikasi, tanpa login. Gunakan tombol **Ekspor Cadangan** secara berkala; file JSON hasilnya bisa diimpor kembali lewat **Impor Cadangan** (impor mengganti seluruh data lokal, dengan peringatan lebih dulu).

Komponen tampilan bersama (tombol, field, dialog, kartu, lencana, keadaan
kosong, judul halaman, tautan kembali, peringatan) ada di `src/components/`
dengan gaya di `src/styles/components.ts`; pakai itu dulu sebelum menulis
elemen mentah baru (aturan lengkap di `AGENTS.md`).

## Dokumen

- `PRD.md` — kebutuhan produk dan enam keputusan terkunci pemilik (2027-01-01).
- `ARCHITECTURE.md` — arsitektur teknis, model data lokal dan server, aturan geometri milimeter.
- `AGENTS.md` — aturan kerja AI builder.
- `PROMPT.md` — prompt pembuka dan prompt tahap 1–8 untuk AI builder.

Keputusan pemilik 2027-01-01: galeri foto, amplop digital, dan musik semuanya masuk Tahap 6.

Font script undangan dari Google Fonts (Great Vibes, Allura, Alex Brush,
Dancing Script, Pinyon Script, Parisienne) bisa dipilih di editor; tampilan
web memuatnya dengan tautan Google Fonts dan PDF menyematkan font yang sama
dari paket Fontsource (lisensi OFL, catatan di `src/templates/ASET.md`).

## Menyiapkan Supabase (untuk menerbitkan undangan digital)

Tanpa langkah ini aplikasi tetap bisa dipakai penuh untuk desain, label, ekspor,
pengaturan undangan digital, dan pratinjau. Langkah ini hanya mengaktifkan tombol
**Terbitkan** dan tautan publik `/u/<slug>`.

1. Buat proyek gratis di [supabase.com](https://supabase.com) (New project). Catat
   kata sandi database yang Anda buat di tempat aman.
2. Buka **SQL Editor** di proyek Supabase itu, tempel seluruh isi berkas
   `supabase/migrations/20270101000000_undangan_digital.sql`, lalu tekan **Run**.
   Ini membuat tabel undangan terbit/RSVP/ucapan, aturan keamanan baris (RLS:
   publik hanya membaca undangan aktif dan menambah RSVP/ucapan, pemilik hanya
   mengelola miliknya), dan bucket storage `invitation-assets` untuk foto
   galeri, QRIS, dan musik.
3. Buka **Authentication → Providers → Email**, pastikan Email aktif. Bila ingin
   masuk lewat tautan email, tambahkan alamat aplikasi Anda di
   **Authentication → URL Configuration → Redirect URLs**.
4. Buka **Project Settings → API**. Salin **Project URL** dan **anon public key**.
   Kunci anon memang untuk browser dan dilindungi RLS. Jangan pernah memakai
   atau menyebarkan **service_role key**.
5. Salin `.env.example` menjadi `.env`, lalu isi:

   ```bash
   VITE_SUPABASE_URL=https://proyek-anda.supabase.co
   VITE_SUPABASE_ANON_KEY=anon-public-key-anda
   ```

   Berkas `.env` tidak ikut git. Untuk deploy (mis. Cloudflare), isi dua variabel
   yang sama di pengaturan environment layanan deploy, lalu build ulang.
6. Jalankan ulang `pnpm dev` (atau deploy), buka proyek → **Undangan Digital**,
   daftar/masuk akun penerbit, lalu tekan **Terbitkan**. Tautan publik dan tautan
   per tamu langsung bisa disalin atau dikirim lewat WhatsApp.
