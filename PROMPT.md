# PROMPT — CetakUndang

Prompt untuk AI builder (Cursor, Bolt, Lovable, atau agen sejenis). Cara pakai: kirim **Prompt Pembuka** sekali di awal, lalu kirim prompt tahap satu per satu. Jangan melompat tahap. Setiap tahap berhenti dan melapor sebelum lanjut.

---

## Prompt Pembuka

Kamu membangun aplikasi web **CetakUndang** di repo `laodeaksar/cetak-undang`: desain undangan siap cetak, cetak label nama tamu, dan undangan digital dari satu proyek yang sama.

Sebelum menulis kode apa pun, baca `PRD.md`, `ARCHITECTURE.md`, dan `AGENTS.md` di repo ini sampai selesai. Keputusan terkunci di PRD bab 1 tidak boleh kamu ubah. Bila ada hal yang belum diputuskan di dokumen, tanyakan kepadaku dalam Bahasa Indonesia sederhana; jangan mengarang.

Aturan yang selalu berlaku:

- Bahasa antarmuka dan laporan: Bahasa Indonesia sederhana. Pemilik bukan programmer.
- Semua ukuran desain dan label dihitung dalam milimeter, bukan piksel.
- Desain dan label bekerja tanpa login, data di browser. Login hanya untuk menerbitkan undangan digital.
- Jenis acara MVP hanya pernikahan, khitanan, aqiqah.
- Hanya aset berlisensi bebas komersial; catat sumber dan lisensinya.
- Kerjakan satu tahap dari dokumen ini dalam satu waktu, uji, laporkan hasilnya termasuk yang belum teruji, lalu berhenti menunggu perintahku.
- Push, PR, merge, deploy, dan migrasi server hanya atas perintahku untuk langkah itu.

Konfirmasi bahwa kamu sudah membaca ketiga dokumen, sebutkan enam keputusan terkunci dengan kata-katamu sendiri, lalu tunggu perintah tahap pertama.

---

## Tahap 1 — Kerangka dan proyek lokal

Bangun kerangka aplikasi CetakUndang sesuai ARCHITECTURE.md: TanStack Start + React + TypeScript + pnpm, Dexie untuk penyimpanan lokal, halaman daftar proyek, buat/duplikat/ganti nama/hapus/cari proyek, autosave dengan indikator tersimpan, serta ekspor dan impor cadangan proyek utuh ke satu file.

Selesai bila: proyek bisa dibuat dan dibuka lagi setelah browser ditutup; cadangan yang diekspor bisa diimpor di browser bersih dan memulihkan proyek persis; uji unit penyimpanan dan cadangan hijau. Laporkan dan berhenti.

## Tahap 2 — Label tamu

Bangun fitur label tamu lengkap sesuai PRD bab 5.5: daftar tamu per proyek (tambah/ubah/hapus/cari/tandai sudah dicetak), impor Excel/CSV dengan pemetaan kolom, tempel daftar teks, peringatan duplikat, preset label No. 103/121/127/104 dan ukuran bebas dalam mm, pengaturan tampilan label, huruf mengecil otomatis untuk nama panjang dengan penanda merah bila tetap tidak muat, pratinjau per lembar, mulai dari posisi label tertentu, kalibrasi printer dengan profil bernama, cetak langsung dan unduh PDF label.

Selesai bila: uji geometri semua preset dan pengecilan huruf hijau; PDF label berukuran halaman persis; pratinjau dan PDF memakai perhitungan posisi yang sama. Cetak nyata di printer adalah uji pemilik — sebutkan sebagai belum teruji. Laporkan dan berhenti.

## Tahap 3 — Template dan formulir data acara

