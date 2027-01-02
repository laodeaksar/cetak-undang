# Panduan Rilis CetakUndang

Dokumen ini untuk pemilik aplikasi. Semua langkah di bawah hanya dijalankan
atas keputusan pemilik; tidak ada yang otomatis ter-deploy dari repo ini.

## Keadaan sekarang

Sudah ter-deploy 1 Januari 2027 atas keputusan pemilik:
https://cetak-undang.laodeaksarr.workers.dev (Cloudflare Worker
`cetak-undang`) dengan proyek Supabase `cetak-undang` region
ap-northeast-1; migrasi undangan digital sudah dijalankan dan alur
terbit/RSVP/ucapan/cabut terbukti lewat uji API. Yang masih menunggu:
berkas CI ditambahkan manual oleh pemilik, uji perangkat HP, dan cetak
nyata. Langkah di bawah adalah catatan cara rilis awal itu dilakukan dan
cara mengulanginya.

## 1. Membuat proyek Supabase (untuk undangan digital)

Ikuti bagian "Menyiapkan Supabase" di `README.md`: buat proyek gratis,
jalankan `supabase/migrations/20270101000000_undangan_digital.sql` di SQL
Editor, aktifkan provider Email, lalu catat Project URL dan anon public key.
Jangan pernah memakai service_role key di aplikasi ini.

## 2. Deploy ke Cloudflare

Butuh akun Cloudflare (gratis) dan Wrangler yang sudah termasuk di proyek.

1. Masuk sekali: `npx wrangler login` lalu setujui di browser.
2. Isi variabel lingkungan saat build. Di komputer lokal buat berkas `.env`
   dari `.env.example` berisi `VITE_SUPABASE_URL` dan
   `VITE_SUPABASE_ANON_KEY`. Berkas `.env` tidak ikut git.
3. Deploy atas perintah pemilik: `pnpm deploy`
   (menjalankan build produksi lalu `wrangler deploy` memakai
   `cloudflare.config.ts` + `wrangler.jsonc`, nama Worker `cetak-undang`).
4. Catat alamat hasil deploy, misalnya
   `https://cetak-undang.<subdomain-anda>.workers.dev`.
5. Di Supabase, tambahkan alamat itu di **Authentication → URL
   Configuration → Redirect URLs** bila memakai tautan masuk email.
6. Domain sendiri (opsional, keputusan pemilik): tambahkan custom domain
   di pengaturan Worker Cloudflare, lalu perbarui Redirect URLs Supabase.

Tanpa variabel Supabase, aplikasi tetap ter-deploy dan bisa dipakai untuk
desain, label, dan ekspor; hanya tombol Terbitkan yang belum aktif.

Bila deploy lewat API Cloudflare (bukan `wrangler deploy`), pakai
`scripts/deploy-cloudflare-api.mjs` sesudah `pnpm build` dan
`npx wrangler deploy --dry-run --outdir .wrangler-bundle`. Aset wajib
ter-upload dengan tipe MIME yang benar per ekstensi; aset bertipe
`application/octet-stream` ditolak browser sehingga halaman tampil tanpa
gaya dan berhenti di "Memuat proyek…" (kejadian 2 Januari 2027). Skrip itu
memberi tipe yang benar dan gagal keras bila verifikasi sesudah deploy
menemukan aset CSS/JS bertipe salah.

## 3. Uji sesudah deploy

- Buka alamat rilis: daftar proyek tampil dengan gaya lengkap (bukan teks
  polos, bukan berhenti di "Memuat proyek…"), buat proyek contoh. Status
  200 saja tidak cukup; periksa juga tipe aset CSS/JS bukan
  `application/octet-stream`.
- Pilih template, isi data acara, periksa pratinjau.
- Ekspor PDF undangan dan PDF label; periksa ukuran halaman.
- Undangan Digital → daftar/masuk akun penerbit → Terbitkan undangan
  contoh → buka tautan publik dan tautan per tamu di HP.
- Kirim RSVP dan ucapan dari tautan publik; pastikan masuk di daftar
  pemilik.
- Perbarui terbitan, lalu Cabut Terbitan; pastikan tautan publik berhenti.
- Periksa halaman tidak dikenal menampilkan "Halaman tidak ditemukan".

## 4. Uji yang masih harus dilakukan pemilik

- Cetak label No. 103 dan 121 nyata di printer sendiri: presisi jatuh di
  stiker, dialog cetak skala 100%, dan kalibrasi X/Y.
- Cetak undangan nyata: warna, font script, bleed, dan tanda potong.
- Buka aplikasi dan undangan digital di HP Android asli: sentuh editor,
  unggah foto kamera besar, musik, dan RSVP.
- Uji cadangan: ekspor cadangan, hapus data browser, impor kembali.

## Keamanan rilis

- Tidak ada kunci rahasia di repo; `.env` diabaikan git dan hanya anon key
  Supabase yang dipakai browser (dilindungi Row Level Security).
- Header keamanan dasar dipasang di `src/server.ts`; halaman undangan
  publik `noindex` dan `/u/` dilarang di `public/robots.txt`.
- Data desain dan label tetap di browser pengguna; yang naik ke server
  hanya undangan yang diterbitkan pemiliknya beserta RSVP/ucapan.
