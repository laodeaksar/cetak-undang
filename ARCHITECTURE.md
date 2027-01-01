# ARCHITECTURE — CetakUndang

Arsitektur teknis CetakUndang. Keputusan produk ada di `PRD.md`; dokumen ini tidak boleh bertentangan dengannya. Aturan kerja builder ada di `AGENTS.md`; urutan pengerjaan ada di `PROMPT.md`.

## 1. Prinsip

1. **Lokal dulu.** Desain, label, dan daftar tamu hidup di browser (IndexedDB) dan bekerja tanpa login dan tanpa server. Server hanya untuk menerbitkan undangan digital, RSVP, dan ucapan.
2. **Milimeter adalah satuan kebenaran.** Semua geometri desain dan label disimpan dalam mm (angka desimal). Piksel layar dan titik PDF adalah hasil konversi di tepi, bukan sumber data.
3. **Template adalah data.** Tidak ada template yang digambar sebagai gambar utuh; semua template adalah daftar elemen yang bisa disalin dan diubah.
4. **Terbit adalah salinan.** Halaman publik membaca salinan proyek di server, bukan data lokal pengguna.
5. **Gratis dulu.** Cloudflare free tier + Supabase free tier; tidak ada layanan berbayar tanpa keputusan pemilik.

## 2. Tumpukan Teknologi

- TanStack Start + React + TypeScript, pnpm.
- StyleX 0.19.2 (dipin persis, `@stylexjs/stylex` + `@stylexjs/unplugin`) untuk seluruh gaya tampilan; token dan gaya bersama di `src/styles/`, CSS global hanya reset dasar.
- Konva (react-konva) untuk kanvas editor.
- pdf-lib untuk pembuatan PDF di browser, dengan font tersemat.
- SheetJS (xlsx) untuk impor Excel; parser CSV ringan untuk CSV.
- Dexie di atas IndexedDB untuk penyimpanan lokal.
- Supabase: Auth (email/kata sandi), Postgres, Storage untuk foto undangan terbit.
- Cloudflare Workers/Pages untuk hosting aplikasi dan halaman publik.
- Google Fonts berlisensi bebas, diunduh dan disematkan sendiri agar PDF dan halaman publik konsisten.

Versi paket dikunci di lockfile; naik versi mayor adalah keputusan tersendiri, bukan sambil lalu.

## 3. Struktur Aplikasi

Halaman/rute utama:

- `/` — daftar proyek lokal, buat proyek baru, impor cadangan.
- `/proyek/:id` — ringkasan proyek: data acara, halaman desain, tamu, label, status terbit.
- `/proyek/:id/template` — galeri template.
- `/proyek/:id/data` — formulir data acara.
- `/proyek/:id/editor` — editor desain.
- `/proyek/:id/tamu` — daftar tamu dan impor.
- `/proyek/:id/label` — pengaturan label, pratinjau lembar, kalibrasi, cetak.
- `/proyek/:id/digital` — pengaturan undangan digital (galeri, amplop, musik, RSVP, ucapan), login khusus terbit, terbitkan/cabut, tautan per tamu, RSVP/ucapan masuk.
- `/proyek/:id/digital/pratinjau` — pratinjau lokal persis tampilan tamu tanpa login/server.
- `/u/:slug` — halaman publik undangan digital; nama tamu dari parameter tautan.
- `/pengaturan` — profil printer, cadangan, akun.

Modul inti (nama folder mengikuti konvensi repo saat dibuat):

- **domain** — tipe data proyek, halaman, elemen, tamu, label, profil printer; aturan validasi.
- **storage** — Dexie: tabel lokal, migrasi versi skema lokal, ekspor/impor cadangan.
- **editor** — kanvas Konva, panel elemen/properti, undo/redo, snap, zoom.
- **templates** — data template bawaan dan aset ornamen beserta catatan lisensinya.
- **label** — geometri lembar, preset, perhitungan posisi, pratinjau, kalibrasi.
- **export** — PDF undangan, PNG halaman, PDF label, susun 2-up/4-up.
- **publish** — klien Supabase: auth, unggah salinan proyek, RSVP/ucapan, halaman publik.
- **ui** — komponen bersama, tema, ikon.

## 4. Model Data Lokal (IndexedDB)

- **projects**: id, nama, jenis acara, lebar/tinggi kertas (mm), data acara (objek per jenis), tema (warna/font bawaan), status terbit (slug, waktu terbit terakhir), dibuat/diubah.
- **pages**: id, projectId, urutan, nama halaman.
- **elements**: id, pageId, jenis (teks/gambar/bentuk/ornamen/qr), x/y/lebar/tinggi (mm), putaran, lapisan, terkunci, properti per jenis; elemen teks isian otomatis menyimpan kunci field dan tanda ditimpa manual.
- **guests**: id, projectId, nama, sapaan, alamat/keterangan, urutan, sudahDicetak, kode tautan digital.
- **labelSettings**: projectId, preset atau ukuran bebas (lebar/tinggi label, kolom, baris, margin, jarak — mm), tampilan teks label, posisi mulai.
- **printerProfiles**: id, nama, koreksiX/koreksiY (mm), preset terakhir.
- **assets**: id, projectId, jenis (foto desain/galeri/qris/musik), data hasil perkecil/unggahan, nama file asal.
- **digitalSettings**: id, projectId, pengaturan bagian aktif, slug, id aset galeri/QRIS/musik, rekening amplop.
- **digitalResponses**: id, projectId, RSVP/ucapan contoh pratinjau lokal (belum terkirim).

