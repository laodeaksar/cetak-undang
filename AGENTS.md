# AGENTS — CetakUndang

Aturan kerja untuk AI builder dan siapa pun yang mengubah repo `laodeaksar/cetak-undang`.

## Pemilik dan bahasa

- Pemilik proyek (Aksar) bukan programmer. Semua laporan, pertanyaan, dan penjelasan memakai **Bahasa Indonesia sederhana**, tanpa jargon yang tidak dijelaskan.
- Bahasa antarmuka aplikasi: Bahasa Indonesia.

## Dokumen yang mengikat

- `PRD.md` — kebutuhan produk dan keputusan terkunci.
- `ARCHITECTURE.md` — arsitektur teknis.
- `PROMPT.md` — urutan tahap pengerjaan.
- Bila dokumen bertentangan, keputusan terkunci di PRD menang. Bila ada yang belum diputuskan, tanyakan ke pemilik; jangan mengarang.

## Keputusan terkunci (ringkas, lengkapnya di PRD bab 1)

1. Pengguna semua orang, jasa percetakan prioritas pertama.
2. Desain dan label tanpa login, data di browser, cadangan ekspor/impor wajib; login menyusul.
3. Jenis acara MVP hanya pernikahan, khitanan, aqiqah.
4. Undangan digital sejak awal; login hanya untuk menerbitkan.
5. Nama CetakUndang, repo `laodeaksar/cetak-undang`.
6. Template dari ornamen bebas lisensi + contoh pemilik sebagai acuan gaya; dilarang menyalin desain berhak cipta.

Mengubah keputusan terkunci butuh izin eksplisit pemilik, dicatat di PRD pada perubahan yang sama.

## Aturan teknis

- Semua geometri desain dan label dalam **milimeter**. Dilarang menyimpan posisi/ukuran elemen atau label dalam piksel.
- Gaya tampilan memakai StyleX 0.19.2 (dipin persis); token dan gaya bersama di `src/styles/` (gaya komponen bersama di `src/styles/components.ts`), komponen memakai `stylex.props`. CSS global hanya untuk reset dasar.
- Komponen bersama ada di `src/components/` (`Button`, `LinkButton`, `AnchorButton`, `TextField`, `SelectField`, `TextAreaField`, `UploadField`, `CheckboxField`, `Card`, `Modal`, `Badge`, `EmptyState`, `PageHeader`, `BackLink`, `Alert`, `Wordmark`). Pakai komponen itu dulu sebelum menulis tombol, field berlabel, dialog, lencana, keadaan kosong, judul halaman, tautan kembali, atau pesan peringatan mentah. Unggah berkas memakai `UploadField` (tombol Bahasa Indonesia 44px, bukan input file bawaan browser) dan kotak centang 20px. Input khusus lain (warna, radio, range, angka kecil di panel editor, tab halaman, pencarian tanpa label) boleh tetap mentah bila komponen umum tidak cocok. Sistem desain **PAQ Logistics** (disetujui pemilik untuk Studio; halaman tamu undangan digital memakai palet burgundy/krem tetap `#4E0922`/`#6B2137`/`#C89B6E` di `#FFF8F5`, font Cormorant Garamond + Plus Jakarta Sans, lebar maks 448px, tidak ikut tema gelap aplikasi — desain pemilik 2027-01-02): monokrom kontras tinggi (`#111111` obsidian, `#ffffff` kanvas putih, `#f4f6fa` wadah slate; mode gelap `#0b0d12` / `#151922` / `#f4f6fa`; aksen status kobalt/hijau/koral), font judul `Wix Madefor Display` (600, 700), font kontrol/isi `Instrument Sans`, font angka/spesifikasi `Source Code Pro` (`tabular-nums`), tombol/lencana/tab/pencarian kapsul (`9999px`), kartu luar `24px`, kartu dalam `16px`, input `12px`, dan lembar pratinjau kertas/stiker tetap tajam `0px`. Target sentuh tombol/tautan minimal 44px, kontras teks minimal 4.5:1, garis fokus `:focus-visible` 3px.
- Template adalah data daftar elemen, bukan gambar utuh.
- Proyek lokal tidak diunggah ke server kecuali pemilik menekan Terbitkan setelah login.
- Hanya aset (font, ornamen, gambar) berlisensi bebas komersial; sumber dan lisensi dicatat di folder aset pada perubahan yang sama.
- Tidak ada layanan berbayar, tidak ada kunci rahasia di repo, tidak ada data pengguna asli di data contoh/uji.
- Fitur masa depan di PRD bab 6 tidak dibangun pada MVP, termasuk di balik saklar, tanpa izin pemilik.
- Galeri foto, amplop digital, dan musik undangan digital masuk Tahap 6 (keputusan pemilik 2027-01-01); musik hanya dari unggahan pengguna, dilarang menyediakan musik berhak cipta bawaan.

## Cara bekerja

- Kerjakan **satu tahap** dari `PROMPT.md` dalam satu waktu. Selesaikan, uji, laporkan, berhenti; tahap berikutnya hanya atas perintah pemilik.
- Setiap laporan menyebut: yang berubah, yang diuji dan hasilnya, yang belum teruji (terutama cetak nyata dan HP asli).
- Kegagalan uji dilaporkan apa adanya; dilarang melemahkan uji agar hijau tanpa menjelaskan ke pemilik.
- Perubahan skema data lokal wajib disertai migrasi dan uji cadangan lama tetap bisa diimpor.
- File hasil generate (lockfile, route tree) diperbarui dan ikut ter-commit pada perubahan yang menyebabkannya.
- Push, PR, merge, deploy, dan migrasi server hanya atas perintah pemilik untuk langkah itu.
