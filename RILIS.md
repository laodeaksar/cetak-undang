# Panduan Rilis CetakUndang

Dokumen ini untuk pemilik aplikasi. Semua langkah di bawah hanya dijalankan
atas keputusan pemilik; tidak ada yang otomatis ter-deploy dari repo ini.

## Keadaan sekarang

Aplikasi siap rilis: Tahap 1–7 dan font script selesai, CI memeriksa
typecheck, test, dan build pada setiap push/PR ke `main`. Yang belum ada:
proyek Supabase, deploy Cloudflare, dan uji perangkat/cetak nyata.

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

## 3. Uji sesudah deploy

- Buka alamat rilis: daftar proyek tampil, buat proyek contoh.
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