Aturan: id dibuat di klien (UUID), tidak bergantung server. Skema lokal berversi; setiap perubahan skema wajib disertai migrasi Dexie dan uji impor cadangan lama.

## 5. Model Data Server (Supabase)

Hanya untuk undangan terbit:

- **published_invitations**: id, ownerId, slug unik, salinan data proyek yang diterbitkan (data acara, tema, halaman ringkas untuk tampilan digital), status aktif/ditarik, diterbitkan/diubah.
- **rsvps**: id, invitationId, nama tamu, hadir/tidak, jumlah orang, pesan, waktu.
- **wishes**: id, invitationId, nama, ucapan, waktu, tampil/disembunyikan pemilik.
- Foto galeri, gambar QRIS, musik, dan foto desain terbit di Supabase Storage bucket `invitation-assets` (baca publik, tulis hanya pemilik pada folder id-nya), hanya berkas yang dipakai halaman digital.
- Migrasi server ada di `supabase/migrations/`; tanpa konfigurasi Supabase fitur lokal tetap jalan dan Terbitkan menjelaskan penyiapan belum ada.

Keamanan baris (RLS): pemilik hanya membaca/mengubah undangannya sendiri dan RSVP/ucapannya; publik hanya membaca undangan aktif dan menulis RSVP/ucapan dengan batas laju dan validasi panjang/isi. Slug tidak boleh bisa ditebak berurutan untuk undangan yang ditarik.

## 6. Geometri dan Cetak

- Konversi mm ke titik PDF: 1 inci = 25,4 mm = 72 titik. Semua perhitungan ekspor memakai rumus ini, diuji dengan ukuran halaman hasil.
- Editor menampilkan skala layar dari mm; zoom tidak mengubah data.
- Bleed 3 mm dan area aman hanya garis bantu editor; ekspor PDF bisa menyertakan bleed dan crop mark bila dipilih.
- Label: posisi label kolom c baris r = marginKiri + c × (lebarLabel + jarakX) + koreksiX profil; begitu pula vertikal. Pratinjau, cetak browser, dan PDF memakai perhitungan yang sama persis dari modul label.
- Cetak browser memakai CSS ukuran halaman persis mm dan margin nol; pengguna diarahkan mematikan "sesuaikan ke halaman" (fit to page) lewat petunjuk di layar cetak.
- Huruf label mengecil bertahap berdasarkan pengukuran teks nyata, bukan tebakan jumlah karakter.

## 7. Editor

- Satu halaman desain adalah satu panggung Konva; elemen adalah node dengan data mm yang dikonversi ke piksel panggung.
- Undo/redo menyimpan riwayat perubahan elemen per halaman; autosave menulis ke Dexie dengan jeda singkat setelah perubahan berhenti.
- Foto unggahan diperkecil ke sisi terpanjang yang cukup untuk cetak ukuran kertasnya sebelum disimpan.
- Font editor dimuat dari berkas font yang sama dengan yang disematkan ke PDF, agar tampilan dan hasil cetak sama.

## 8. Impor Tamu

- Excel/CSV dibaca di browser; pengguna memetakan kolom ke nama dan alamat/keterangan sebelum impor.
- Tempel teks: satu baris satu tamu; pemisah `|` memisahkan nama dan alamat.
- Hasil impor selalu melewati pratinjau: jumlah baris, duplikat terhadap daftar yang ada, baris kosong dibuang.

## 9. Pengujian

- Uji unit: geometri label semua preset, konversi mm–titik, pengecilan huruf label, isian otomatis formulir, impor tamu (Excel/CSV/tempel), ekspor-impor cadangan.
- Uji integrasi: alur proyek dari template sampai PDF; terbit sampai RSVP terbaca pemilik.
- Uji visual: editor dan label di desktop dan HP (terang), halaman publik di HP.
- Uji cetak nyata (pemilik): label 103/121 di dua printer, PDF undangan di percetakan.
- Setiap tahap di `PROMPT.md` selesai hanya bila uji tahap itu hijau dan dilaporkan apa adanya, termasuk yang belum teruji.

## 10. Batasan yang Disengaja

- Tidak ada sinkronisasi proyek lokal ke server pada MVP.
- Tidak ada kolaborasi sunting bersama.
- Tidak ada pembayaran pada MVP.
- Halaman publik tidak memakai editor; tampilannya susunan tetap dari data acara dan tema proyek.