Bangun galeri template dan formulir data acara sesuai PRD bab 5.2: filter jenis acara/gaya/warna, template sebagai data daftar elemen yang disalin ke proyek, formulir pernikahan/khitanan/aqiqah, isian otomatis ke elemen teks template, tanggal Bahasa Indonesia dengan nama hari yang benar, penanggalan Hijriah opsional, ganti template tanpa menghapus data acara dan tamu. Sediakan template awal sederhana untuk tiap jenis acara dari ornamen bebas lisensi, dengan catatan sumber dan lisensi per aset.

Selesai bila: mengisi formulir mengubah teks template di semua halaman; mengganti template mempertahankan data; uji isian otomatis dan format tanggal hijau. Laporkan dan berhenti.

## Tahap 4 — Editor desain

Bangun editor desain sesuai PRD bab 5.3 dan ARCHITECTURE bab 7: kanvas Konva berukuran mm dengan preset kertas dan ukuran bebas, elemen teks/foto/bentuk/ornamen/QR, panel properti, lapisan, kunci elemen, ratakan tengah, undo/redo, zoom, snap, garis area aman dan bleed, banyak halaman, autosave, nyaman di laptop dan HP Android.

Selesai bila: elemen yang digeser dan diubah ukurannya tersimpan dalam mm dan kembali persis setelah halaman dimuat ulang; undo/redo benar; uji editor hijau; tampilan desktop dan HP diperiksa. Laporkan dan berhenti.

## Tahap 5 — Ekspor undangan

Bangun ekspor sesuai PRD bab 5.4: PDF siap cetak ukuran persis dengan font tersemat, crop mark dan bleed opsional, PNG per halaman, cetak langsung, susun 2-up/4-up di A4/A3.

Selesai bila: ukuran halaman PDF terukur persis kertas yang dipilih; font tidak berubah di pembaca PDF lain; uji konversi mm dan ekspor hijau. Hasil cetak percetakan adalah uji pemilik — sebutkan sebagai belum teruji. Laporkan dan berhenti.

## Tahap 6 — Undangan digital

Sebelum mulai, tanyakan kepadaku keputusan yang masih terbuka: galeri foto, amplop digital, dan musik masuk sekarang atau menyusul. Jangan membangun ketiganya sebelum kujawab.

Bangun undangan digital sesuai PRD bab 5.6–5.7 dan ARCHITECTURE bab 5: login Supabase khusus untuk menerbitkan, salinan proyek terbit dengan slug unik, halaman publik per tamu dari daftar tamu yang sama, hitung mundur, detail acara, tombol peta, RSVP, buku ucapan, perlindungan spam dasar, pemilik melihat RSVP/ucapan setelah login, tarik dan terbitkan ulang.

Selesai bila: pengguna tanpa login tidak bisa menerbitkan; tautan per tamu menampilkan nama yang benar; RSVP dan ucapan masuk dan hanya terlihat pemilik; keamanan baris teruji. Laporkan dan berhenti.

## Tahap 7 — Template bawaan dan poles

Perbanyak template bawaan tiap jenis acara dari ornamen bebas lisensi; contoh desain yang kuberikan menjadi acuan gaya, bukan disalin. Poles tampilan dan teks antarmuka Bahasa Indonesia, periksa kontras dan ukuran sentuh di HP, rapikan petunjuk cetak (termasuk mematikan "sesuaikan ke halaman").

Selesai bila: tiap jenis acara punya beberapa template yang layak pakai; catatan lisensi lengkap; pemeriksaan tampilan desktop dan HP dilaporkan. Laporkan dan berhenti.

## Tahap 8 — Rilis awal

Siapkan rilis: build produksi, deploy ke Cloudflare atas perintahku, periksa semua rute utama dan halaman publik, siapkan petunjuk singkat untuk pengguna pertama (membuat undangan, mencetak label, kalibrasi, menerbitkan digital, cadangan data).

Selesai bila: aplikasi terbit bisa dibuka, alur utama teruji di alamat rilis, dan daftar hal yang masih menunggu uji perangkat/cetak nyata dilaporkan apa adanya. Laporkan dan berhenti.
